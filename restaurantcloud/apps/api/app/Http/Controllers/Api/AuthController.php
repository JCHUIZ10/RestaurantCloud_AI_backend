<?php

namespace App\Http\Controllers\Api;

use App\Domains\Auth\Services\RevocacionSesiones;
use App\Domains\Auth\Services\SesionService;
use App\Domains\Auth\Services\TokenServicios;
use App\Http\Controllers\Controller;
use App\Models\Usuario;
use App\Support\ApiResponse;
use App\Support\ContextoBd;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;
use RuntimeException;

class AuthController extends Controller
{
    public function __construct(private SesionService $sesiones, private TokenServicios $tokenServicios) {}

    /**
     * Renueva solo el JWT de microservicios, sin rotar la sesión (doc-2u/servicios/nucleo-laravel.md).
     */
    public function tokenServicios(Request $request): JsonResponse
    {
        if (! $this->tokenServicios->configurado()) {
            return $this->jwtNoConfigurado();
        }

        $user = $request->user();
        if ($this->tokenServicios->empresaSuspendida($user)) {
            return ApiResponse::error(
                'EMPRESA_SUSPENDIDA',
                'El acceso de tu empresa está suspendido por falta de pago. Regulariza tu suscripción para continuar.',
                403
            );
        }

        try {
            return ApiResponse::ok($this->tokenServicios->emitir($user));
        } catch (RuntimeException $e) {
            report($e);

            return $this->jwtNoConfigurado();
        }
    }

    /**
     * Clave pública con la que Kong y los microservicios validan el JWT. Es pública por diseño.
     */
    public function clavePublica(): JsonResponse
    {
        if (! $this->tokenServicios->configurado()) {
            return $this->jwtNoConfigurado();
        }

        return ApiResponse::ok([
            'algoritmo' => 'RS256',
            'kid' => $this->tokenServicios->kid(),
            'emisor' => (string) config('jwt.emisor'),
            'audiencia' => (string) config('jwt.audiencia'),
            'clave_publica' => $this->tokenServicios->clavePublica(),
        ]);
    }

    private function jwtNoConfigurado(): JsonResponse
    {
        return ApiResponse::error(
            'ERR_JWT_NO_CONFIGURADO',
            'El servidor no tiene configuradas las claves del token de servicios.',
            503
        );
    }

