<?php

namespace Tests\Feature\Saas;

use App\Domains\Suscripcion\Services\CobroSuscripcionService;
use App\Domains\Suscripcion\Services\ReciboSuscripcionService;
use App\Domains\Suscripcion\Services\StripeGatewayService;
use App\Mail\ActivacionCuentaMail;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;
use Mockery\MockInterface;
use Stripe\PaymentIntent;
use Tests\TestCase;

class SaasTenantControllerTest extends TestCase
{
    private string $testRuc = '20603849206';

    private string $testEmail = 'titular.controller.b2b@puertomarino.pe';

    /** Segunda empresa (RUC válido por Módulo 11) para probar reutilización de voucher */
    private string $testRucSegunda = '20612345679';

    private string $testEmailSegunda = 'titular.segunda.b2b@puertomarino.pe';

    private string $tokenSaas;

    private string $tokenProp;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Sesión de prueba en Redis para SuperAdmin SaaS
        $adminSaas = DB::table('usuario')->where('rol', 'admin_saas')->first();
        $adminId = $adminSaas ? $adminSaas->id : (string) Str::uuid();

        $rawTokenSaas = 'test_token_saas_'.Str::random(32);
        $tokenHashSaas = hash('sha256', $rawTokenSaas);

        Redis::setex("auth:session:{$tokenHashSaas}", 3600, json_encode([
            'id' => $adminId,
            'nombre' => 'Super Administrador SaaS',
            'correo' => 'admin@restaurantcloud.pe',
            'rol' => 'admin_saas',
            'empresa_id' => null,
            'local_id' => null,
            'estado' => 'activo',
        ]));
        $this->tokenSaas = $rawTokenSaas;

        // 2. Sesión no autorizada (rol propietario)
        $rawTokenProp = 'test_token_prop_'.Str::random(32);
        $tokenHashProp = hash('sha256', $rawTokenProp);

        Redis::setex("auth:session:{$tokenHashProp}", 3600, json_encode([
            'id' => '00000000-0000-4000-8000-000000000101',
            'nombre' => 'Rodrigo De Las Casas',
            'correo' => 'propietario@aurea.local',
            'rol' => 'propietario',
            'empresa_id' => '00000000-0000-4000-8000-000000000001',
            'local_id' => null,
            'estado' => 'activo',
        ]));
        $this->tokenProp = $rawTokenProp;

