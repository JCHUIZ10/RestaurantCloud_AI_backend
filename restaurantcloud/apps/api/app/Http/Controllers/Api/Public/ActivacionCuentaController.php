<?php

namespace App\Http\Controllers\Api\Public;

use App\Domains\Auth\Services\SesionService;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use App\Support\ContextoBd;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Redis;
use RuntimeException;

class ActivacionCuentaController extends Controller
{
    public function __construct(private SesionService $sesiones) {}

    /**
     * GET /api/v1/public/activar-cuenta/validar?token=...
     * Valida el token efímero de invitación en Redis y retorna los datos públicos.
     */
    public function validar(Request $request): JsonResponse
    {
        $token = trim((string) $request->query('token', ''));

        if (! $token || strlen($token) < 20) {
            return ApiResponse::error(
                'TOKEN_INVALIDO_O_EXPIRADO',
                'El enlace de activación es inválido o no contiene un token válido.',
                400,
            );
        }

        try {
            $raw = Redis::get("invitacion:admin:{$token}");
        } catch (\Throwable $e) {
            $raw = null;
        }

        if (! $raw) {
            return ApiResponse::error(
                'TOKEN_INVALIDO_O_EXPIRADO',
                'El enlace de activación ha caducado o ya fue utilizado. Solicita al propietario de tu restaurante que te reenvíe una nueva invitación.',
                404,
            );
        }

        $datosInvitacion = json_decode($raw, true);
        if (! is_array($datosInvitacion) || empty($datosInvitacion['usuario_id'])) {
            return ApiResponse::error(
                'TOKEN_INVALIDO_O_EXPIRADO',
                'Los datos asociados a la invitación están corruptos o incompletos.',
                400,
            );
        }

        // Verificar en PostgreSQL el estado del usuario. Como sistema: la invitación llega sin sesión.
        [$usuario, $empresa] = ContextoBd::comoSistema(fn (): array => [
            DB::table('usuario')->where('id', $datosInvitacion['usuario_id'])->first(),
            DB::table('empresa')->where('id', $datosInvitacion['empresa_id'] ?? null)->first(),
        ]);

        if (! $usuario) {
            return ApiResponse::error(
                'USUARIO_NO_ENCONTRADO',
                'El colaborador asignado a esta invitación ya no existe en el sistema.',
                404,
            );
        }

        if ($usuario->estado === 'activo') {
            return ApiResponse::error(
                'CUENTA_YA_ACTIVADA',
                'Esta cuenta ya fue activada previamente. Por favor inicia sesión directamente con tu correo electrónico y contraseña.',
                400,
            );
        }

        return ApiResponse::ok([
            'valido' => true,
            'token' => $token,
            'usuario' => [
                'id' => $usuario->id,
                'nombre' => $usuario->nombre,
                'correo' => $usuario->correo,
                'rol' => $usuario->rol,
            ],
            'empresa' => [
                'id' => $empresa ? $empresa->id : $datosInvitacion['empresa_id'],
                'nombre' => $empresa ? $empresa->razon_social : 'Restaurante',
            ],
            'expira_en' => $datosInvitacion['expira_en'] ?? null,
        ]);
    }

    /**
     * POST /api/v1/public/activar-cuenta/completar
     * Consume el token de Redis, actualiza la contraseña en PostgreSQL y emite sesión autenticada.
     */
    public function completar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'min:20'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $token = trim($validated['token']);

        try {
            $raw = Redis::get("invitacion:admin:{$token}");
        } catch (\Throwable $e) {
            $raw = null;
        }

        if (! $raw) {
            return ApiResponse::error(
                'TOKEN_INVALIDO_O_EXPIRADO',
                'El enlace de activación ha caducado o ya fue consumido.',
                404,
            );
        }

        $datosInvitacion = json_decode($raw, true);
        if (! is_array($datosInvitacion) || empty($datosInvitacion['usuario_id'])) {
            return ApiResponse::error(
                'TOKEN_INVALIDO_O_EXPIRADO',
                'El token de invitación es inválido.',
                400,
            );
        }

        $usuarioId = $datosInvitacion['usuario_id'];
        $empresaId = $datosInvitacion['empresa_id'];

        // Actualización transaccional en PostgreSQL, como sistema: la invitación llega sin sesión.
        $usuario = ContextoBd::comoSistema(function () use ($usuarioId, $validated) {
            $u = DB::table('usuario')->where('id', $usuarioId)->lockForUpdate()->first();

            if (! $u) {
                return null;
            }

            if ($u->estado === 'activo') {
                throw new \DomainException('CUENTA_YA_ACTIVADA');
            }

            // Un administrador sin sede asignada debe permanecer inactivo para prevenir accesos no autorizados
            $nuevoEstado = ($u->rol === 'admin_local' && empty($u->local_id)) ? 'inactivo' : 'activo';

            DB::table('usuario')->where('id', $usuarioId)->update([
                'password_hash' => Hash::make($validated['password']),
                'estado' => $nuevoEstado,
                'ultimo_login' => ($nuevoEstado === 'activo') ? now() : null,
                'updated_at' => now(),
            ]);

            return DB::table('usuario')->where('id', $usuarioId)->first();
        });

        if (! $usuario) {
            return ApiResponse::error(
                'USUARIO_NO_ENCONTRADO',
                'El usuario no fue encontrado.',
                404,
            );
        }

        // Consumir / Eliminar tokens de Redis
        try {
            Redis::del("invitacion:admin:{$token}");
            Redis::del("usuario:invitacion:{$usuarioId}");
            Redis::del("invitacion:cooldown:{$usuarioId}");
        } catch (\Throwable $e) {
            // Silencioso
        }

        $esAdminSinLocal = ($usuario->rol === 'admin_local' && empty($usuario->local_id));
        $sessionToken = null;
        $refreshToken = null;
        $jwt = null;
        $jwtExpiraEn = null;

        if (! $esAdminSinLocal) {
            // Generar sesión autenticada en Redis solo si tiene sede activa
            try {
                $sesion = $this->sesiones->emitir($usuario);
                $sessionToken = $sesion['token'];
                $refreshToken = $sesion['refresh_token'];
                $jwt = $sesion['jwt'];
                $jwtExpiraEn = $sesion['jwt_expira_en'];
            } catch (RuntimeException $e) {
                // Sin sesión automática: el usuario inicia sesión manualmente.
            }
        }

        $mensaje = $esAdminSinLocal
            ? 'Cuenta activada exitosamente. Tu contraseña personal ha sido configurada. Tu acceso operativo se habilitará en cuanto el propietario te asigne una sede física.'
            : 'Cuenta activada exitosamente. Tu contraseña personal ha sido configurada.';

        return ApiResponse::ok([
            'token' => $sessionToken,
            'refresh_token' => $refreshToken,
            'jwt' => $jwt,
            'jwt_expira_en' => $jwtExpiraEn,
            'requiere_asignacion_sede' => $esAdminSinLocal,
            'usuario' => [
                'id' => $usuario->id,
                'nombre' => $usuario->nombre,
                'correo' => $usuario->correo,
                'rol' => $usuario->rol,
                'empresa_id' => $usuario->empresa_id,
                'local_id' => $usuario->local_id,
                'telefono' => $usuario->telefono,
                'estado' => $usuario->estado,
            ],
            'mensaje' => $mensaje,
        ]);
    }
}
