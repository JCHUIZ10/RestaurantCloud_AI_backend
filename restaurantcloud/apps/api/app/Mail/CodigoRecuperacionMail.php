<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Código de verificación para recuperar la contraseña (CU-AUTH-02).
 *
 * Va por cola para que el tiempo de respuesta no delate si la cuenta existe,
 * y cifrado para que el código no quede legible en Redis.
 */
class CodigoRecuperacionMail extends Mailable implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $nombreDestinatario,
        public readonly string $codigo,
        public readonly int $minutosExpiracion,
    ) {
        $this->onQueue('correos');
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Tu código de verificación — ÁUREA');
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.codigo_recuperacion',
            text: 'emails.codigo_recuperacion_texto',
        );
    }
}
