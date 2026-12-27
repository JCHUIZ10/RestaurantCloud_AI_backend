<?php

namespace Tests\Feature;

use App\Support\FirmaInterna;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** API privada con la que ms-pronóstico guarda en su base. Cada prueba se revierte también en esa conexión. */
class ResultadosPronosticoTest extends TestCase
{
    protected $connectionsToTransact = [null, 'pronostico'];

    private const SECRETO = 'secreto-de-resultados';

    private string $empresa;

    private string $local;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.pronostico.bd_secreto' => self::SECRETO]);
        $this->empresa = (string) Str::uuid();
        $this->local = (string) Str::uuid();
    }

    private function pedir(string $operacion, array $datos = [], string $secreto = self::SECRETO, ?int $hace = 0): TestResponse
    {
        $cuerpo = json_encode(['operacion' => $operacion, 'datos' => $datos]);
        $marca = (string) (time() - $hace);

        return $this->enviar($cuerpo, $marca, FirmaInterna::firmar($marca, $cuerpo, $secreto));
    }

    private function enviar(string $cuerpo, string $marca, string $firma): TestResponse
    {
        return $this->call('POST', '/api/v1/interno/pronostico', server: [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_TIMESTAMP' => $marca, 'HTTP_X_FIRMA' => $firma,
        ], content: $cuerpo);
    }

    private function ejecucion(array $cambios = []): array
    {
        return [
            'id' => (string) Str::uuid(), 'solicitud_id' => (string) Str::uuid(), 'empresa_id' => $this->empresa,
            'local_id' => $this->local, 'solicitada_por' => (string) Str::uuid(), 'modelo_version_id' => null,
            'version_rc_pronostico' => '0.1.0', 'jornada_actual' => '2026-11-20', 'fecha_inicio' => '2026-11-21',
            'horizonte_dias' => 1, 'datos_desde' => '2025-11-20', 'datos_hasta' => '2026-11-19',
            'huella_datos' => str_repeat('a', 64), 'calendario' => '{}',
            'datos_actualizados_hasta' => '2026-11-19T23:41:12.123456-05:00', 'estado' => 'completada', 'error' => null,
            'duracion_ms' => 120, 'dias_con_ventas' => 30,
            'predicciones' => [[
                'producto_id' => (string) Str::uuid(), 'nombre' => 'Ají de gallina', 'fecha' => '2026-11-21',
                'p50' => 12.5, 'p90' => 18.25, 'metodo' => 'baseline', 'motivo' => 'modelo_no_disponible',
            ]],
            ...$cambios,
        ];
    }

    private function modelo(array $cambios = []): array
    {
        return [
            'id' => (string) Str::uuid(), 'empresa_id' => $this->empresa, 'local_id' => $this->local,
            'algoritmo' => 'hgb', 'version_variables' => 'v1', 'datos_desde' => '2025-01-01', 'datos_hasta' => '2026-01-01',
            'metricas' => '{"mae_modelo": 1.0}', 'ficha' => '{}', 'artefacto_uri' => 'gs://x/y',
            'artefacto_sha256' => str_repeat('b', 64), 'publicado_en' => '2026-01-02T10:00:00+00:00',
            ...$cambios,
        ];
    }

    public function test_sin_secreto_configurado_la_ruta_no_existe(): void
    {
        config(['services.pronostico.bd_secreto' => null]);

        $this->pedir('salud', secreto: '')->assertNotFound();
    }

    public function test_rechaza_peticiones_sin_firma_valida(): void
    {
        $this->postJson('/api/v1/interno/pronostico', ['operacion' => 'salud'])->assertUnauthorized();
        $this->pedir('salud', secreto: 'otro')->assertUnauthorized();
        $this->pedir('salud', hace: 301)->assertUnauthorized();

        // La firma de una operación no sirve para otra
        $marca = (string) time();
        $firma = FirmaInterna::firmar($marca, '{"operacion":"salud","datos":{}}', self::SECRETO);
        $this->enviar('{"operacion":"modelo_vigente","datos":{}}', $marca, $firma)->assertUnauthorized();

        $this->pedir('salud')->assertOk()->assertJsonPath('datos.bd', 'ok');
    }

    public function test_solo_acepta_operaciones_conocidas_con_datos_validos(): void
    {
        $this->pedir('borrar_todo')->assertUnprocessable();
        $this->pedir('buscar_completada', ['solicitud_id' => "' OR 1=1"])->assertUnprocessable();
        $this->pedir('guardar_ejecucion', $this->ejecucion(['predicciones' => [['producto_id' => 'x']]]))->assertUnprocessable();
        $this->pedir('guardar_ejecucion', $this->ejecucion(['predicciones' => 'x']))->assertUnprocessable();
    }

    public function test_guarda_y_recupera_una_ejecucion_con_sus_predicciones(): void
    {
        $ejecucion = $this->ejecucion();
        $this->pedir('guardar_ejecucion', $ejecucion)->assertOk();

        $porId = ['id' => $ejecucion['id'], 'empresa_id' => $this->empresa, 'local_id' => $this->local];
        $leida = $this->pedir('obtener_ejecucion', $porId)->assertOk()->json('datos');

        $this->assertSame('{}', $leida['calendario']);
        $this->assertSame('2026-11-20T04:41:12.123456+00:00', $leida['datos_actualizados_hasta']);
        $this->assertSame('2026-11-21', $leida['fecha_inicio']);
        $this->assertNull($leida['modelo']);
        $this->assertSame('Ají de gallina', $leida['predicciones'][0]['nombre']);
        $this->assertEqualsWithDelta(18.25, (float) $leida['predicciones'][0]['p90'], 0.001);
        $this->assertSame($ejecucion['id'], $this->pedir('buscar_completada', ['solicitud_id' => $ejecucion['solicitud_id']])->json('datos.id'));

        // De otro local, como si no existiera
        $this->pedir('obtener_ejecucion', [...$porId, 'local_id' => (string) Str::uuid()])->assertOk()->assertJsonPath('datos', null);
    }

    public function test_una_solicitud_se_completa_una_sola_vez(): void
    {
        $primera = $this->ejecucion();
        $this->pedir('guardar_ejecucion', $primera)->assertOk();

        $segunda = $this->ejecucion(['solicitud_id' => $primera['solicitud_id']]);
        $this->pedir('guardar_ejecucion', $segunda)->assertConflict();

        $this->assertFalse(DB::connection('pronostico')->table('ejecucion')->where('id', $segunda['id'])->exists());
    }

    public function test_un_local_tiene_un_solo_modelo_vigente_y_puede_volver_al_anterior(): void
    {
        $this->pedir('modelo_vigente', ['local_id' => $this->local])->assertOk()->assertJsonPath('datos', null);

        [$uno, $dos] = [$this->modelo(), $this->modelo()];
        foreach ([$uno, $dos, $uno] as $modelo) {
            $this->pedir('marcar_vigente', $modelo)->assertOk();
            $this->pedir('modelo_vigente', ['local_id' => $this->local])
                ->assertJsonPath('datos.id', $modelo['id'])
                ->assertJsonPath('datos.metricas', '{"mae_modelo": 1.0}')
                ->assertJsonPath('datos.publicado_en', '2026-01-02T10:00:00.000000+00:00');
        }

        $estados = DB::connection('pronostico')->table('modelo_version')->where('local_id', $this->local)->pluck('estado', 'id');
        $this->assertSame('vigente', $estados[$uno['id']]);
        $this->assertSame('retirado', $estados[$dos['id']]);
    }
}
