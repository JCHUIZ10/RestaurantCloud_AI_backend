<?php

namespace Tests\Feature;

use App\Domains\Caja\Jobs\GenerarComprobanteDigitalJob;
use App\Domains\Caja\Services\ComprobanteDigitalService;
use App\Domains\Tenant\Services\LocalService;
use App\Domains\Tenant\Services\TenantProvisioningService;
use App\Mail\CodigoRecuperacionMail;
use App\Support\ContextoBd;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Aislamiento multiempresa aplicado por la base de datos (RLS), con el rol de la aplicación.
 *
 * La suite se conecta como saas_admin, un superusuario al que RLS no se le aplica. Aquí cada prueba
 * prepara sus datos y después baja a rc_app con SET LOCAL ROLE (dura hasta el ROLLBACK de la prueba),
 * así que las consultas y las rutas reales se ejecutan con las políticas activas. El rol lo crea
 * infra/postgres/core/01-usuarios.sh (scripts/test-db-reset.sh lo aplica a la base de pruebas).
 */
class RlsAislamientoTest extends TestCase
{
    private const ROL = 'rc_app';

    private const EMPRESA = '00000000-0000-4000-8000-000000000001';

    private const LOCAL = '00000000-0000-4000-8000-000000000010';

    private const PROPIETARIO = '00000000-0000-4000-8000-000000000101';

    private const CAJERO = '00000000-0000-4000-8000-000000000105';

    private const PASSWORD = 'Clave-De-Prueba-2026';

    /** @var array{empresa: string, local: string, categoria: string, producto: string, slug: string} */
    private array $ajena;

    private string $correoPropietario = 'propietario@aurea.local';

    private string $correoAdmin = 'admin@aurea.local';

    protected function setUp(): void
    {
        parent::setUp();
        if (! ContextoBd::usaRls()) {
            $this->markTestSkipped('RLS solo existe en PostgreSQL.');
        }

        $this->assertTrue(
            DB::table('pg_roles')->where('rolname', self::ROL)->exists(),
            'Falta el rol rc_app: ejecuta scripts/test-db-reset.sh o infra/postgres/core/01-usuarios.sh.',
        );

        DB::table('usuario')->whereIn('correo', [$this->correoPropietario, $this->correoAdmin])
            ->update(['password_hash' => Hash::make(self::PASSWORD), 'estado' => 'activo']);
        DB::table('empresa')->where('id', self::EMPRESA)->update(['estado' => 'activa']);

        $this->crearEmpresaAjena();
        $this->limpiarCaches();
    }

    protected function tearDown(): void
    {
        $this->limpiarCaches();

        parent::tearDown();
    }

    public function test_el_rol_de_la_aplicacion_no_puede_saltarse_rls(): void
    {
        $rol = DB::table('pg_roles')->where('rolname', self::ROL)->first();

        $this->assertFalse($rol->rolsuper);
        $this->assertFalse($rol->rolbypassrls);
        $this->assertSame(0, DB::table('pg_tables')->where('tableowner', self::ROL)->count());

        $sinForce = DB::select("SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND NOT relforcerowsecurity");
        $this->assertSame([], $sinForce, 'Hay tablas con RLS sin FORCE ROW LEVEL SECURITY.');

        $vistasSinInvoker = DB::select("SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'v' AND NOT coalesce(reloptions @> ARRAY['security_invoker=true'], false)");
        $this->assertSame([], $vistasSinInvoker, 'Hay vistas que se ejecutan con los permisos de su dueño y saltan RLS.');
    }

    public function test_sin_contexto_no_se_ve_ninguna_fila(): void
    {
        $this->comoRolApp();

        foreach (['empresa', 'local', 'usuario', 'producto', 'pedido', 'caja', 'v_saas_tenants_resumen'] as $tabla) {
            $this->assertSame(0, DB::table($tabla)->count(), "Sin contexto se ven filas de {$tabla}.");
        }
    }

