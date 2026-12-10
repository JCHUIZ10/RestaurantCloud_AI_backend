<?php

namespace Tests\Feature\Correos;

use App\Mail\CodigoRecuperacionMail;
use App\Mail\PasswordActualizadaMail;
use Tests\TestCase;

class RecuperacionPasswordMailTest extends TestCase
{
    public function test_el_correo_del_codigo_muestra_el_codigo_y_su_vigencia(): void
    {
        $mail = new CodigoRecuperacionMail('Rosa', '048213', 10);

        $mail->assertSeeInHtml('048213');
        $mail->assertSeeInHtml('10 minutos');
        $mail->assertSeeInText('048213');
        $this->assertSame('correos', $mail->queue);
    }

    public function test_el_aviso_de_cambio_no_dice_que_la_cuenta_sigue_igual(): void
    {
        $mail = new PasswordActualizadaMail('Rosa', '09/12/2026 a las 10:00');

        $mail->assertSeeInHtml('09/12/2026 a las 10:00');
        $mail->assertSeeInHtml('Si no hiciste este cambio');
        $mail->assertDontSeeInHtml('tu cuenta no sufrirá cambios');
        $mail->assertSeeInText('Si no hiciste este cambio');
    }
}
