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
 * Aviso de seguridad: la contraseña de la cuenta fue cambiada (CU-AUTH-02).
 */
class PasswordActualizadaMail extends Mailable implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $nombreDestinatario,
        public readonly string $fechaCambio,
    ) {
        $this->onQueue('correos');
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Tu contraseña fue actualizada — ÁUREA');
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.password_actualizada',
            text: 'emails.password_actualizada_texto',
        );
    }
}
