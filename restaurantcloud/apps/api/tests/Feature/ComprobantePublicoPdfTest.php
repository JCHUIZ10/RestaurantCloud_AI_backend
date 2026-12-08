<?php

namespace Tests\Feature;

use App\Domains\Caja\Jobs\GenerarComprobanteDigitalJob;
use App\Domains\Caja\Services\ComprobanteDigitalService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * CU-CAJA-03B: consulta pública del comprobante y descarga de su PDF privado mediante el token QR.
 */
class ComprobantePublicoPdfTest extends TestCase
{
    private string $empresaId = '00000000-0000-4000-8000-000000000001';

    private string $localId = '00000000-0000-4000-8000-000000000010';

    private string $cajeroId = '00000000-0000-4000-8000-000000000105';

    private string $tokenCajero;

    protected function setUp(): void
    {
        parent::setUp();

        // La generación se invoca a mano en cada prueba: así se controla cuándo el PDF pasa a existir.
        Queue::fake();
        Storage::fake('s3');

        $rawToken = 'test_token_pdf_publico_'.Str::random(32);
        Redis::setex('auth:session:'.hash('sha256', $rawToken), 3600, json_encode([
            'id' => $this->cajeroId,
            'nombre' => 'Lucía Quispe',
            'correo' => 'lucia.quispe@aurea.local',
            'rol' => 'cajero',
            'empresa_id' => $this->empresaId,
            'local_id' => $this->localId,
            'estado' => 'activo',
        ]));
        $this->tokenCajero = $rawToken;
    }

    public function test_un_token_con_formato_invalido_devuelve_404(): void
    {
        $this->getJson('/api/v1/public/comprobantes/no-es-un-token/pdf')
            ->assertStatus(404)
            ->assertJsonPath('errores.0.codigo', 'COMPROBANTE_NO_ENCONTRADO');
    }

    public function test_un_token_inexistente_devuelve_404(): void
    {
        $this->getJson('/api/v1/public/comprobantes/'.Str::uuid().'/pdf')->assertStatus(404);
    }

    public function test_mientras_el_pdf_se_genera_la_consulta_lo_informa_y_la_descarga_responde_409(): void
    {
        $cobro = $this->cobrar();

        $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital'])
            ->assertOk()
            ->assertJsonPath('datos.documento_digital.estado', 'generando')
            ->assertJsonPath('datos.documento_digital.pdf_disponible', false)
            ->assertJsonPath('datos.documento_digital.url_descarga_pdf', null);

        $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital'].'/pdf')
            ->assertStatus(409)
            ->assertJsonPath('errores.0.codigo', 'DOCUMENTO_AUN_NO_DISPONIBLE');
    }

    public function test_si_la_generacion_agoto_sus_intentos_la_consulta_informa_el_error(): void
    {
        $cobro = $this->cobrar();

        // Con intentos disponibles el sistema sigue reintentando: para el cliente sigue "generando".
        DB::table('outbox_event')->where('agregado_id', $cobro['comprobante_id'])->update([
            'estado' => 'fallido',
            'intentos' => GenerarComprobanteDigitalJob::MAX_INTENTOS - 1,
        ]);
        $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital'])
            ->assertOk()
            ->assertJsonPath('datos.documento_digital.estado', 'generando');

        DB::table('outbox_event')->where('agregado_id', $cobro['comprobante_id'])->update([
            'intentos' => GenerarComprobanteDigitalJob::MAX_INTENTOS,
        ]);
        $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital'])
            ->assertOk()
            ->assertJsonPath('datos.documento_digital.estado', 'error')
            ->assertJsonPath('datos.documento_digital.pdf_disponible', false)
            ->assertJsonPath('datos.documento_digital.url_descarga_pdf', null);
    }

