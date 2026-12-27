<?php

namespace Tests\Feature;

use App\Support\ContextoBd;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

class ContextoBdTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (! ContextoBd::usaRls()) {
            $this->markTestSkipped('RLS solo existe en PostgreSQL.');
        }
    }

    private function valor(string $clave): string
    {
        return (string) DB::scalar("SELECT coalesce(current_setting(?, true), '')", [$clave]);
    }

    private function fijar(string $clave, string $valor): void
    {
        DB::select('SELECT set_config(?, ?, true)', [$clave, $valor]);
    }

    public function test_como_sistema_fija_el_rol_de_plataforma_y_restituye_el_contexto_anterior(): void
    {
        $this->fijar('app.current_user_role', 'mozo');
        $this->fijar('app.public_access', 'true');

        $dentro = ContextoBd::comoSistema(fn (): array => [
            $this->valor('app.current_user_role'),
            $this->valor('app.public_access'),
        ]);

        $this->assertSame(['admin_saas', 'false'], $dentro);
        $this->assertSame('mozo', $this->valor('app.current_user_role'));
        $this->assertSame('true', $this->valor('app.public_access'));
    }

    public function test_si_la_funcion_falla_el_rollback_revierte_el_contexto_y_se_conserva_el_error(): void
    {
        $this->fijar('app.current_user_role', 'mozo');

        try {
            ContextoBd::comoSistema(function (): void {
                // Deja la transacción abortada: un restablecimiento en finally taparía este error.
                DB::select('SELECT 1 / 0');
            });
            $this->fail('Debió propagarse el error de la consulta.');
        } catch (RuntimeException $error) {
            $this->assertStringContainsString('division by zero', $error->getMessage());
        }

        $this->assertSame('mozo', $this->valor('app.current_user_role'));
    }

    public function test_el_contexto_publico_anula_la_identidad_previa_y_acota_la_sede_y_el_token(): void
    {
        $this->fijar('app.current_user_role', 'admin_saas');
        $this->fijar('app.current_empresa_id', '00000000-0000-4000-8000-000000000001');

        $dentro = ContextoBd::publico('00000000-0000-4000-8000-000000000010', 'token-qr', fn (): array => [
            $this->valor('app.current_user_role'),
            $this->valor('app.current_empresa_id'),
            $this->valor('app.current_local_id'),
            $this->valor('app.public_access'),
            $this->valor('app.public_token_qr'),
        ]);

        $this->assertSame(['', '', '00000000-0000-4000-8000-000000000010', 'true', 'token-qr'], $dentro);
        $this->assertSame('admin_saas', $this->valor('app.current_user_role'));
    }
}
