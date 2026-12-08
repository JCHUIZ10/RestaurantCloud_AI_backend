<?php

namespace Tests\Feature;

use App\Domains\Caja\Jobs\GenerarComprobanteDigitalJob;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * CU-CAJA-03B: el scheduler reenvia a la cola los documentos pendientes, con un tope de intentos.
 */
class DespacharOutboxComprobantesTest extends TestCase
{
    private string $empresaId = '00000000-0000-4000-8000-000000000001';

    private string $localId = '00000000-0000-4000-8000-000000000010';

    protected function setUp(): void
    {
        parent::setUp();

        Queue::fake();
    }

    public function test_despacha_los_eventos_pendientes(): void
    {
        $id = $this->crearEvento('pendiente', 0);

        $this->artisan('outbox:despachar-comprobantes')->assertSuccessful();

        $this->assertDespachado($id);
    }

    public function test_reintenta_un_evento_fallido_que_aun_tiene_intentos(): void
    {
        $id = $this->crearEvento('fallido', GenerarComprobanteDigitalJob::MAX_INTENTOS - 1);

        $this->artisan('outbox:despachar-comprobantes')->assertSuccessful();

        $this->assertDespachado($id);
    }

    public function test_no_reenvia_un_evento_fallido_con_los_intentos_agotados(): void
    {
        $id = $this->crearEvento('fallido', GenerarComprobanteDigitalJob::MAX_INTENTOS);

        $this->artisan('outbox:despachar-comprobantes')->assertSuccessful();

        $this->assertNoDespachado($id);
        $this->assertSame('fallido', DB::table('outbox_event')->where('id', $id)->value('estado'));
    }

    public function test_un_evento_colgado_vuelve_a_pendiente_si_le_quedan_intentos(): void
    {
        $id = $this->crearEvento('procesando', 1, now()->subMinutes(30));

        $this->artisan('outbox:despachar-comprobantes')->assertSuccessful();

        $this->assertSame('pendiente', DB::table('outbox_event')->where('id', $id)->value('estado'));
        $this->assertDespachado($id);
    }

    public function test_un_evento_colgado_con_los_intentos_agotados_queda_fallido(): void
    {
        $id = $this->crearEvento('procesando', GenerarComprobanteDigitalJob::MAX_INTENTOS, now()->subMinutes(30));

        $this->artisan('outbox:despachar-comprobantes')->assertSuccessful();

        $this->assertSame('fallido', DB::table('outbox_event')->where('id', $id)->value('estado'));
        $this->assertNoDespachado($id);
    }

    private function crearEvento(string $estado, int $intentos, $actualizadoEn = null): string
    {
        $id = (string) Str::uuid();

        DB::table('outbox_event')->insert([
            'id' => $id,
            'empresa_id' => $this->empresaId,
            'local_id' => $this->localId,
            'agregado_tipo' => 'comprobante',
            'agregado_id' => (string) Str::uuid(),
            'tipo_evento' => 'comprobante.digital.solicitado',
            'payload' => json_encode(['creado_por' => null]),
            'estado' => $estado,
            'intentos' => $intentos,
            'disponible_desde' => now()->subMinute(),
            'created_at' => now(),
            'updated_at' => $actualizadoEn ?? now(),
        ]);

        return $id;
    }

    private function assertDespachado(string $eventoId): void
    {
        Queue::assertPushed(GenerarComprobanteDigitalJob::class, fn ($job) => $job->outboxEventId === $eventoId);
    }

    private function assertNoDespachado(string $eventoId): void
    {
        Queue::assertNotPushed(GenerarComprobanteDigitalJob::class, fn ($job) => $job->outboxEventId === $eventoId);
    }
}
