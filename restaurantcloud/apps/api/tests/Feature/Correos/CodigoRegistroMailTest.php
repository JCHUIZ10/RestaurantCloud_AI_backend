<?php

namespace Tests\Feature\Correos;

use App\Mail\CodigoRegistroMail;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Redis;
use Illuminate\Testing\TestResponse;
use RuntimeException;
use Tests\TestCase;

class CodigoRegistroMailTest extends TestCase
{
    private const CORREO = 'nueva.duena@correo-prueba.pe';

    private function iniciar(string $correo = self::CORREO): TestResponse
    {
        return $this->postJson('/api/v1/public/registro/iniciar', [
            'plan_id' => 2,
            'tipo_contribuyente' => 'RUC_20',
            'ruc' => '20100017491',
            'razon_social' => 'Gastronomía Costa SAC',
            'telefono' => '999444333',
            'nombre_propietario' => 'Carla Benavides',
            'correo' => $correo,
            'password' => 'SecretoSeguro2026!',
        ]);
    }

    private function codigoGuardado(string $registroId): ?string
    {
        return Redis::get("registro:otp:{$registroId}");
    }

    private function assertCodigoEnviado(string $correo, string $codigo): void
    {
        Mail::assertSent(
            CodigoRegistroMail::class,
            fn (CodigoRegistroMail $mail): bool => $mail->hasTo($correo) && $mail->codigo === $codigo
        );
    }

    public function test_iniciar_envia_el_codigo_al_correo(): void
    {
        Mail::fake();

        $registroId = $this->iniciar()->assertOk()->json('datos.registro_id');

        $this->assertCodigoEnviado(self::CORREO, $this->codigoGuardado($registroId));
    }

    public function test_reenviar_y_modificar_correo_envian_el_codigo_nuevo(): void
    {
        Mail::fake();
        $registroId = $this->iniciar()->json('datos.registro_id');

        $this->postJson('/api/v1/public/registro/reenviar-otp', ['registro_id' => $registroId])->assertOk();
        $this->assertCodigoEnviado(self::CORREO, $this->codigoGuardado($registroId));

        $this->patchJson('/api/v1/public/registro/modificar-correo', [
            'registro_id' => $registroId,
            'nuevo_correo' => 'otra.direccion@correo-prueba.pe',
        ])->assertOk();
        $this->assertCodigoEnviado('otra.direccion@correo-prueba.pe', $this->codigoGuardado($registroId));

        Mail::assertSentCount(3);
    }

    public function test_el_codigo_no_se_escribe_en_los_logs(): void
    {
        Mail::fake();
        $registro = Log::spy();

        $this->iniciar()->assertOk();

        $registro->shouldNotHaveReceived('info');
    }

    public function test_informa_cuando_el_correo_no_se_puede_enviar(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP caído'));

        $this->iniciar()
            ->assertStatus(503)
            ->assertJsonPath('exito', false)
            ->assertJsonPath('errores.0.codigo', 'CORREO_NO_ENVIADO');
    }

    public function test_limita_los_envios_a_un_mismo_correo(): void
    {
        Mail::fake();

        foreach (range(1, 5) as $intento) {
            $this->iniciar()->assertOk();
        }

        $this->iniciar()->assertStatus(429)->assertJsonPath('errores.0.codigo', 'DEMASIADOS_ENVIOS');
        Mail::assertSentCount(5);
    }
}
