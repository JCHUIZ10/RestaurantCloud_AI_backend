<?php

namespace App\Domains\Pronostico\Services;

use Illuminate\Database\Connection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Tablas de ms-pronóstico cuando su base solo admite conexiones locales (hosting) y el servicio está en la nube.
 *
 * Hace lo mismo que los adaptadores `bd/` del servicio: agrega y lee, y de lo ya guardado solo cambia qué modelo
 * está vigente. Los textos JSON se devuelven tal como se guardaron; las fechas con hora, en UTC.
 */
class ResultadosPronosticoService
{
    private const COLUMNAS_EJECUCION = [
        'id', 'solicitud_id', 'empresa_id', 'local_id', 'solicitada_por', 'modelo_version_id', 'version_rc_pronostico',
        'jornada_actual', 'fecha_inicio', 'horizonte_dias', 'datos_desde', 'datos_hasta', 'huella_datos', 'calendario',
        'datos_actualizados_hasta', 'estado', 'error', 'duracion_ms', 'dias_con_ventas',
    ];

    private const COLUMNAS_MODELO = [
        'id', 'empresa_id', 'local_id', 'algoritmo', 'version_variables', 'datos_desde', 'datos_hasta', 'metricas',
        'ficha', 'artefacto_uri', 'artefacto_sha256', 'publicado_en',
    ];

    public function comprobar(): void
    {
        $this->bd()->select('SELECT 1');
    }

    /**
     * Guarda la ejecución y sus predicciones en una transacción.
     *
     * @param  array<string, mixed>  $datos
     * @return bool `false` si ya hay una completada con el mismo `solicitud_id`
     */
    public function guardarEjecucion(array $datos): bool
    {
        $ejecucion = Arr::only($datos, self::COLUMNAS_EJECUCION);
        $ejecucion['datos_actualizados_hasta'] = $this->aUtc($datos['datos_actualizados_hasta'] ?? null);

        $predicciones = array_map(fn (array $p): array => [
            'ejecucion_id' => $datos['id'],
            'producto_id' => $p['producto_id'],
            'fecha' => $p['fecha'],
            'producto_nombre' => $p['nombre'],
            'unidades_p50' => $p['p50'],
            'unidades_p90' => $p['p90'],
            'metodo' => $p['metodo'],
            'motivo' => $p['motivo'],
        ], $datos['predicciones']);

        try {
            $this->bd()->transaction(function (Connection $bd) use ($ejecucion, $predicciones): void {
                $bd->table('ejecucion')->insert($ejecucion);
                foreach (array_chunk($predicciones, 500) as $grupo) {
                    $bd->table('prediccion')->insert($grupo);
                }
            });
        } catch (UniqueConstraintViolationException $error) {
            if (str_contains($error->getMessage(), 'uq_ejecucion_solicitud')) {
                return false;
            }
            throw $error;
        }

        return true;
    }

    /** @return array<string, mixed>|null */
    public function buscarCompletada(string $solicitudId): ?array
    {
        return $this->leer(['e.solicitud_id' => $solicitudId, 'e.estado' => 'completada']);
    }

    /** @return array<string, mixed>|null */
    public function obtenerEjecucion(string $id, string $empresaId, string $localId): ?array
    {
        return $this->leer(['e.id' => $id, 'e.empresa_id' => $empresaId, 'e.local_id' => $localId]);
    }

    /** @param  array<string, mixed>  $datos */
    public function marcarVigente(array $datos): void
    {
        $modelo = Arr::only($datos, self::COLUMNAS_MODELO);
        $modelo['publicado_en'] = $this->aUtc($datos['publicado_en']);
        $modelo += ['estado' => 'vigente', 'retirado_en' => null];

        $this->bd()->transaction(function (Connection $bd) use ($modelo): void {
            // Primero se retira al anterior: el índice único admite un solo vigente por local.
            $bd->table('modelo_version')
                ->where('local_id', $modelo['local_id'])
                ->where('estado', 'vigente')
                ->where('id', '<>', $modelo['id'])
                ->update(['estado' => 'retirado', 'retirado_en' => $this->aUtc('now')]);

            // Si la versión ya estaba registrada, vuelve a vigente sin tocar nada más.
            $bd->table('modelo_version')->upsert([$modelo], ['id'], ['estado', 'retirado_en']);
        });
    }

    /** @return array<string, mixed>|null */
    public function modeloVigente(string $localId): ?array
    {
        $modelo = $this->bd()->table('modelo_version')
            ->where('local_id', $localId)
            ->where('estado', 'vigente')
            ->first(self::COLUMNAS_MODELO);

        return $modelo === null ? null : [...(array) $modelo, 'publicado_en' => $this->aIso($modelo->publicado_en)];
    }

    /**
     * @param  array<string, string>  $filtro
     * @return array<string, mixed>|null
     */
    private function leer(array $filtro): ?array
    {
        $fila = $this->bd()->table('ejecucion as e')
            ->leftJoin('modelo_version as m', 'm.id', '=', 'e.modelo_version_id')
            ->where($filtro)
            ->first(['e.*', 'm.algoritmo as m_algoritmo', 'm.datos_hasta as m_datos_hasta', 'm.publicado_en as m_publicado_en']);

        if ($fila === null) {
            return null;
        }

        return [
            ...Arr::only((array) $fila, self::COLUMNAS_EJECUCION),
            'datos_actualizados_hasta' => $this->aIso($fila->datos_actualizados_hasta),
            'creada_en' => $this->aIso($fila->creada_en),
            'modelo' => $fila->modelo_version_id === null ? null : [
                'id' => $fila->modelo_version_id,
                'algoritmo' => $fila->m_algoritmo,
                'datos_hasta' => $fila->m_datos_hasta,
                'publicado_en' => $this->aIso($fila->m_publicado_en),
            ],
            'predicciones' => $this->bd()->table('prediccion')
                ->where('ejecucion_id', $fila->id)
                ->orderBy('producto_nombre')->orderBy('producto_id')->orderBy('fecha')
                ->get([
                    'producto_id', 'producto_nombre as nombre', 'fecha', 'unidades_p50 as p50', 'unidades_p90 as p90',
                    'metodo', 'motivo',
                ])
                ->all(),
        ];
    }

    private function bd(): Connection
    {
        return DB::connection('pronostico');
    }

    private function aUtc(?string $fecha): ?string
    {
        return $fecha === null ? null : Carbon::parse($fecha)->utc()->format('Y-m-d H:i:s.u');
    }

    private function aIso(?string $fecha): ?string
    {
        return $fecha === null ? null : Carbon::parse($fecha, 'UTC')->format('Y-m-d\TH:i:s.uP');
    }
}