    public function test_un_propietario_no_ve_ni_escribe_datos_de_otra_empresa_aunque_la_consulta_no_filtre(): void
    {
        $this->comoRolApp();
        $this->contexto(['app.current_user_role' => 'propietario', 'app.current_empresa_id' => self::EMPRESA]);

        $this->assertSame([self::EMPRESA], DB::table('empresa')->pluck('id')->all());
        $this->assertNotContains($this->ajena['local'], DB::table('local')->pluck('id')->all());
        $this->assertNotContains($this->ajena['producto'], DB::table('producto')->pluck('id')->all());
        $this->assertSame([self::EMPRESA], DB::table('v_saas_tenants_resumen')->pluck('empresa_id')->all());

        $this->assertSame(0, DB::table('producto')->where('id', $this->ajena['producto'])->update(['nombre' => 'Intruso']));
        $this->assertSame(0, DB::table('producto')->where('id', $this->ajena['producto'])->delete());

        try {
            // En un savepoint, para que el rechazo no aborte la transacción de la prueba.
            DB::transaction(fn () => DB::table('producto')->insert($this->filaProducto((string) Str::uuid())));
            $this->fail('La base debió rechazar un producto en la sede de otra empresa.');
        } catch (QueryException $error) {
            $this->assertSame('42501', (string) $error->getCode());
        }
    }

    public function test_el_acceso_publico_sin_sede_no_abre_las_tablas_de_sede(): void
    {
        $this->comoRolApp();
        $this->contexto(['app.public_access' => 'true']);

        foreach (['empresa', 'producto', 'pedido', 'caja', 'usuario'] as $tabla) {
            $this->assertSame(0, DB::table($tabla)->count(), "El acceso público sin sede ve {$tabla}.");
        }
        $this->assertGreaterThan(0, DB::table('local')->count());
    }

    public function test_el_login_y_el_panel_funcionan_y_no_alcanzan_la_otra_empresa(): void
    {
        $this->comoRolApp();

        $sesion = $this->iniciarSesion($this->correoPropietario);
        $this->assertSame(self::EMPRESA, $sesion['usuario']['empresa']['id']);

        $this->limpiarContexto();
        $this->postJson('/api/v1/auth/refresh', ['refresh_token' => $sesion['refresh_token']])->assertOk();

        $admin = $this->iniciarSesion($this->correoAdmin);
        $this->assertSame(self::LOCAL, $admin['usuario']['local']['id']);

        $this->limpiarContexto();
        $productos = $this->withToken($admin['token'])->getJson('/api/v1/admin/productos')->assertOk()->getContent();
        $this->assertStringNotContainsString($this->ajena['producto'], $productos);

        $this->limpiarContexto();
        $this->withToken($admin['token'])->getJson('/api/v1/admin/productos/'.$this->ajena['producto'])->assertNotFound();

        // Pedir la sede de otra empresa por cabecera no la concede.
        $propietario = $this->iniciarSesion($this->correoPropietario);
        $this->limpiarContexto();
        $ajenos = $this->withToken($propietario['token'])
            ->withHeader('X-Local-Id', $this->ajena['local'])
            ->getJson('/api/v1/admin/productos')
            ->getContent();
        $this->assertStringNotContainsString($this->ajena['producto'], $ajenos);
    }

    public function test_una_empresa_suspendida_sigue_bloqueada(): void
    {
        DB::table('empresa')->where('id', self::EMPRESA)->update(['estado' => 'suspendida']);
        $this->limpiarCaches();
        $this->comoRolApp();

        // El estado se consulta antes de fijar el contexto: si RLS lo ocultara, el bloqueo no saltaría.
        $token = $this->sesion(self::CAJERO, 'cajero');
        $this->limpiarContexto();
        $this->withToken($token)->getJson('/api/v1/caja/estado-sesion')
            ->assertForbidden()
            ->assertJsonPath('errores.0.codigo', 'EMPRESA_SUSPENDIDA');
    }

    public function test_la_carta_publica_muestra_solo_su_sede(): void
    {
        $slug = (string) DB::table('local')->where('id', self::LOCAL)->value('slug');
        $this->comoRolApp();

        $this->limpiarContexto();
        $carta = $this->getJson("/api/v1/public/locales/{$slug}/carta")->assertOk()->getContent();

        $this->assertStringContainsString('Ceviche', $carta);
        $this->assertStringNotContainsString('Plato Ajeno', $carta);
    }

    public function test_recuperar_la_contrasena_encuentra_la_cuenta(): void
    {
        Mail::fake();
        Redis::del('auth:recuperar:'.hash('sha256', $this->correoAdmin).':cooldown');
        $this->comoRolApp();

        $this->limpiarContexto();
        $this->postJson('/api/v1/auth/password/solicitar-otp', ['correo' => $this->correoAdmin])->assertOk();

        Mail::assertQueued(CodigoRecuperacionMail::class);
    }

