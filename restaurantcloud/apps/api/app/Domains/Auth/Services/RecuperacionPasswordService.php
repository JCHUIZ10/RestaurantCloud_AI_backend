<?php

namespace App\Domains\Auth\Services;

use App\Domains\Auth\Exceptions\RecuperacionPasswordException;
use App\Mail\CodigoRecuperacionMail;
use App\Mail\PasswordActualizadaMail;
use App\Support\ContextoBd;
use App\Support\CorreoTransaccional;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;

/**
 * Recuperación de contraseña por código de un solo uso (CU-AUTH-02).
 *
 * Responde igual exista o no la cuenta, para no revelar qué correos están registrados.
 */
class RecuperacionPasswordService
{
    public const TTL_CODIGO_SEGUNDOS = 600;

    public const COOLDOWN_SEGUNDOS = 60;

    public const TTL_RESET_SEGUNDOS = 900;

    private const INTENTOS_MAXIMOS = 3;

    private const VENTANA_SOLICITUDES_SEGUNDOS = 900;

    private const SOLICITUDES_POR_CORREO = 3;

    /** Más holgado que el límite por correo: el personal de un local comparte IP. */
    private const SOLICITUDES_POR_IP = 10;

    public function __construct(private RevocacionSesiones $revocacion) {}

    public function solicitar(string $correo, string $ip): void
    {
        $correo = $this->normalizar($correo);
        $clave = $this->clave($correo);
        $limites = [
            "recuperar:correo:{$clave}" => self::SOLICITUDES_POR_CORREO,
            "recuperar:ip:{$ip}" => self::SOLICITUDES_POR_IP,
        ];

        foreach ($limites as $limite => $maximo) {
            if (RateLimiter::tooManyAttempts($limite, $maximo)) {
                throw new RecuperacionPasswordException(
                    'DEMASIADAS_SOLICITUDES',
                    'Has superado el límite de solicitudes. Inténtalo de nuevo en unos minutos.',
                    429,
                    ['reintentar_en_segundos' => RateLimiter::availableIn($limite)],
                );
            }
        }

        if (! Redis::set("{$clave}:cooldown", '1', 'EX', self::COOLDOWN_SEGUNDOS, 'NX')) {
            throw new RecuperacionPasswordException(
                'COOLDOWN_ACTIVO',
                'Espera unos segundos antes de solicitar otro código.',
                429,
                ['reintentar_en_segundos' => max(1, (int) Redis::ttl("{$clave}:cooldown"))],
            );
        }

        foreach (array_keys($limites) as $limite) {
            RateLimiter::hit($limite, self::VENTANA_SOLICITUDES_SEGUNDOS);
        }

        $usuario = $this->cuentas($correo)->firstWhere('estado', 'activo');
        $codigo = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        // Sin cuenta se guarda un desafío imposible de acertar: verificar se comporta igual en ambos casos.
        Redis::setex("{$clave}:otp", self::TTL_CODIGO_SEGUNDOS, $this->firmar($usuario ? $codigo : Str::random(40)));
        Redis::del("{$clave}:intentos");

        if ($usuario) {
            CorreoTransaccional::enviarSeguro(
                $correo,
                new CodigoRecuperacionMail($usuario->nombre, $codigo, intdiv(self::TTL_CODIGO_SEGUNDOS, 60)),
                ['flujo' => 'recuperar_password'],
            );
        }
    }

    /**
     * @return string Token de un solo uso para definir la nueva contraseña.
     */
    public function verificar(string $correo, string $codigo): string
    {
        $correo = $this->normalizar($correo);
        $clave = $this->clave($correo);
        $firma = Redis::get("{$clave}:otp");

        if (! $firma) {
            throw $this->codigoExpirado();
        }

        // Se cuenta antes de comparar para que las peticiones simultáneas no ganen intentos extra.
        $intento = (int) Redis::incr("{$clave}:intentos");
        Redis::expire("{$clave}:intentos", self::TTL_CODIGO_SEGUNDOS);

        if ($intento > self::INTENTOS_MAXIMOS || ! hash_equals($firma, $this->firmar($codigo))) {
            if ($intento >= self::INTENTOS_MAXIMOS) {
                Redis::del("{$clave}:otp");

                throw new RecuperacionPasswordException(
                    'OTP_BLOQUEADO_INTENTOS',
                    'Demasiados intentos fallidos. Solicita un nuevo código.',
                );
            }

            throw new RecuperacionPasswordException(
                'OTP_INVALIDO',
                'El código ingresado es incorrecto.',
                detalles: ['intentos_restantes' => self::INTENTOS_MAXIMOS - $intento],
            );
        }

        // Solo quien logra borrar el código obtiene el token.
        if (! Redis::del("{$clave}:otp")) {
            throw $this->codigoExpirado();
        }

        $token = Str::random(64);
        Redis::setex($this->claveReset($token), self::TTL_RESET_SEGUNDOS, $correo);

        return $token;
    }

    /**
     * Cambia la clave en todas las cuentas del correo y cierra sus sesiones.
     */
    public function restablecer(string $token, string $nuevaPassword, string $ip): void
    {
        $correo = Redis::getdel($this->claveReset($token));
        $cuentas = $correo ? $this->cuentas($correo) : collect();

        if ($cuentas->isEmpty()) {
            throw new RecuperacionPasswordException(
                'RESET_TOKEN_INVALIDO',
                'La sesión de restablecimiento no es válida o ha expirado. Solicita un nuevo código.',
            );
        }

        ContextoBd::comoSistema(fn () => DB::table('usuario')->whereIn('id', $cuentas->pluck('id'))->update([
            'password_hash' => Hash::make($nuevaPassword),
            'updated_at' => now(),
        ]));

        foreach ($cuentas as $cuenta) {
            $this->revocacion->revocar($cuenta->id);
        }

        // El bloqueo del login no debe impedir entrar con la clave recién creada.
        Redis::del("auth:intentos:{$ip}:".md5($correo));

        CorreoTransaccional::enviarSeguro(
            $correo,
            new PasswordActualizadaMail($cuentas->first()->nombre, now('America/Lima')->format('d/m/Y \a \l\a\s H:i')),
            ['flujo' => 'password_actualizada'],
        );
    }

    /**
     * Las invitaciones sin activar quedan fuera: su clave se define con el enlace de activación.
     * Como sistema: no hay sesión y el correo puede tener cuentas en varias empresas.
     *
     * @return Collection<int, object>
     */
    private function cuentas(string $correo): Collection
    {
        return ContextoBd::comoSistema(fn () => DB::table('usuario')
            ->whereRaw('LOWER(correo) = ?', [$correo])
            ->where('estado', '!=', 'pendiente_activacion')
            ->get(['id', 'nombre', 'estado']));
    }

    private function normalizar(string $correo): string
    {
        return Str::lower(trim($correo));
    }

    private function clave(string $correo): string
    {
        return 'auth:recuperar:'.hash('sha256', $correo);
    }

    private function claveReset(string $token): string
    {
        return 'auth:recuperar:reset:'.hash('sha256', $token);
    }

    private function firmar(string $codigo): string
    {
        return hash_hmac('sha256', $codigo, (string) config('app.key'));
    }

    private function codigoExpirado(): RecuperacionPasswordException
    {
        return new RecuperacionPasswordException(
            'OTP_EXPIRADO',
            'El código de verificación ha expirado. Solicita uno nuevo.',
        );
    }
}
