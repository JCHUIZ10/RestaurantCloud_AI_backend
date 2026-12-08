<?php

namespace App\Domains\Auth\Services;

use Illuminate\Support\Facades\Redis;

/**
 * Invalida de golpe todas las sesiones de un usuario sin indexarlas.
 *
 * Guarda el instante de la revocación; el middleware rechaza toda sesión emitida antes de él.
 * Las sesiones emitidas después (por ejemplo, tras reactivar la cuenta) siguen siendo válidas.
 */
class RevocacionSesiones
{
    /**
     * Una sesión sin uso caduca en 24 h y una revocada se borra en su siguiente uso,
     * así que la marca no necesita vivir más que eso (más un margen).
     */
    private const TTL_MARCA_SEGUNDOS = 90000;

    public function revocar(string $usuarioId): void
    {
        Redis::setex($this->clave($usuarioId), self::TTL_MARCA_SEGUNDOS, (string) microtime(true));
    }

    /**
     * @param  array<string, mixed>  $sesion  Contenido de auth:session:{hash}.
     */
    public function estaRevocada(array $sesion): bool
    {
        $revocadaEn = Redis::get($this->clave((string) $sesion['id']));

        if ($revocadaEn === null || $revocadaEn === false) {
            return false;
        }

        // Las sesiones anteriores a este cambio no traen emitida_en: se consideran antiguas.
        return (float) ($sesion['emitida_en'] ?? 0) <= (float) $revocadaEn;
    }

    private function clave(string $usuarioId): string
    {
        return "auth:revocado:{$usuarioId}";
    }
}
