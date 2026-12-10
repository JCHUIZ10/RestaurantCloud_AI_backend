<?php

namespace App\Domains\Auth\Exceptions;

use DomainException;

/**
 * Error de negocio del flujo de recuperación de contraseña (CU-AUTH-02).
 */
class RecuperacionPasswordException extends DomainException
{
    /**
     * @param  array<string, int>|null  $detalles
     */
    public function __construct(
        public readonly string $codigo,
        string $mensaje,
        public readonly int $estadoHttp = 400,
        public readonly ?array $detalles = null,
    ) {
        parent::__construct($mensaje);
    }
}