    public function test_activar_una_invitacion(): void
    {
        $usuarioId = (string) Str::uuid();
        $token = 'inv_rls_'.Str::random(32);
        DB::table('usuario')->insert([
            'id' => $usuarioId,
            'empresa_id' => self::EMPRESA,
            'local_id' => self::LOCAL,
            'nombre' => 'Invitado RLS',
            'correo' => 'invitado.rls@aurea.local',
            'password_hash' => Hash::make(Str::random(30)),
            'rol' => 'admin_local',
            'estado' => 'pendiente_activacion',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        Redis::setex("invitacion:admin:{$token}", 600, json_encode(['usuario_id' => $usuarioId, 'empresa_id' => self::EMPRESA]));
        $this->comoRolApp();

        $this->limpiarContexto();
        $this->getJson("/api/v1/public/activar-cuenta/validar?token={$token}")
            ->assertOk()
            ->assertJsonPath('datos.usuario.nombre', 'Invitado RLS');

        $this->limpiarContexto();
        $this->postJson('/api/v1/public/activar-cuenta/completar', [
            'token' => $token,
            'password' => self::PASSWORD,
            'password_confirmation' => self::PASSWORD,
        ])->assertOk()->assertJsonPath('datos.usuario.estado', 'activo');
    }

    public function test_el_alta_de_empresas_valida_entre_todas_y_aprovisiona(): void
    {
        Storage::fake('s3');
        $rucExistente = (string) DB::table('empresa')->where('id', self::EMPRESA)->value('ruc');
        $slugAjeno = $this->ajena['slug'];
        $this->comoRolApp();

        $this->limpiarContexto();
        $this->postJson('/api/v1/public/registro/iniciar', [
            'plan_id' => 2,
            'tipo_contribuyente' => 'RUC_20',
            'ruc' => $rucExistente,
            'razon_social' => 'Duplicada SAC',
            'telefono' => '999111222',
            'nombre_propietario' => 'Dueño Duplicado',
            'correo' => 'duplicado.rls@aurea.local',
            'password' => 'Secreto123!',
        ])->assertStatus(409)->assertJsonPath('errores.0.codigo', 'RUC_YA_REGISTRADO');

        // El slug de otra empresa sigue contando como ocupado aunque RLS no deje ver su sede.
        $this->limpiarContexto();
        $this->contexto(['app.current_user_role' => 'propietario', 'app.current_empresa_id' => self::EMPRESA]);
        $this->assertTrue(LocalService::slugOcupado($slugAjeno));

        $this->limpiarContexto();
        $resultado = app(TenantProvisioningService::class)->provisionar([
            'ruc' => '20'.random_int(100000000, 999999999),
            'razon_social' => 'Nueva RLS S.A.C.',
            'tipo_identidad_fiscal' => 'RUC_20',
            'correo' => 'nueva.rls.'.Str::lower(Str::random(6)).'@test.pe',
            'nombre_propietario' => 'Dueña Nueva',
            'password' => self::PASSWORD,
            'telefono' => '+51 999 888 777',
            'plan_id' => 2,
            'ignorar_modulo_11' => true,
            'origen_alta' => 'manual_admin',
        ]);
        $this->assertNotEmpty($resultado['empresa']['id']);
    }

    public function test_cobro_job_del_pdf_y_comprobante_publico(): void
    {
        Queue::fake();
        Storage::fake('s3');
        $datos = $this->prepararCobro();
        $token = $this->sesion(self::CAJERO, 'cajero');
        $this->comoRolApp();

        $this->limpiarContexto();
        $cobro = $this->withToken($token)->postJson('/api/v1/caja/cobrar', $datos)->assertOk()->json('datos');

        $this->limpiarContexto();
        $evento = (string) DB::table('outbox_event')->where('agregado_id', $cobro['comprobante_id'])
            ->where('tipo_evento', 'comprobante.digital.solicitado')->value('id');
        (new GenerarComprobanteDigitalJob($evento))->handle(app(ComprobanteDigitalService::class));

        $this->flushHeaders();
        $this->limpiarContexto();
        $this->getJson('/api/v1/public/comprobantes/'.$cobro['token_digital'])
            ->assertOk()
            ->assertJsonPath('datos.documento_digital.estado', 'disponible')
            ->assertJsonPath('datos.emisor.razon_social', 'Restaurante ÁUREA S.A.C.');

        $this->limpiarContexto();
        $this->get('/api/v1/public/comprobantes/'.$cobro['token_digital'].'/pdf')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_los_comprobantes_de_otra_sede_no_se_ven_ni_se_modifican(): void
    {
        $propio = $this->filaComprobante(self::LOCAL, $this->crearCaja(self::LOCAL));
        $ajeno = $this->filaComprobante($this->ajena['local'], $this->crearCaja($this->ajena['local']));
        DB::table('comprobante')->insert([$propio, $ajeno]);
        $this->comoRolApp();

        foreach ([['app.current_local_id' => self::LOCAL], ['app.current_empresa_id' => self::EMPRESA]] as $valores) {
            $this->limpiarContexto();
            $this->contexto($valores);

            $visibles = DB::table('comprobante')->whereIn('id', [$propio['id'], $ajeno['id']])->pluck('id')->all();
            $this->assertSame([$propio['id']], $visibles);
            $this->assertSame(0, DB::table('comprobante')->where('id', $ajeno['id'])->update(['impreso' => true]));
        }
    }

    public function test_un_comprobante_no_puede_colgar_de_la_caja_de_otra_sede(): void
    {
        $cajaAjena = $this->crearCaja($this->ajena['local']);
        $this->comoRolApp();
        $this->contexto(['app.current_local_id' => self::LOCAL]);

        // Con la sede propia lo detiene la clave foránea; sin sede, el trigger no ve la caja ajena y RLS rechaza la fila.
        $this->assertInsercionRechazada($this->filaComprobante(self::LOCAL, $cajaAjena), '23503');
        $this->assertInsercionRechazada($this->filaComprobante(null, $cajaAjena), '42501');
    }

    public function test_los_comandos_de_plataforma_ven_todas_las_empresas(): void
    {
        $this->comoRolApp();

        $this->limpiarContexto();
        $this->assertSame(0, Artisan::call('carta:exportar', ['local_id' => self::LOCAL]));
        $this->assertStringContainsString('Ceviche', Artisan::output());

        $this->limpiarContexto();
        $this->assertSame(0, Artisan::call('suscripciones:procesar-cobros', ['--dry-run' => true]));

        $this->limpiarContexto();
        $this->assertSame(0, Artisan::call('archivos:purgar-catalogo-huerfano', ['--dry-run' => true]));
    }

    /** @param  array<string, mixed>  $fila */
    private function assertInsercionRechazada(array $fila, string $sqlState): void
    {
        try {
            // En un savepoint, para que el rechazo no aborte la transacción de la prueba.
            DB::transaction(fn () => DB::table('comprobante')->insert($fila));
            $this->fail('La base debió rechazar el comprobante.');
        } catch (QueryException $error) {
            $this->assertSame($sqlState, (string) $error->getCode());
        }
    }

    private function crearCaja(string $localId): string
    {
        $id = (string) Str::uuid();
        DB::table('caja')->insert([
            'id' => $id,
            'local_id' => $localId,
            'cajero_id' => self::CAJERO,
            'monto_apertura' => 100,
            'estado' => 'cerrada',
            'fecha_apertura' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $id;
    }

    /** @return array<string, mixed> */
    private function filaComprobante(?string $localId, string $cajaId): array
    {
        return [
            'id' => (string) Str::uuid(),
            'caja_id' => $cajaId,
            'local_id' => $localId,
            'tipo' => 'boleta',
            'serie' => 'R001',
            'correlativo' => random_int(1, 999999),
            'nombre_cliente' => 'CLIENTE DE PRUEBA',
            'medio_pago' => 'efectivo',
            'total' => 10,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }

    private function comoRolApp(): void
    {
        DB::statement('SET LOCAL ROLE '.self::ROL);
        $this->limpiarContexto();
    }

    /**
     * En producción cada petición empieza sin contexto. Dentro de la transacción de la prueba los
     * parámetros sobreviven de una petición a la siguiente y taparían un acceso que no fije el suyo.
     */
    private function limpiarContexto(): void
    {
        $this->contexto([
            'app.current_user_id' => '',
            'app.current_user_role' => '',
            'app.current_empresa_id' => '',
            'app.current_local_id' => '',
            'app.public_access' => 'false',
            'app.public_token_qr' => '',
        ]);
    }

    /** @param  array<string, string>  $valores */
    private function contexto(array $valores): void
    {
        foreach ($valores as $clave => $valor) {
            DB::select('SELECT set_config(?, ?, true)', [$clave, $valor]);
        }
    }

    private function limpiarCaches(): void
    {
        Cache::forget('empresa:estado:'.self::EMPRESA);
        Cache::forget('carta_publica:'.self::LOCAL);

        foreach ([$this->correoPropietario, $this->correoAdmin] as $correo) {
            Redis::del('auth:intentos:127.0.0.1:'.md5($correo));
        }
    }

    /** @return array<string, mixed> */
    private function iniciarSesion(string $correo): array
    {
        $this->flushHeaders();
        $this->limpiarContexto();

        return $this->postJson('/api/v1/auth/login', ['correo' => $correo, 'password' => self::PASSWORD])
            ->assertOk()
            ->json('datos');
    }

    private function sesion(string $usuarioId, string $rol): string
    {
        $token = "test_token_rls_{$rol}_".Str::random(24);
        Redis::setex('auth:session:'.hash('sha256', $token), 600, json_encode([
            'id' => $usuarioId,
            'nombre' => "Usuario {$rol}",
            'correo' => "{$rol}@aurea.local",
            'rol' => $rol,
            'empresa_id' => self::EMPRESA,
            'local_id' => self::LOCAL,
            'estado' => 'activo',
        ]));

        return $token;
    }

    private function crearEmpresaAjena(): void
    {
        $this->ajena = [
            'empresa' => (string) Str::uuid(),
            'local' => (string) Str::uuid(),
            'categoria' => (string) Str::uuid(),
            'producto' => (string) Str::uuid(),
            'slug' => 'ajena-rls-'.Str::lower(Str::random(8)),
        ];
        $ahora = now();

        DB::table('empresa')->insert([
            'id' => $this->ajena['empresa'],
            'ruc' => '20'.random_int(100000000, 999999999),
            'razon_social' => 'Empresa Ajena S.A.C.',
            'tipo_identidad_fiscal' => 'RUC_20',
            'correo_contacto' => 'ajena@empresa.pe',
            'telefono' => '+51 999999999',
            'plan_id' => 1,
            'estado' => 'activa',
            'created_at' => $ahora,
            'updated_at' => $ahora,
        ]);
        DB::table('local')->insert([
            'id' => $this->ajena['local'],
            'empresa_id' => $this->ajena['empresa'],
            'nombre' => 'Sede Ajena',
            'slug' => $this->ajena['slug'],
            'direccion' => 'Calle Ajena 1',
            'telefono' => '+51 999999999',
            'ubigeo_cod' => DB::table('local')->where('id', self::LOCAL)->value('ubigeo_cod'),
            'created_at' => $ahora,
            'updated_at' => $ahora,
        ]);
        DB::table('categoria_producto')->insert([
            'id' => $this->ajena['categoria'],
            'local_id' => $this->ajena['local'],
            'nombre' => 'Categoría Ajena',
            'created_at' => $ahora,
            'updated_at' => $ahora,
        ]);
        DB::table('producto')->insert($this->filaProducto($this->ajena['producto']));
    }

    /** @return array<string, mixed> */
    private function filaProducto(string $id): array
    {
        return [
            'id' => $id,
            'local_id' => $this->ajena['local'],
            'categoria_id' => $this->ajena['categoria'],
            'nombre' => 'Plato Ajeno '.Str::random(6),
            'precio' => 10,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }

    /** @return array<string, mixed> Cuerpo de la petición de cobro de un pedido recién creado. */
    private function prepararCobro(): array
    {
        if (! DB::table('caja')->where('local_id', self::LOCAL)->where('estado', 'abierta')->exists()) {
            DB::table('caja')->insert([
                'id' => (string) Str::uuid(),
                'local_id' => self::LOCAL,
                'cajero_id' => self::CAJERO,
                'monto_apertura' => 250,
                'estado' => 'abierta',
                'fecha_apertura' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $pedidoId = (string) Str::uuid();
        DB::table('pedido')->insert([
            'id' => $pedidoId,
            'local_id' => self::LOCAL,
            'mesa_id' => DB::table('mesa')->where('local_id', self::LOCAL)->where('estado', 'activa')->value('id'),
            'mozo_id' => self::CAJERO,
            'numero_comanda' => 996,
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
            'producto_id' => DB::table('producto')->where('local_id', self::LOCAL)->value('id'),
            'cantidad' => 1,
            'precio_unitario' => 20,
            'estado' => 'entregado',
            'estado_pago' => 'pendiente',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return [
            'pedido_id' => $pedidoId,
            'tipo_comprobante' => 'boleta',
            'medio_pago' => 'efectivo',
            'monto_recibido' => 20,
            'nombre_cliente' => 'CLIENTE DE PRUEBA',
            'documento_cliente' => '12345678',
        ];
    }
}
