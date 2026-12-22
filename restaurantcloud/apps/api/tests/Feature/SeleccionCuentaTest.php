<?php

namespace Tests\Feature;

use App\Support\Identificador;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * Elección de cuenta cuando un correo está en varias empresas (CU-AUTH-01, paso 2): solo la abre quien ya
 * demostró la contraseña en el login, y solo entre las cuentas que esa contraseña abrió.
 */
class SeleccionCuentaTest extends TestCase
{
    private const PASSWORD = 'Seleccion2026!';

    private const EMPRESA = '00000000-0000-4000-8000-000000000001';

    private const LOCAL = '00000000-0000-4000-8000-000000000010';

    private string $correo;

    private string $cuentaA;

    private string $cuentaB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->correo = 'seleccion.'.Str::lower(Str::random(8)).'@test.pe';
        $this->cuentaA = $this->crearUsuario($this->correo, self::EMPRESA, self::LOCAL);
        $this->cuentaB = $this->crearUsuario($this->correo, $this->crearEmpresa(), null);
    }

    public function test_con_el_token_del_login_se_abre_la_cuenta_elegida(): void
    {
        $login = $this->login()->assertOk()->assertJsonPath('datos.requiere_seleccion', true);
        $this->assertEqualsCanonicalizing(
            [$this->cuentaA, $this->cuentaB],
            array_column($login->json('datos.cuentas'), 'usuario_id'),
        );

        $sesion = $this->elegir($this->cuentaB, $login->json('datos.temp_token'))
            ->assertOk()
            ->assertJsonPath('datos.usuario.id', $this->cuentaB);

        $this->withToken($sesion->json('datos.token'))->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('datos.id', $this->cuentaB);
    }

    public function test_sin_token_o_con_uno_inventado_no_se_abre_ninguna_sesion(): void
    {
        foreach ([null, 'rc_temp_'.Str::random(48), 'otro-token'] as $token) {
            $this->elegir($this->cuentaA, $token)
                ->assertStatus(401)
                ->assertJsonPath('errores.0.codigo', 'SELECCION_EXPIRADA')
                ->assertJsonMissingPath('datos.token');
        }
    }

    public function test_el_token_no_sirve_para_la_cuenta_de_otra_persona(): void
    {
        $ajena = $this->crearUsuario('ajena.'.Str::lower(Str::random(8)).'@test.pe', self::EMPRESA, self::LOCAL);

        $this->elegir($ajena, $this->login()->json('datos.temp_token'))
            ->assertStatus(403)
            ->assertJsonPath('errores.0.codigo', 'CUENTA_NO_AUTORIZADA')
            ->assertJsonMissingPath('datos.token');
    }

    public function test_el_token_no_incluye_la_cuenta_del_mismo_correo_con_otra_contrasena(): void
    {
        $otraClave = $this->crearUsuario($this->correo, $this->crearEmpresa(), null, 'Distinta2026!');

        $this->elegir($otraClave, $this->login()->json('datos.temp_token'))->assertStatus(403);
    }

    public function test_el_token_sirve_una_sola_vez(): void
    {
        $token = $this->login()->json('datos.temp_token');

        $this->elegir($this->cuentaA, $token)->assertOk();
        $this->elegir($this->cuentaB, $token)->assertStatus(401);
    }

    public function test_si_la_cuenta_elegida_esta_bloqueada_se_puede_elegir_otra(): void
    {
        $token = $this->login()->json('datos.temp_token');
        DB::table('usuario')->where('id', $this->cuentaB)->update(['estado' => 'inactivo']);

        $this->elegir($this->cuentaB, $token)->assertStatus(403)->assertJsonPath('errores.0.codigo', 'USUARIO_INACTIVO');
        $this->elegir($this->cuentaA, $token)->assertOk();
    }

    public function test_el_token_temporal_no_abre_rutas_con_sesion(): void
    {
        $this->withToken($this->login()->json('datos.temp_token'))->getJson('/api/v1/auth/me')->assertStatus(401);
    }

    private function login(): TestResponse
    {
        Redis::del('auth:intentos:127.0.0.1:'.md5($this->correo));

        return $this->postJson('/api/v1/auth/login', ['correo' => $this->correo, 'password' => self::PASSWORD]);
    }

    private function elegir(string $usuarioId, ?string $token): TestResponse
    {
        return $this->postJson(
            '/api/v1/auth/seleccionar-cuenta',
            ['usuario_id' => $usuarioId],
            $token === null ? [] : ['Authorization' => "Bearer {$token}"],
        );
    }

    private function crearEmpresa(): string
    {
        $id = Identificador::ordenado();
        $datos = (array) DB::table('empresa')->where('id', self::EMPRESA)->first();
        $ruc = '20'.random_int(100000000, 999999999);
        DB::table('empresa')->insert([
            ...array_intersect_key($datos, array_flip(['plan_id', 'estado', 'tipo_identidad_fiscal', 'correo_contacto', 'telefono'])),
            'id' => $id,
            'razon_social' => "Empresa {$ruc}",
            'ruc' => $ruc,
        ]);

        return $id;
    }

    private function crearUsuario(string $correo, string $empresaId, ?string $localId, string $password = self::PASSWORD): string
    {
        $id = Identificador::ordenado();
        DB::table('usuario')->insert([
            'id' => $id,
            'empresa_id' => $empresaId,
            'local_id' => $localId,
            'nombre' => 'Usuario selección',
            'correo' => $correo,
            'password_hash' => password_hash($password, PASSWORD_BCRYPT, ['cost' => 4]),
            'rol' => $localId ? 'admin_local' : 'propietario',
            'estado' => 'activo',
        ]);

        return $id;
    }
}