    public function test_con_el_pdf_generado_la_descarga_entrega_el_archivo_sin_exponer_la_clave(): void
    {
        $cobro = $this->cobrar();
        $archivo = app(ComprobanteDigitalService::class)->generarPdf($cobro['comprobante_id'], $this->cajeroId);

        $consulta = $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital']);
        $consulta->assertOk()
            ->assertJsonPath('datos.documento_digital.estado', 'disponible')
            ->assertJsonPath('datos.documento_digital.pdf_disponible', true);

        $url = $consulta->json('datos.documento_digital.url_descarga_pdf');
        $this->assertStringContainsString('/api/v1/public/comprobantes/'.$cobro['token_digital'].'/pdf', $url);
        $this->assertStringNotContainsString($archivo->object_key, $consulta->getContent());

        $descarga = $this->get('/api/v1/public/comprobantes/'.$cobro['token_digital'].'/pdf');
        $descarga->assertOk();
        $this->assertSame('application/pdf', $descarga->headers->get('Content-Type'));
        $this->assertStringContainsString('inline', (string) $descarga->headers->get('Content-Disposition'));
        $this->assertStringContainsString('no-store', (string) $descarga->headers->get('Cache-Control'));
        $this->assertSame('nosniff', $descarga->headers->get('X-Content-Type-Options'));

        $contenido = $descarga->streamedContent();
        $this->assertSame(Storage::disk('s3')->get($archivo->object_key), $contenido);
        $this->assertSame($archivo->sha256, hash('sha256', $contenido));
        $this->assertStringStartsWith('%PDF', $contenido);
    }

    public function test_si_el_objeto_ya_no_existe_en_el_almacenamiento_responde_503(): void
    {
        $cobro = $this->cobrar();
        $archivo = app(ComprobanteDigitalService::class)->generarPdf($cobro['comprobante_id'], $this->cajeroId);
        Storage::disk('s3')->delete($archivo->object_key);

        $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital'].'/pdf')
            ->assertStatus(503)
            ->assertJsonPath('errores.0.codigo', 'DOCUMENTO_NO_ACCESIBLE');
    }

    /**
     * Cobra un pedido en efectivo y devuelve los datos del comprobante emitido.
     *
     * @return array<string, mixed>
     */
    private function cobrar(): array
    {
        if (! DB::table('caja')->where('local_id', $this->localId)->where('estado', 'abierta')->exists()) {
            DB::table('caja')->insert([
                'id' => (string) Str::uuid(),
                'local_id' => $this->localId,
                'cajero_id' => $this->cajeroId,
                'monto_apertura' => 250.00,
                'estado' => 'abierta',
                'fecha_apertura' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $mesa = DB::table('mesa')->where('local_id', $this->localId)->where('estado', 'activa')->first();
        $producto = DB::table('producto')->where('local_id', $this->localId)->first();

        $pedidoId = (string) Str::uuid();
        DB::table('pedido')->insert([
            'id' => $pedidoId,
            'local_id' => $this->localId,
            'mesa_id' => $mesa->id,
            'mozo_id' => $this->cajeroId,
            'numero_comanda' => 997,
            'comensales' => 1,
            'estado' => 'cuenta_pedida',
            'tipo_comprobante_sugerido' => 'boleta',
            'medio_pago_sugerido' => 'efectivo',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('pedido_item')->insert([
            'id' => (string) Str::uuid(),
            'pedido_id' => $pedidoId,
            'producto_id' => $producto->id,
            'cantidad' => 1,
            'precio_unitario' => 20.00,
            'estado' => 'entregado',
            'estado_pago' => 'pendiente',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $respuesta = $this->withHeaders([
            'Authorization' => 'Bearer '.$this->tokenCajero,
            'Accept' => 'application/json',
        ])->postJson('/api/v1/caja/cobrar', [
            'pedido_id' => $pedidoId,
            'tipo_comprobante' => 'boleta',
            'medio_pago' => 'efectivo',
            'monto_recibido' => 20.00,
            'nombre_cliente' => 'CLIENTE DE PRUEBA',
            'documento_cliente' => '12345678',
        ]);

        $respuesta->assertStatus(200);

        return $respuesta->json('datos');
    }
}
