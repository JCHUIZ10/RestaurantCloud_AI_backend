<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * Contexto de seguridad de PostgreSQL (RLS) para el código que no pasa por el middleware TenantContext:
 * rutas públicas, jobs de la cola y comandos de consola.
 *
 * Las políticas de 04_rls_security.sql leen los parámetros app.* y fallan cerradas: sin contexto, una
 * consulta no ve filas y un INSERT se rechaza. Cada método fija los parámetros dentro de una transacción
 * (o de un savepoint, si ya hay una abierta) con `is_local = true`:
 *
 * - Nunca sobreviven a la transacción, así que no pasan a la siguiente petición que reutilice la conexión
 *   en Octane. Por eso no se usa `is_local = false` en ningún sitio.
 * - Al terminar bien se restituyen los valores anteriores, para no alterar el contexto de quien llamó
 *   (por ejemplo, una petición autenticada que lee algo del sistema).
 * - Si la función falla, el ROLLBACK (TO SAVEPOINT) revierte también los parámetros: PostgreSQL los trata
 *   como parte de la transacción. No se restituyen en un finally porque, con la transacción abortada,
 *   cualquier consulta fallaría y taparía el error original.
 *
 * Cada uso debe envolver solo las consultas que lo necesitan, no un método entero.
 */
final class ContextoBd
{
    /** El contexto app.* solo existe en PostgreSQL; MySQL no tiene RLS. */
    public static function usaRls(): bool
    {
        return DB::connection()->getDriverName() === 'pgsql';
    }

    /**
     * Ejecuta la función como la plataforma: el rol admin_saas que reconoce fn_es_admin_saas() ve todas
     * las empresas. Para procesos sin usuario (comandos, jobs) y para las búsquedas previas a la sesión
     * (login por correo, registro, activación), que por naturaleza no tienen empresa todavía.
     *
     * @template T
     *
     * @param  Closure(): T  $funcion
     * @return T
     */
    public static function comoSistema(Closure $funcion): mixed
    {
        return self::con([
            'app.current_user_role' => 'admin_saas',
            'app.public_access' => 'false',
            'app.public_token_qr' => '',
        ], $funcion);
    }

    /**
     * Fija el rol de plataforma para toda la conexión, no solo para una transacción. Exclusivo de los
     * comandos de consola que recorren todas las empresas en su propio proceso (el scheduler lanza cada
     * comando aparte) y que hacen un commit por elemento, por lo que no pueden ir dentro de una única
     * transacción. Fuera de la consola lanzaría una excepción: en un worker de Octane la conexión se
     * reutiliza y el rol pasaría a las peticiones siguientes.
     */
    public static function sistemaParaElProceso(): void
    {
        if (! app()->runningInConsole()) {
            throw new LogicException('El contexto de sistema por conexión solo se permite en comandos de consola.');
        }

        if (self::usaRls()) {
            DB::select("SELECT set_config('app.current_user_role', 'admin_saas', false)");
        }
    }

    /**
     * Ejecuta la función con acceso público acotado a una sede (carta QR) y, si se indica, a un
     * comprobante concreto por su token. Anula cualquier identidad previa para que un rol residual no
     * amplíe lo que ve una ruta pública. Sin sede solo es visible la tabla `local` (sedes activas), lo
     * que basta para resolver una sede por su slug.
     *
     * @template T
     *
     * @param  Closure(): T  $funcion
     * @return T
     */
    public static function publico(?string $localId, ?string $tokenQr, Closure $funcion): mixed
    {
        return self::con([
            'app.current_user_id' => '',
            'app.current_user_role' => '',
            'app.current_empresa_id' => '',
            'app.current_local_id' => $localId ?? '',
            'app.public_access' => 'true',
            'app.public_token_qr' => $tokenQr ?? '',
        ], $funcion);
    }

    /**
     * @template T
     *
     * @param  array<string, string>  $valores
     * @param  Closure(): T  $funcion
     * @return T
     */
    private static function con(array $valores, Closure $funcion): mixed
    {
        if (! self::usaRls()) {
            return DB::transaction(fn (): mixed => $funcion());
        }

        return DB::transaction(function () use ($valores, $funcion): mixed {
            $anteriores = self::leer(array_keys($valores));
            self::fijar($valores);

            $resultado = $funcion();

            self::fijar($anteriores);

            return $resultado;
        });
    }

    /**
     * @param  list<string>  $claves
     * @return array<string, string>
     */
    private static function leer(array $claves): array
    {
        $columnas = implode(', ', array_map(
            fn (int $i): string => "coalesce(current_setting(?, true), '') AS v{$i}",
            array_keys($claves),
        ));
        $fila = (array) DB::selectOne("SELECT {$columnas}", $claves);

        return array_combine($claves, array_values($fila));
    }

    /**
     * @param  array<string, string>  $valores
     */
    private static function fijar(array $valores): void
    {
        $llamadas = implode(', ', array_fill(0, count($valores), 'set_config(?, ?, true)'));
        $enlaces = [];
        foreach ($valores as $clave => $valor) {
            $enlaces[] = $clave;
            $enlaces[] = $valor;
        }

        DB::select("SELECT {$llamadas}", $enlaces);
    }
}
