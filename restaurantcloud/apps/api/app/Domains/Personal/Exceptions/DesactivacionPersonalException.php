<?php

namespace App\Domains\Personal\Exceptions;

/**
 * Error de negocio al desactivar a un colaborador, con el código y el estado HTTP que debe recibir el cliente.
 */
class DesactivacionPersonalException extends \RuntimeException
{
    public function __construct(public string $codigo, string $mensaje, public int $status = 409)
    {
        parent::__construct($mensaje);
    }
}
