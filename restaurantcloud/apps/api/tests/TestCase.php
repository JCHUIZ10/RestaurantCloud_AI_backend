<?php

namespace Tests;

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

abstract class TestCase extends BaseTestCase
{
    // Cada test corre dentro de una transacción que se revierte al terminar,
    // para que la BD de tests conserve la semilla entre ejecuciones.
    use DatabaseTransactions;

    private const ROL_APLICACION = 'rc_app';

    private const CONTEXTO_VACIO = [
        'app.current_user_id' => '',
        'app.current_user_role' => '',
        'app.current_empresa_id' => '',
        'app.current_local_id' => '',
        'app.public_access' => 'false',
        'app.public_token_qr' => '',
    ];

    /**
     * Con RLS_HTTP=1 cada petición se ejecuta como en producción: con el rol de la aplicación, sujeto a
     * RLS, y sin contexto heredado. Así una ruta que no fije el suyo falla. Los datos de la prueba se
     * siguen preparando y comprobando como saas_admin.
     *
     * No cubre los jobs, comandos ni servicios que una prueba llame directamente.
     */
    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null): TestResponse
    {
        $peticion = fn (): TestResponse => parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);

        // Una prueba que ya bajó a rc_app (RlsAislamientoTest) gestiona su propio contexto.
        if (getenv('RLS_HTTP') !== '1' || DB::scalar('SELECT current_user') === self::ROL_APLICACION) {
            return $peticion();
        }

        $this->fijarContexto(self::CONTEXTO_VACIO);
        DB::statement('SET LOCAL ROLE '.self::ROL_APLICACION);

        try {
            return $peticion();
        } finally {
            try {
                // Solo se restaura el rol: el contexto queda como lo dejó la petición, igual que sin RLS_HTTP.
                DB::statement('SET LOCAL ROLE NONE');
            } catch (QueryException) {
                // La petición dejó la transacción abortada: no se tapa el error original.
            }
        }
    }

    /** @param  array<string, string>  $valores */
    private function fijarContexto(array $valores): void
    {
        foreach ($valores as $clave => $valor) {
            DB::select('SELECT set_config(?, ?, true)', [$clave, $valor]);
        }
    }
}