        $this->limpiarDatosPrueba();
    }

    protected function tearDown(): void
    {
        $this->limpiarDatosPrueba();
        parent::tearDown();
    }

    private function limpiarDatosPrueba(): void
    {
        foreach ([$this->testRuc, $this->testRucSegunda] as $ruc) {
            $empresa = DB::table('empresa')->where('ruc', $ruc)->first();
            if ($empresa) {
                DB::table('pago')->where('empresa_id', $empresa->id)->delete();
                DB::table('local')->where('empresa_id', $empresa->id)->delete();
                DB::table('usuario')->where('empresa_id', $empresa->id)->delete();
                DB::table('suscripcion')->where('empresa_id', $empresa->id)->delete();
                DB::table('empresa')->where('id', $empresa->id)->delete();
            }
        }

        DB::table('usuario')->whereIn('correo', [$this->testEmail, $this->testEmailSegunda])->delete();
    }

    private function headersSaas(): array
    {
        return [
            'Authorization' => "Bearer {$this->tokenSaas}",
            'Accept' => 'application/json',
        ];
    }

    private function headersProp(): array
    {
        return [
            'Authorization' => "Bearer {$this->tokenProp}",
            'Accept' => 'application/json',
        ];
    }

    /**
     * Payload de alta manual válido; cada test de validación altera un solo campo.
     *
     * @return array<string, mixed>
     */
    private function payloadAltaValido(): array
    {
        return [
            'ruc' => $this->testRuc,
            'razon_social' => 'Cevichería Puerto Marino S.A.C.',
            'propietario_nombre' => 'Jorge Medina Castro',
            'propietario_email' => $this->testEmail,
            'propietario_telefono' => '+51 991 882 334',
            'plan_id' => 2,
            'ciclo_facturacion' => 'anual',
            'fecha_inicio' => now()->toDateString(),
            'fecha_fin_periodo' => now()->addYear()->toDateString(),
            'monto_cobrado_pen' => 800.0,
            'origen_pago' => 'transferencia_bancaria',
            'numero_operacion' => 'OP-90481239-BCP',
            'fecha_operacion' => now()->toDateString(),
            'nota_administrativa' => 'Abono anual confirmado en BCP por tesorería.',
        ];
    }

    private function assertAltaRechazadaSinCrearEmpresa(array $payload): void
    {
        $this->postJson('/api/v1/saas/tenants/alta-manual', $payload, $this->headersSaas())
            ->assertStatus(422)
            ->assertJsonPath('exito', false);

        $this->assertFalse(DB::table('empresa')->where('ruc', $this->testRuc)->exists());
    }

    public function test_alta_manual_rechaza_fin_de_periodo_anterior_o_igual_al_inicio(): void
    {
        $payload = $this->payloadAltaValido();
        $payload['fecha_fin_periodo'] = now()->subDay()->toDateString();
        $this->assertAltaRechazadaSinCrearEmpresa($payload);

        $payload['fecha_fin_periodo'] = $payload['fecha_inicio'];
        $this->assertAltaRechazadaSinCrearEmpresa($payload);
    }

    public function test_alta_manual_rechaza_fecha_de_operacion_futura(): void
    {
        $payload = $this->payloadAltaValido();
        $payload['fecha_operacion'] = now()->addDays(2)->toDateString();

        $this->assertAltaRechazadaSinCrearEmpresa($payload);
    }

    public function test_alta_manual_rechaza_telefono_que_no_es_movil_peruano(): void
    {
        $payload = $this->payloadAltaValido();
        $payload['propietario_telefono'] = '01 445 1234'; // fijo de Lima

        $this->assertAltaRechazadaSinCrearEmpresa($payload);
    }

    public function test_alta_manual_rechaza_voucher_ya_usado_en_otro_pago(): void
    {
        $this->postJson('/api/v1/saas/tenants/alta-manual', $this->payloadAltaValido(), $this->headersSaas())
            ->assertStatus(201);

        // Otra empresa con la misma constancia bancaria (distinta capitalización)
        $payload = $this->payloadAltaValido();
        $payload['ruc'] = $this->testRucSegunda;
        $payload['razon_social'] = 'Pollería El Segundo Abono S.A.C.';
        $payload['propietario_email'] = $this->testEmailSegunda;
        $payload['numero_operacion'] = strtolower($payload['numero_operacion']);

        $this->postJson('/api/v1/saas/tenants/alta-manual', $payload, $this->headersSaas())
            ->assertStatus(409)
            ->assertJsonPath('exito', false);

        $this->assertFalse(DB::table('empresa')->where('ruc', $this->testRucSegunda)->exists());

        // El mismo número con otro medio de pago sí es otra operación
        $payload['origen_pago'] = 'yape_empresa';
        $this->postJson('/api/v1/saas/tenants/alta-manual', $payload, $this->headersSaas())
            ->assertStatus(201);
    }

    public function test_alta_manual_rechaza_numero_de_operacion_demasiado_corto(): void
    {
        $payload = $this->payloadAltaValido();
        $payload['numero_operacion'] = 'OP1';

        $this->assertAltaRechazadaSinCrearEmpresa($payload);
    }

    /** @return array<string, mixed> Alta de prueba gratuita: sin ningún dato de pago. */
    private function payloadPrueba(): array
    {
        return [
            ...array_diff_key($this->payloadAltaValido(), array_flip(['monto_cobrado_pen', 'origen_pago', 'numero_operacion', 'fecha_operacion'])),
            'tipo_alta' => 'prueba',
            'nota_administrativa' => 'Prueba acordada en la demostración comercial.',
        ];
    }

    /** @return string Id de la empresa creada. */
    private function altaDePrueba(): string
    {
        return $this->postJson('/api/v1/saas/tenants/alta-manual', $this->payloadPrueba(), $this->headersSaas())
            ->assertStatus(201)
            ->assertJsonPath('datos.pago_id', null)
            ->json('datos.empresa_id');
    }

    /** @return array<string, string> */
    private function headersPropietarioDe(string $empresaId): array
    {
        $token = 'test_token_prueba_'.Str::random(32);
        Redis::setex('auth:session:'.hash('sha256', $token), 3600, json_encode([
            'id' => DB::table('usuario')->where('empresa_id', $empresaId)->value('id'),
            'nombre' => 'Jorge Medina Castro',
            'correo' => $this->testEmail,
            'rol' => 'propietario',
            'empresa_id' => $empresaId,
            'local_id' => null,
            'estado' => 'activo',
        ]));

        return ['Authorization' => "Bearer {$token}", 'Accept' => 'application/json'];
    }

    public function test_alta_de_prueba_no_registra_pago_ni_suma_al_mrr(): void
    {
        $mrrAntes = $this->getJson('/api/v1/saas/tenants', $this->headersSaas())->json('datos.metricas.mrr_total_pen');

        $empresaId = $this->altaDePrueba();

        $this->assertSame(0, DB::table('pago')->where('empresa_id', $empresaId)->count());
        $this->assertTrue((bool) DB::table('suscripcion')->where('empresa_id', $empresaId)->value('es_prueba'));

        $listado = $this->getJson("/api/v1/saas/tenants?buscar={$this->testRuc}", $this->headersSaas())
            ->assertOk()
            ->assertJsonPath('datos.tenants.0.es_prueba', true)
            ->assertJsonPath('datos.tenants.0.origen_pago_tipo', null)
            ->assertJsonPath('datos.tenants.0.metodo_pago_detalle', 'Sin pagos');
        $this->assertEquals($mrrAntes, $listado->json('datos.metricas.mrr_total_pen'));

        $this->getJson("/api/v1/saas/tenants/{$empresaId}", $this->headersSaas())
            ->assertOk()
            ->assertJsonPath('datos.es_prueba', true)
            ->assertJsonPath('datos.metodo_pago_detalle', 'Sin pagos');
    }

    public function test_alta_de_prueba_exige_motivo_y_un_fin_futuro(): void
    {
        $this->assertAltaRechazadaSinCrearEmpresa([...$this->payloadPrueba(), 'nota_administrativa' => 'corta']);
        $this->assertAltaRechazadaSinCrearEmpresa([
            ...$this->payloadPrueba(),
            'fecha_inicio' => now()->subMonths(2)->toDateString(),
            'fecha_fin_periodo' => now()->subMonth()->toDateString(),
        ]);
        $this->assertAltaRechazadaSinCrearEmpresa([...$this->payloadPrueba(), 'tipo_alta' => 'gratis']);
    }

    public function test_alta_de_prueba_dura_hasta_fin_del_dia_y_lo_avisa_por_correo(): void
    {
        Mail::fake();
        $fin = now()->addDays(15);

        $respuesta = $this->postJson('/api/v1/saas/tenants/alta-manual', [
            ...$this->payloadPrueba(),
            'fecha_fin_periodo' => $fin->toDateString(),
        ], $this->headersSaas())
            ->assertStatus(201)
            ->assertJsonPath('datos.correo_enviado', true);

        $guardado = DB::table('suscripcion')->where('empresa_id', $respuesta->json('datos.empresa_id'))->value('fecha_fin_periodo');
        $this->assertSame($fin->format('Y-m-d').' 23:59:59', Carbon::parse($guardado)->timezone(config('app.timezone'))->format('Y-m-d H:i:s'));

        $nota = "Tienes acceso gratuito al Plan Pro hasta el {$fin->format('d/m/Y')}.";
        Mail::assertSent(ActivacionCuentaMail::class, function (ActivacionCuentaMail $correo) use ($nota): bool {
            $correo->assertSeeInHtml($nota);
            $correo->assertSeeInText($nota);

            return true;
        });

        $this->postJson("/api/v1/saas/tenants/{$respuesta->json('datos.empresa_id')}/notificar-cobro", [], $this->headersSaas())
            ->assertOk()
            ->assertJsonPath('datos.correo_enviado', true);
        Mail::assertSent(ActivacionCuentaMail::class, fn (ActivacionCuentaMail $correo): bool => $correo->notaAcceso === $nota
            && str_contains($correo->asunto, 'renovado'));
    }

    public function test_si_el_correo_falla_el_alta_sigue_en_pie(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('SMTP simulado caído'));

        $this->postJson('/api/v1/saas/tenants/alta-manual', $this->payloadAltaValido(), $this->headersSaas())
            ->assertStatus(201)
            ->assertJsonPath('datos.correo_enviado', false);

        $this->assertTrue(DB::table('empresa')->where('ruc', $this->testRuc)->exists());
    }

    public function test_una_suscripcion_en_gracia_aparece_en_su_pestana_y_metricas(): void
    {
        $antes = $this->getJson('/api/v1/saas/tenants', $this->headersSaas())->json('datos.metricas');

        $empresaId = $this->postJson('/api/v1/saas/tenants/alta-manual', $this->payloadAltaValido(), $this->headersSaas())
            ->assertStatus(201)
            ->json('datos.empresa_id');
        DB::table('suscripcion')->where('empresa_id', $empresaId)->update(['estado' => 'en_gracia']);

        $listado = $this->getJson("/api/v1/saas/tenants?tab_estado=periodo_gracia&buscar={$this->testRuc}", $this->headersSaas())
            ->assertOk()
            ->assertJsonPath('datos.total_filas', 1)
            ->assertJsonPath('datos.tenants.0.estado_suscripcion', 'periodo_gracia');
        $this->assertSame($antes['suscripciones_en_gracia'] + 1, $listado->json('datos.metricas.suscripciones_en_gracia'));
        $this->assertGreaterThan($antes['mrr_en_riesgo_pen'], $listado->json('datos.metricas.mrr_en_riesgo_pen'));

        $this->getJson("/api/v1/saas/tenants/{$empresaId}", $this->headersSaas())
            ->assertOk()
            ->assertJsonPath('datos.estado_suscripcion', 'periodo_gracia');
    }

    public function test_prueba_vencida_se_suspende_sin_intentar_cobrar(): void
    {
        $empresaId = $this->altaDePrueba();
        DB::table('suscripcion')->where('empresa_id', $empresaId)->update(['fecha_fin_periodo' => now()->subHour()]);

        app(CobroSuscripcionService::class)->procesarVencimientos();

        $this->assertSame('suspendida', DB::table('suscripcion')->where('empresa_id', $empresaId)->value('estado'));
        $this->assertSame('suspendida', DB::table('empresa')->where('id', $empresaId)->value('estado'));
        $this->assertSame(0, DB::table('pago')->where('empresa_id', $empresaId)->count());
    }

    public function test_pagar_convierte_la_prueba_en_suscripcion(): void
    {
        $empresaId = $this->altaDePrueba();
        DB::table('empresa')->where('id', $empresaId)->update(['stripe_customer_id' => 'cus_test_prueba']);
        DB::table('suscripcion')->where('empresa_id', $empresaId)->update(['estado' => 'suspendida']);
        $this->mock(StripeGatewayService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('cobrarRenovacion')->once()
                ->andReturn(PaymentIntent::constructFrom(['id' => 'pi_fin_prueba', 'status' => 'succeeded']));
        });
        $this->mock(ReciboSuscripcionService::class)->shouldReceive('generarPdf');

        $this->assertTrue(app(CobroSuscripcionService::class)->regularizarPendiente($empresaId)['exito']);

        $suscripcion = DB::table('suscripcion')->where('empresa_id', $empresaId)->first();
        $this->assertSame('activa', $suscripcion->estado);
        $this->assertFalse((bool) $suscripcion->es_prueba);
    }

    public function test_cobro_rechazado_tras_la_prueba_no_concede_dias_de_gracia(): void
    {
        $empresaId = $this->altaDePrueba();
        DB::table('suscripcion')->where('empresa_id', $empresaId)->update(['fecha_fin_periodo' => now()->subHour()]);

        $this->assertFalse(app(CobroSuscripcionService::class)->regularizarPendiente($empresaId)['exito']);

        $suscripcion = DB::table('suscripcion')->where('empresa_id', $empresaId)->first();
        $this->assertSame('activa', $suscripcion->estado);
        $this->assertNull($suscripcion->fecha_corte_gracia);
    }

    public function test_no_se_puede_cambiar_de_plan_durante_la_prueba(): void
    {
        $headers = $this->headersPropietarioDe($this->altaDePrueba());

        $this->postJson('/api/v1/propietario/suscripcion/simular-upgrade', ['nuevo_plan_id' => 3], $headers)
            ->assertStatus(409)
            ->assertJsonPath('errores.0.codigo', 'SUSCRIPCION_EN_PRUEBA');

        $this->getJson('/api/v1/propietario/suscripcion', $headers)
            ->assertOk()
            ->assertJsonPath('datos.es_prueba', true);
    }

    /**
     * Test 1: Rechazo de acceso a usuarios sin rol admin_saas (403)
     */
    public function test_usuario_no_saas_es_rechazado_con_403(): void
    {
        $response = $this->getJson('/api/v1/saas/tenants', $this->headersProp());

        $response->assertStatus(403);
        $response->assertJsonPath('exito', false);
    }

    /**
     * Test 2: Admin SaaS puede listar tenants y consultar métricas consolidadas
     */
    public function test_admin_saas_puede_listar_tenants_y_metricas(): void
    {
        $response = $this->getJson('/api/v1/saas/tenants', $this->headersSaas());

        $response->assertStatus(200);
        $response->assertJsonPath('exito', true);

        // Validar KPIs de plataforma
        $metricas = $response->json('datos.metricas');
        $this->assertNotNull($metricas);
        $this->assertArrayHasKey('total_empresas', $metricas);
        $this->assertArrayHasKey('mrr_total_pen', $metricas);
        $this->assertArrayHasKey('suscripciones_activas', $metricas);
        $this->assertArrayHasKey('suscripciones_pendiente_baja', $metricas);
        $this->assertIsInt($metricas['suscripciones_pendiente_baja']);
        $this->assertArrayHasKey('sedes_operativas_totales', $metricas);

        // Validar listado de tenants
        $tenants = $response->json('datos.tenants');
        $this->assertIsArray($tenants);
        $this->assertNotEmpty($tenants);
        $this->assertArrayHasKey('empresa_id', $tenants[0]);
        $this->assertArrayHasKey('razon_social', $tenants[0]);
        $this->assertArrayHasKey('ruc', $tenants[0]);
        $this->assertArrayHasKey('plan_nombre', $tenants[0]);
    }

    /**
     * Test 3: Validación sintáctica de campos en alta manual (422)
     */
    public function test_alta_manual_valida_campos_requeridos_y_monto(): void
    {
        $payloadInvalido = [
            'ruc' => '20603849206',
            'razon_social' => '', // Inválido
            'direccion_sede' => 'Calle 1',
            'propietario_nombre' => 'Test',
            'propietario_email' => 'correo-invalido', // Inválido
            'propietario_telefono' => '+51 987654321',
            'plan_id' => 2,
            'ciclo_facturacion' => 'anual',
            'monto_cobrado_pen' => 0.0, // Inválido <= 0
            'origen_pago' => 'transferencia_bancaria',
            'numero_operacion' => '', // Inválido
        ];

        $response = $this->postJson('/api/v1/saas/tenants/alta-manual', $payloadInvalido, $this->headersSaas());

        $response->assertStatus(422);
        $response->assertJsonPath('exito', false);
    }

    /**
     * Test 4: Alta manual B2B exitosa completa contra PostgreSQL y capability token en Redis
     */
    public function test_alta_manual_exitosa_crea_tenant_y_capability_token(): void
    {
        $payload = [
            'ruc' => $this->testRuc,
            'razon_social' => 'Cevichería Puerto Marino S.A.C.',
            'direccion_sede' => 'Av. Primavera 450, Santiago de Surco, Lima',
            'propietario_nombre' => 'Jorge Medina Castro',
            'propietario_email' => $this->testEmail,
            'propietario_telefono' => '+51 991 882 334',
            'plan_id' => 2,
            'ciclo_facturacion' => 'anual',
            'monto_cobrado_pen' => 800.0,
            'origen_pago' => 'transferencia_bancaria',
            'numero_operacion' => 'OP-90481239-BCP',
            'nota_administrativa' => 'Abono anual confirmado en BCP por tesorería.',
        ];

        $response = $this->postJson('/api/v1/saas/tenants/alta-manual', $payload, $this->headersSaas());

        $response->assertStatus(201);
        $response->assertJsonPath('exito', true);

        $datos = $response->json('datos');
        $this->assertNotEmpty($datos['empresa_id']);
        $this->assertNotEmpty($datos['invitacion_token']);
        $this->assertStringContainsString('/activar-cuenta?token=', $datos['invitacion_url']);
        $this->assertStringEndsWith($datos['invitacion_token'], $datos['invitacion_url']);
        $this->assertArrayNotHasKey('email_enviado', $datos);

        $empresaId = $datos['empresa_id'];
        $token = $datos['invitacion_token'];

        // Verificar que no se creó sede ficticia en PostgreSQL
        $this->assertEquals(0, DB::table('local')->where('empresa_id', $empresaId)->count());

        // El teléfono del titular se guarda normalizado al estándar peruano
        $this->assertSame('+51 991 882 334', DB::table('empresa')->where('id', $empresaId)->value('telefono'));

        // 5. Test de Expediente 360° (Vista 2)
        $resDetalle = $this->getJson("/api/v1/saas/tenants/{$empresaId}", $this->headersSaas());
        $resDetalle->assertStatus(200);
        $resDetalle->assertJsonPath('exito', true);
        $resDetalle->assertJsonPath('datos.ruc', $this->testRuc);
        $resDetalle->assertJsonPath('datos.propietario_titular.nombre', 'Jorge Medina Castro');
        $resDetalle->assertJsonPath('datos.plan.nombre', 'Pro');
        $this->assertNotEmpty($resDetalle->json('datos.historial_pagos'));

        // 6. Test de Reenvío / Renovación de Capability Token
        $resNotificar = $this->postJson("/api/v1/saas/tenants/{$empresaId}/notificar-cobro", [], $this->headersSaas());
        $resNotificar->assertStatus(200);
        $resNotificar->assertJsonPath('exito', true);
        $this->assertNotEmpty($resNotificar->json('datos.invitacion_token'));

        // 7. Test de Suspensión Preventiva
        $this->postJson("/api/v1/saas/tenants/{$empresaId}/suspender", [], $this->headersSaas())->assertStatus(422);

        $resSuspender = $this->postJson("/api/v1/saas/tenants/{$empresaId}/suspender", [
            'motivo' => 'Uso indebido',
            'detalle' => 'Suspendida tras una revisión del equipo SaaS.',
        ], $this->headersSaas());
        $resSuspender->assertStatus(200);
        $resSuspender->assertJsonPath('datos.estado', 'suspendida');

        $empresaBd = DB::table('empresa')->where('id', $empresaId)->first();
        $this->assertEquals('suspendida', $empresaBd->estado);
        $this->assertSame(1, DB::table('suscripcion_suspension')->where('empresa_id', $empresaId)->where('estado', 'activa')->count());

        // 8. Reactivación: exige nota de auditoría y cierra la suspensión administrativa
        $this->postJson("/api/v1/saas/tenants/{$empresaId}/reactivar", ['nota' => 'corta'], $this->headersSaas())->assertStatus(422);

        $this->postJson("/api/v1/saas/tenants/{$empresaId}/reactivar", [
            'nota' => 'Se aclaró el caso con el titular y se levanta la suspensión.',
        ], $this->headersSaas())
            ->assertStatus(200)
            ->assertJsonPath('datos.estado', 'activa');

        $this->assertEquals('activa', DB::table('empresa')->where('id', $empresaId)->value('estado'));
        $this->assertEquals('activa', DB::table('suscripcion')->where('empresa_id', $empresaId)->latest('created_at')->value('estado'));
        $this->assertSame(0, DB::table('suscripcion_suspension')->where('empresa_id', $empresaId)->where('estado', 'activa')->count());
        $this->assertSame(1, DB::table('suscripcion_suspension')->where('empresa_id', $empresaId)->where('estado', 'resuelta_reactivada')->count());

        $this->postJson("/api/v1/saas/tenants/{$empresaId}/reactivar", [
            'nota' => 'Intento de reactivar una empresa que ya está activa.',
        ], $this->headersSaas())->assertStatus(409);
    }
}
