<?php

namespace App\Support;

use Illuminate\Database\MySqlConnection;

/**
 * MySQL guarda los BOOLEAN como TINYINT y los devuelve como 0/1. La API siempre entregó true/false
 * (como PostgreSQL), así que se convierten por el nombre de columna.
 */
class ConexionMysql extends MySqlConnection
{
    private const BOOLEANAS = [
        'acepta_reservas', 'activa', 'activo', 'alerta_sonora_comanda_roja', 'alerta_sonora_nueva_comanda',
        'atiende', 'cerrado', 'desglosa_igv', 'es_autogenerado', 'es_merma', 'es_prueba', 'impreso',
        'incluye_asistente_ia', 'incluye_prediccion_ia', 'incluye_reportes_avanzados', 'incluye_reservas',
        'notificado_cliente', 'permite_union', 'recursos_conciliados', 'requiere_preparacion', 'revisado',
        'stock_descontado', 'visible_publico',
    ];

    public function select($query, $bindings = [], $useReadPdo = true, array $fetchUsing = [])
    {
        $filas = parent::select($query, $bindings, $useReadPdo, $fetchUsing);

        foreach ($filas as $fila) {
            if (! is_object($fila)) {
                break;
            }
            foreach (self::BOOLEANAS as $columna) {
                if (isset($fila->{$columna}) && is_int($fila->{$columna})) {
                    $fila->{$columna} = $fila->{$columna} === 1;
                }
            }
        }

        return $filas;
    }
}
