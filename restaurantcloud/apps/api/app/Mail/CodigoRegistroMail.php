<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Código de verificación del correo en el registro de empresa (CU-PROP-01).
 *
 * Se envía en la misma petición, sin cola: si el envío falla, la pantalla debe saberlo.
 */
class CodigoRegistroMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $nombreDestinatario,
        public readonly string $codigo,
        public readonly int $minutosExpiracion,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Confirma tu correo — ÁUREA');
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.codigo_registro',
            text: 'emails.codigo_registro_texto',
        );
    }
}