    /**
     * Autenticación multi-rol y resolución multi-cuenta con emisión de token almacenado en Redis.
     * Conforme a la especificación CU-AUTH-01 con control de intentos fallidos en Redis (bloqueo 5 min tras 3 intentos).
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'correo' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $correoSanitizado = trim(strtolower($validated['correo']));
        $ip = $request->ip() ?: '127.0.0.1';
        $redisKey = "auth:intentos:{$ip}:".md5($correoSanitizado);

        // 1. Verificar si ha superado los 3 intentos fallidos en Redis (bloqueo por 5 minutos = 300 segundos)
        $intentos = 0;
        try {
            $intentos = (int) Redis::get($redisKey);
        } catch (\Throwable $e) {
            // Silencioso
        }

        if ($intentos >= 3) {
            return ApiResponse::error(
                'DEMASIADOS_INTENTOS',
                'Demasiados intentos fallidos. Intenta nuevamente en 5 minutos.',
                429
            );
        }

        // 2. Obtener usuarios por correo. Como sistema: aún no hay sesión y el correo puede tener cuentas en varias empresas.
        $usuarios = ContextoBd::comoSistema(fn () => Usuario::where('correo', $correoSanitizado)->get());

        if ($usuarios->isEmpty()) {
            $this->registrarIntentoFallido($redisKey);

            return ApiResponse::error(
                'CREDENCIALES_INVALIDAS',
                'Correo o contraseña incorrectos.',
                401
            );
        }

        // Filtrar aquellos donde la contraseña coincida
        $usuariosValidos = $usuarios->filter(function ($u) use ($validated) {
            return password_verify($validated['password'], $u->password_hash);
        });

        if ($usuariosValidos->isEmpty()) {
            $this->registrarIntentoFallido($redisKey);

            return ApiResponse::error(
                'CREDENCIALES_INVALIDAS',
                'Correo o contraseña incorrectos.',
                401
            );
        }

        // Filtrar usuarios activos
        $usuariosActivos = $usuariosValidos->where('estado', 'activo');

        if ($usuariosActivos->isEmpty()) {
            return ApiResponse::error(
                'USUARIO_INACTIVO',
                'Tu usuario se encuentra desactivado.',
                403
            );
        }

        // 3. Autenticación exitosa: limpiar intentos en Redis
        try {
            Redis::del($redisKey);
        } catch (\Throwable $e) {
            // Silencioso
        }

        // CASO B: Múltiples cuentas asociadas al mismo correo (Vista 2 del Wireframe)
        if ($usuariosActivos->count() > 1) {
            $cuentas = ContextoBd::comoSistema(fn () => $usuariosActivos->map(function ($u) {
                $empresa = $u->empresa_id ? DB::table('empresa')->where('id', $u->empresa_id)->first() : null;
                $local = $u->local_id ? DB::table('local')->where('id', $u->local_id)->first() : null;

                $empresaActiva = $empresa ? $this->empresaPermiteAcceso($empresa, $u->rol) : true;

                return [
                    'usuario_id' => $u->id,
                    'empresa_id' => $u->empresa_id,
                    'empresa_nombre' => $empresa ? $empresa->razon_social : 'RestaurantCloud SaaS',
                    'local_id' => $u->local_id,
                    'local_nombre' => $local ? $local->nombre : ($u->rol === 'propietario' ? 'Acceso Global' : 'Oficina Principal'),
                    'rol' => $u->rol,
                    'estado_empresa' => $empresa ? $empresa->estado : 'activa',
                    'acceso_habilitado' => $empresaActiva,
                    'motivo_bloqueo' => $empresaActiva ? null : 'Suscripción suspendida o inactiva',
                ];
            })->values());

            // Emitir temp_token en Redis (5 min)
            $tempToken = 'rc_temp_'.Str::random(48);
            try {
                Redis::setex("auth:temp:{$tempToken}", 300, json_encode([
                    'correo' => $correoSanitizado,
                    'cuentas_ids' => $usuariosActivos->pluck('id')->all(),
                ]));
            } catch (\Throwable $e) {
                // Sin el token guardado no se podría confirmar la cuenta: se avisa aquí y no en el paso siguiente.
                report($e);

                return ApiResponse::error(
                    'SERVICIO_SESION_NO_DISPONIBLE',
                    'No fue posible iniciar la sesión. Intenta nuevamente en unos minutos.',
                    503
                );
            }

            return ApiResponse::ok([
                'requiere_seleccion' => true,
                'temp_token' => $tempToken,
                'expira_en_segundos' => 300,
                'cuentas' => $cuentas,
            ]);
        }

        // CASO A: Cuenta única activa (Acceso directo al panel)
        /** @var Usuario $user */
        $user = $usuariosActivos->first();

