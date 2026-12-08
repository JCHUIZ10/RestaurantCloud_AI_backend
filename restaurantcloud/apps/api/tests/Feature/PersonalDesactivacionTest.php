<?php

namespace Tests\Feature;

use App\Domains\Auth\Services\SesionService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Personal 4B: desactivar a un colaborador sin dejar mesas huérfanas, dinero sin cierre ni sesiones vivas.
 */
class PersonalDesactivacionTest extends TestCase
{
    private string $empresaId = '00000000-0000-4000-8000-000000000001';

    private string $localId = '00000000-0000-4000-8000-000000000010';

    private string $adminId = '00000000-0000-4000-8000-000000000102';

    private string $tokenAdmin;

    /** @var array<int, string> */
    private array $usuariosCreados = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->tokenAdmin = 'test_token_admin_personal_'.Str::random(32);
        Redis::setex('auth:session:'.hash('sha256', $this->tokenAdmin), 3600, json_encode([
            'id' => $this->adminId,
            'nombre' => 'Valeria Mendoza',
            'correo' => 'admin@aurea.local',
            'rol' => 'admin_local',
            'empresa_id' => $this->empresaId,
            'local_id' => $this->localId,
            'estado' => 'activo',
        ]));
    }

    protected function tearDown(): void
    {
        Redis::del('auth:session:'.hash('sha256', $this->tokenAdmin));
        foreach ($this->usuariosCreados as $id) {
            Redis::del("auth:revocado:{$id}");
        }

        parent::tearDown();
    }

    public function test_un_mozo_con_mesas_abiertas_exige_sustituto_y_las_reasigna_al_desactivarse(): void
    {
        $mozo = $this->crearUsuario('mozo');
        $sustituto = $this->crearUsuario('mozo');
        $pedidoId = $this->abrirPedido($mozo);

        $this->comoAdmin()->getJson("/api/v1/admin/personal/{$mozo}/precheck-desactivacion")
            ->assertOk()
            ->assertJsonPath('datos.requiere_reasignacion', true)
            ->assertJsonPath('datos.puede_desactivar_directo', false)
            ->assertJsonCount(1, 'datos.mesas_activas_pendientes')
            ->assertJsonPath('datos.mesas_activas_pendientes.0.monto_actual', 40)
            ->assertJsonFragment(['id' => $sustituto, 'mesas_activas_count' => 0]);

        $this->comoAdmin()->postJson("/api/v1/admin/personal/{$mozo}/desactivar", ['motivo' => 'Fin de contrato'])
            ->assertStatus(422)
            ->assertJsonPath('errores.0.codigo', 'ERR_MOZO_SUSTITUTO_REQUERIDO');
        $this->assertSame('activo', DB::table('usuario')->where('id', $mozo)->value('estado'));

        $this->comoAdmin()->postJson("/api/v1/admin/personal/{$mozo}/desactivar", [
            'motivo' => 'Fin de contrato',
            'mozo_sustituto_id' => $sustituto,
        ])
            ->assertOk()
            ->assertJsonPath('datos.mesas_reasignadas', 1);

        $this->assertSame('inactivo', DB::table('usuario')->where('id', $mozo)->value('estado'));
        $this->assertSame($sustituto, DB::table('pedido')->where('id', $pedidoId)->value('mozo_id'));

        $auditoria = DB::table('log_auditoria')
            ->where('accion', 'personal.desactivado')
            ->where('entidad_id', $mozo)
            ->first();
        $this->assertNotNull($auditoria);
        $this->assertSame($this->adminId, $auditoria->usuario_id);
        $detalle = json_decode($auditoria->detalle, true);
        $this->assertSame('Fin de contrato', $detalle['motivo']);
        $this->assertSame([$pedidoId], $detalle['pedidos_reasignados']);
    }

    public function test_el_sustituto_debe_ser_un_mozo_activo_de_la_misma_sede(): void
    {
        $mozo = $this->crearUsuario('mozo');
        $this->abrirPedido($mozo);
        $cajero = $this->crearUsuario('cajero');
        $mozoInactivo = $this->crearUsuario('mozo', 'inactivo');
        $mozoDeOtraSede = $this->crearUsuario('mozo', 'activo', $this->crearOtroLocal());

        foreach ([$cajero, $mozoInactivo, $mozoDeOtraSede, $mozo] as $sustitutoInvalido) {
            $this->comoAdmin()->postJson("/api/v1/admin/personal/{$mozo}/desactivar", [
                'motivo' => 'Fin de contrato',
                'mozo_sustituto_id' => $sustitutoInvalido,
            ])
                ->assertStatus(422)
                ->assertJsonPath('errores.0.codigo', 'ERR_SUSTITUTO_INVALIDO');
        }

        $this->assertSame('activo', DB::table('usuario')->where('id', $mozo)->value('estado'));
    }

    public function test_un_cajero_con_caja_abierta_no_se_puede_desactivar(): void
    {
        $cajero = $this->crearUsuario('cajero');
        DB::table('caja')->insert([
            'id' => (string) Str::uuid(),
            'local_id' => $this->localId,
            'cajero_id' => $cajero,
            'monto_apertura' => 300.00,
            'estado' => 'abierta',
            'fecha_apertura' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->comoAdmin()->getJson("/api/v1/admin/personal/{$cajero}/precheck-desactivacion")
            ->assertOk()
            ->assertJsonPath('datos.puede_desactivar_directo', false)
            ->assertJsonPath('datos.caja_abierta_pendiente.monto_apertura', 300);

        $this->comoAdmin()->postJson("/api/v1/admin/personal/{$cajero}/desactivar", ['motivo' => 'Fin de contrato'])
            ->assertStatus(409)
            ->assertJsonPath('errores.0.codigo', 'ERR_CAJA_ABIERTA_BLOQUEO');

        $this->assertSame('activo', DB::table('usuario')->where('id', $cajero)->value('estado'));
    }

    public function test_desactivar_revoca_las_sesiones_abiertas_y_reactivar_permite_volver_a_entrar(): void
    {
        $mozo = $this->crearUsuario('mozo');
        $sesion = app(SesionService::class)->emitir(DB::table('usuario')->where('id', $mozo)->first());

        $this->withToken($sesion['token'])->getJson('/api/v1/mozo/plano')->assertOk();

        $this->comoAdmin()->postJson("/api/v1/admin/personal/{$mozo}/desactivar", ['motivo' => 'Fin de contrato'])
            ->assertOk()
            ->assertJsonPath('datos.mesas_reasignadas', 0);

        $this->withToken($sesion['token'])->getJson('/api/v1/mozo/plano')
            ->assertStatus(401)
            ->assertJsonPath('errores.0.codigo', 'SESION_REVOCADA');
        $this->assertSame(0, (int) Redis::exists('auth:session:'.hash('sha256', $sesion['token'])));

        $this->postJson('/api/v1/auth/refresh', ['refresh_token' => $sesion['refresh_token']])->assertStatus(403);

        $this->comoAdmin()->postJson("/api/v1/admin/personal/{$mozo}/reactivar")->assertOk();
        $nueva = app(SesionService::class)->emitir(DB::table('usuario')->where('id', $mozo)->first());
        $this->withToken($nueva['token'])->getJson('/api/v1/mozo/plano')->assertOk();
    }

    public function test_no_se_puede_desactivar_a_quien_no_es_personal_operativo_de_la_sede(): void
    {
        $mozoDeOtraSede = $this->crearUsuario('mozo', 'activo', $this->crearOtroLocal());

        foreach ([$mozoDeOtraSede, $this->adminId] as $ajeno) {
            $this->comoAdmin()->getJson("/api/v1/admin/personal/{$ajeno}/precheck-desactivacion")->assertStatus(404);
            $this->comoAdmin()->postJson("/api/v1/admin/personal/{$ajeno}/desactivar", ['motivo' => 'Fin de contrato'])
                ->assertStatus(404);
        }

        $this->assertSame('activo', DB::table('usuario')->where('id', $mozoDeOtraSede)->value('estado'));
        $this->assertSame('activo', DB::table('usuario')->where('id', $this->adminId)->value('estado'));
    }

    private function comoAdmin(): static
    {
        return $this->withHeaders([
            'Authorization' => 'Bearer '.$this->tokenAdmin,
            'Accept' => 'application/json',
        ]);
    }

    private function crearUsuario(string $rol, string $estado = 'activo', ?string $localId = null): string
    {
        $id = (string) Str::uuid();
        DB::table('usuario')->insert([
            'id' => $id,
            'empresa_id' => $this->empresaId,
            'local_id' => $localId ?? $this->localId,
            'nombre' => ucfirst($rol).' '.Str::random(5),
            'correo' => $rol.'-'.Str::random(10).'@test.local',
            'password_hash' => 'hash',
            'telefono' => '999888777',
            'rol' => $rol,
            'estado' => $estado,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->usuariosCreados[] = $id;

        return $id;
    }

    /** Abre un pedido de 2 × S/ 20 (más un ítem anulado que no cuenta) en una mesa libre de la sede. */
    private function abrirPedido(string $mozoId): string
    {
        $mesa = DB::table('mesa')->where('local_id', $this->localId)->where('estado', 'activa')->first();
        $producto = DB::table('producto')->where('local_id', $this->localId)->first();

        $pedidoId = (string) Str::uuid();
        DB::table('pedido')->insert([
            'id' => $pedidoId,
            'local_id' => $this->localId,
            'mesa_id' => $mesa->id,
            'mozo_id' => $mozoId,
            'numero_comanda' => 996,
            'comensales' => 2,
            'estado' => 'enviado',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        foreach (['entregado' => 2, 'anulado' => 5] as $estado => $cantidad) {
            DB::table('pedido_item')->insert([
                'id' => (string) Str::uuid(),
                'pedido_id' => $pedidoId,
                'producto_id' => $producto->id,
                'cantidad' => $cantidad,
                'precio_unitario' => 20.00,
                'estado' => $estado,
                'estado_pago' => 'pendiente',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return $pedidoId;
    }

    private function crearOtroLocal(): string
    {
        $distrito = DB::table('local')->where('id', $this->localId)->value('ubigeo_cod');
        $id = (string) Str::uuid();
        DB::table('local')->insert([
            'id' => $id,
            'empresa_id' => $this->empresaId,
            'nombre' => 'Sede de prueba '.Str::random(4),
            'direccion' => 'Calle de prueba 123',
            'ubigeo_cod' => $distrito,
            'telefono' => '999999999',
            'slug' => 'sede-prueba-'.Str::random(8),
            'estado' => 'activo',
        ]);

        return $id;
    }
}
