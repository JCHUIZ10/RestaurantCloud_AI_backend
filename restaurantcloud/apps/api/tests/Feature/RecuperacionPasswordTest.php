<?php

namespace Tests\Feature;

use App\Domains\Auth\Services\SesionService;
use App\Mail\CodigoRecuperacionMail;
use App\Mail\PasswordActualizadaMail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * CU-AUTH-02: recuperar la contraseña con un código enviado al correo.
 */
class RecuperacionPasswordTest extends TestCase
{
    private string $empresaId = '00000000-0000-4000-8000-000000000001';

    private string $correo = 'recuperar.test@aurea.local';

    private string $desconocido = 'nadie.test@aurea.local';

    /** @var array<int, string> */
    private array $usuariosCreados = [];

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->limpiar();
    }

    protected function tearDown(): void
    {
        $this->limpiar();
        foreach ($this->usuariosCreados as $id) {
            Redis::del("auth:revocado:{$id}");
        }
        parent::tearDown();
    }

    public function test_responde_igual_exista_o_no_el_correo_y_solo_envia_a_cuentas_reales(): void
    {
        $this->crearUsuario();

        $real = $this->solicitar($this->correo)->assertOk()->json('datos');
        $falso = $this->solicitar($this->desconocido)->assertOk()->json('datos');

        unset($real['correo_enmascarado'], $falso['correo_enmascarado']);
        $this->assertSame($real, $falso);
        Mail::assertQueuedCount(1);
        Mail::assertQueued(CodigoRecuperacionMail::class, fn ($mail) => $mail->hasTo($this->correo));

        $this->verificar($this->desconocido, '000000')
            ->assertStatus(400)
            ->assertJsonPath('errores.0.codigo', 'OTP_INVALIDO')
            ->assertJsonPath('errores.0.detalles.intentos_restantes', 2);
    }

    public function test_el_reenvio_respeta_la_espera_y_el_limite_de_solicitudes(): void
    {
        $this->solicitar($this->correo)->assertOk();
        $this->solicitar($this->correo)
            ->assertStatus(429)
            ->assertJsonPath('errores.0.codigo', 'COOLDOWN_ACTIVO');

        foreach ([2, 3] as $solicitud) {
            $this->terminarEspera();
            $this->solicitar($this->correo)->assertOk();
        }

        $this->terminarEspera();
        $this->solicitar($this->correo)
            ->assertStatus(429)
            ->assertJsonPath('errores.0.codigo', 'DEMASIADAS_SOLICITUDES');
    }

    public function test_el_tercer_fallo_anula_el_codigo(): void
    {
        $this->crearUsuario();
        $codigo = $this->pedirCodigo();
        $erroneo = $codigo === '000000' ? '111111' : '000000';

        $this->verificar($this->correo, $erroneo)->assertJsonPath('errores.0.detalles.intentos_restantes', 2);
        $this->verificar($this->correo, $erroneo)->assertJsonPath('errores.0.detalles.intentos_restantes', 1);
        $this->verificar($this->correo, $erroneo)->assertJsonPath('errores.0.codigo', 'OTP_BLOQUEADO_INTENTOS');
        $this->verificar($this->correo, $codigo)->assertJsonPath('errores.0.codigo', 'OTP_EXPIRADO');
    }

    public function test_cambia_la_clave_de_las_cuentas_del_correo_y_cierra_sus_sesiones(): void
    {
        $cuenta = $this->crearUsuario();
        $otraEmpresa = $this->crearUsuario(empresaId: $this->crearEmpresa());
        $invitada = $this->crearUsuario('pendiente_activacion', $this->crearEmpresa());
        $hashInvitada = DB::table('usuario')->where('id', $invitada)->value('password_hash');

        $sesion = app(SesionService::class)->emitir(DB::table('usuario')->where('id', $cuenta)->first());

        $resetToken = $this->verificar($this->correo, $this->pedirCodigo())->assertOk()->json('datos.reset_token');
        $this->restablecer($resetToken)->assertOk();

        foreach ([$cuenta, $otraEmpresa] as $id) {
            $this->assertTrue(Hash::check('ClaveNueva2026', DB::table('usuario')->where('id', $id)->value('password_hash')));
        }
        $this->assertSame($hashInvitada, DB::table('usuario')->where('id', $invitada)->value('password_hash'));
        Mail::assertQueued(PasswordActualizadaMail::class, fn ($mail) => $mail->hasTo($this->correo));

        $this->withToken($sesion['token'])->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->postJson('/api/v1/auth/refresh', ['refresh_token' => $sesion['refresh_token']])->assertUnauthorized();
        $this->postJson('/api/v1/auth/login', ['correo' => $this->correo, 'password' => 'ClaveNueva2026'])->assertOk();

        $this->restablecer($resetToken)
            ->assertStatus(400)
            ->assertJsonPath('errores.0.codigo', 'RESET_TOKEN_INVALIDO');
    }

    public function test_exige_una_clave_de_ocho_caracteres_confirmada(): void
    {
        $this->restablecer(Str::random(64), 'corta')->assertStatus(422);
        $this->postJson('/api/v1/auth/password/restablecer', [
            'reset_token' => Str::random(64),
            'password' => 'ClaveNueva2026',
            'password_confirmation' => 'OtraClave2026',
        ])->assertStatus(422);
    }

    private function solicitar(string $correo): TestResponse
    {
        return $this->postJson('/api/v1/auth/password/solicitar-otp', ['correo' => $correo]);
    }

    private function verificar(string $correo, string $otp): TestResponse
    {
        return $this->postJson('/api/v1/auth/password/verificar-otp', ['correo' => $correo, 'otp' => $otp]);
    }

    private function restablecer(string $resetToken, string $password = 'ClaveNueva2026'): TestResponse
    {
        return $this->postJson('/api/v1/auth/password/restablecer', [
            'reset_token' => $resetToken,
            'password' => $password,
            'password_confirmation' => $password,
        ]);
    }

    private function pedirCodigo(): string
    {
        $this->solicitar($this->correo)->assertOk();

        return Mail::queued(CodigoRecuperacionMail::class)->last()->codigo;
    }

    private function terminarEspera(): void
    {
        Redis::del('auth:recuperar:'.hash('sha256', $this->correo).':cooldown');
    }

    private function limpiar(): void
    {
        foreach ([$this->correo, $this->desconocido] as $correo) {
            $clave = 'auth:recuperar:'.hash('sha256', $correo);
            Redis::del("{$clave}:otp", "{$clave}:intentos", "{$clave}:cooldown");
            Redis::del('auth:intentos:127.0.0.1:'.md5($correo));
        }
    }

    private function crearEmpresa(): string
    {
        $empresa = (array) DB::table('empresa')->where('id', $this->empresaId)->first();
        $empresa['id'] = (string) Str::uuid();
        $empresa['ruc'] = '20'.random_int(100000000, 999999999);
        DB::table('empresa')->insert($empresa);

        return $empresa['id'];
    }

    private function crearUsuario(string $estado = 'activo', ?string $empresaId = null): string
    {
        $id = (string) Str::uuid();
        DB::table('usuario')->insert([
            'id' => $id,
            'empresa_id' => $empresaId ?? $this->empresaId,
            'local_id' => null,
            'nombre' => 'Rosa Prueba',
            'correo' => $this->correo,
            'password_hash' => Hash::make('ClaveAnterior2026'),
            'telefono' => '999888777',
            'rol' => 'propietario',
            'estado' => $estado,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $this->usuariosCreados[] = $id;
    }
}