        return $this->generarRespuestaSesionExitosa($user);
    }

    /**
     * Endpoint para confirmar la selección de sede en el flujo multi-cuenta (CU-AUTH-01 Paso 2).
     *
     * El `temp_token` del login (cabecera Authorization) prueba que la contraseña ya se verificó y limita la
     * elección a las cuentas que esa contraseña abrió. Sirve para un solo inicio de sesión.
     */
    public function seleccionarCuenta(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'usuario_id' => ['required', 'string', 'uuid'],
        ]);

        $tempToken = (string) $request->bearerToken();
        $cuentasPermitidas = $this->cuentasDelTokenTemporal($tempToken);

        if ($cuentasPermitidas === null) {
            return ApiResponse::error(
                'SELECCION_EXPIRADA',
                'El tiempo para elegir la cuenta terminó. Vuelve a iniciar sesión.',
                401
            );
        }

        if (! in_array($validated['usuario_id'], $cuentasPermitidas, true)) {
            return ApiResponse::error(
                'CUENTA_NO_AUTORIZADA',
                'La cuenta elegida no corresponde a este inicio de sesión.',
                403
            );
        }

        $user = ContextoBd::comoSistema(fn () => Usuario::find($validated['usuario_id']));

        if (! $user) {
            return ApiResponse::error(
                'CUENTA_NO_ENCONTRADA',
                'La cuenta seleccionada no existe.',
                404
            );
        }

        if ($user->estado !== 'activo') {
            return ApiResponse::error(
                'USUARIO_INACTIVO',
                'El acceso a este restaurante se encuentra desactivado.',
                403
            );
        }

        if ($user->empresa_id) {
            $empresa = ContextoBd::comoSistema(fn () => DB::table('empresa')->where('id', $user->empresa_id)->first());
            if ($empresa && ! $this->empresaPermiteAcceso($empresa, $user->rol)) {
                return ApiResponse::error(
                    'EMPRESA_SUSPENDIDA',
                    'El acceso a esta empresa se encuentra suspendido.',
                    403
                );
            }
        }

        $respuesta = $this->generarRespuestaSesionExitosa($user);

        // Solo se gasta si la sesión se abrió: con una cuenta bloqueada todavía se puede elegir otra.
        if ($respuesta->isSuccessful()) {
            try {
                Redis::del("auth:temp:{$tempToken}");
            } catch (\Throwable $e) {
                // Si no se borra, vence solo a los 5 minutos.
                report($e);
            }
        }

        return $respuesta;
    }

    /**
     * Cuentas que autorizó el login con ese token, o null si el token falta, venció o ya se usó.
     *
     * @return list<string>|null
     */
    private function cuentasDelTokenTemporal(string $tempToken): ?array
    {
        if (! str_starts_with($tempToken, 'rc_temp_')) {
            return null;
        }

        try {
            $datos = json_decode((string) Redis::get("auth:temp:{$tempToken}"), true);
        } catch (\Throwable $e) {
            report($e);

            return null;
        }

        return is_array($datos['cuentas_ids'] ?? null) ? array_values($datos['cuentas_ids']) : null;
    }

    /**
     * Endpoint para renovar silenciosamente el Access Token mediante el refresh_token opaco en Redis.
     */
    public function refresh(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'refresh_token' => ['required', 'string'],
        ]);

        $refreshToken = $validated['refresh_token'];
        $refreshKey = "auth:refresh:{$refreshToken}";

        try {
            $dataRaw = Redis::get($refreshKey);
        } catch (\Throwable $e) {
            $dataRaw = null;
        }

        if (! $dataRaw) {
            return ApiResponse::error(
                'REFRESH_TOKEN_INVALIDO',
                'El token de actualización ha expirado o no es válido.',
                401
            );
        }

        $payload = json_decode($dataRaw, true);
        if (! isset($payload['usuario_id'])) {
            return ApiResponse::error(
                'REFRESH_TOKEN_CORRUPTO',
                'Datos de renovación corruptos.',
                401
            );
        }

        $user = ContextoBd::comoSistema(fn () => Usuario::find($payload['usuario_id']));
        if (! $user || $user->estado !== 'activo') {
            return ApiResponse::error(
                'USUARIO_INACTIVO',
                'El usuario ya no se encuentra activo.',
                403
            );
        }

        $emision = ['id' => $payload['usuario_id'], 'emitida_en' => $payload['emitida_en'] ?? 0];
        if (app(RevocacionSesiones::class)->estaRevocada($emision)) {
            Redis::del($refreshKey);

            return ApiResponse::error(
                'REFRESH_TOKEN_INVALIDO',
                'El token de actualización ha expirado o no es válido.',
                401
            );
        }

        // Borrar sesión anterior asociada si existía
        if (isset($payload['token_hash'])) {
            try {
                Redis::del("auth:session:{$payload['token_hash']}");
            } catch (\Throwable $e) {
                // Silencioso
            }
        }

        // Generar y almacenar nueva sesión
        return $this->generarRespuestaSesionExitosa($user, $refreshToken);
    }

    /**
     * Una empresa suspendida por falta de pago solo admite al propietario, que debe poder
     * entrar a "Mi suscripción" para regularizar; el resto del personal sigue bloqueado.
     */
    private function empresaPermiteAcceso(object $empresa, string $rol): bool
    {
        return $empresa->estado === 'activa'
            || ($empresa->estado === 'suspendida' && $rol === 'propietario');
    }

    /**
     * Registra el intento fallido en Redis y fija TTL de 5 minutos (300 segundos).
     */
    private function registrarIntentoFallido(string $redisKey): void
    {
        try {
            $nuevoTotal = Redis::incr($redisKey);
            if ($nuevoTotal === 1) {
                Redis::expire($redisKey, 300); // 5 minutos de bloqueo
            }
        } catch (\Throwable $e) {
            // Silencioso
        }
    }

    /**
     * Genera token y refresh_token en Redis (Cero consultas a personal_access_tokens).
     */
    private function generarRespuestaSesionExitosa(Usuario $user, ?string $existingRefreshToken = null): JsonResponse
    {
        // Regla de seguridad: Un administrador de local debe tener una sede asignada para operar
        if ($user->rol === 'admin_local' && empty($user->local_id)) {
            return ApiResponse::error(
                'ADMIN_SIN_LOCAL_ASIGNADO',
                'No tienes una sede asignada. Contacta al propietario de tu restaurante para habilitar tu acceso.',
                403
            );
        }

        // Como sistema: se llama al iniciar o renovar la sesión, antes de que exista contexto RLS.
        ContextoBd::comoSistema(fn () => $user->update(['ultimo_login' => now()]));

        try {
            $sesion = $this->sesiones->emitir($user, $existingRefreshToken);
        } catch (RuntimeException $e) {
            return ApiResponse::error(
                'SERVICIO_SESION_NO_DISPONIBLE',
                'No fue posible iniciar la sesión. Intenta nuevamente en unos minutos.',
                503
            );
        }

        [$empresa, $local] = ContextoBd::comoSistema(fn (): array => [
            $user->empresa_id ? DB::table('empresa')->where('id', $user->empresa_id)->first() : null,
            $user->local_id ? DB::table('local')->where('id', $user->local_id)->first() : null,
        ]);

        return ApiResponse::ok([
            'requiere_seleccion' => false,
            'token' => $sesion['token'],
            'refresh_token' => $sesion['refresh_token'],
            'jwt' => $sesion['jwt'],
            'jwt_expira_en' => $sesion['jwt_expira_en'],
            'usuario' => [
                'id' => $user->id,
                'nombre' => $user->nombre,
                'correo' => $user->correo,
                'rol' => $user->rol,
                'telefono' => $user->telefono,
                'empresa_id' => $user->empresa_id,
                'local_id' => $user->local_id,
                'empresa' => $empresa ? [
                    'id' => $empresa->id,
                    'nombre' => $empresa->razon_social,
                ] : null,
                'local' => $local ? [
                    'id' => $local->id,
                    'nombre' => $local->nombre,
                ] : null,
            ],
        ]);
    }

    /**
     * Obtener el perfil del usuario autenticado.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $empresa = $user->empresa_id ? DB::table('empresa')->where('id', $user->empresa_id)->first() : null;
        $local = $user->local_id ? DB::table('local')->where('id', $user->local_id)->first() : null;

        return ApiResponse::ok([
            'id' => $user->id,
            'nombre' => $user->nombre,
            'correo' => $user->correo,
            'rol' => $user->rol,
            'telefono' => $user->telefono,
            'empresa_id' => $user->empresa_id,
            'local_id' => $user->local_id,
            'empresa' => $empresa ? [
                'id' => $empresa->id,
                'nombre' => $empresa->razon_social,
            ] : null,
            'local' => $local ? [
                'id' => $local->id,
                'nombre' => $local->nombre,
            ] : null,
        ]);
    }

    /**
     * Cerrar sesión y purgar la clave de sesión y el refresh_token de Redis.
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->bearerToken();
        if ($token) {
            $tokenHash = hash('sha256', $token);
            try {
                $sessionDataRaw = Redis::get("auth:session:{$tokenHash}");
                if ($sessionDataRaw) {
                    $sessionData = json_decode($sessionDataRaw, true);
                    if (! empty($sessionData['refresh_token'])) {
                        Redis::del("auth:refresh:{$sessionData['refresh_token']}");
                    }
                }
                Redis::del("auth:session:{$tokenHash}");
            } catch (\Throwable $e) {
                // Silencioso
            }
        }

        return ApiResponse::ok(['mensaje' => 'Sesión cerrada correctamente.']);
    }
}
