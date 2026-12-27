<?php

namespace App\Http\Controllers\Api;

use App\Domains\Pronostico\Services\ResultadosPronosticoService;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use App\Support\FirmaInterna;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

/**
 * API privada con la que ms-pronóstico (en la nube) guarda y lee sus resultados en la base del hosting.
 *
 * Solo admite las operaciones de `REGLAS`, firmadas con un secreto propio. La operación viaja en el cuerpo para
 * que la firma también la cubra. Sin secreto configurado la ruta no existe.
 */
class ResultadosPronosticoController extends Controller
{
    private const TOLERANCIA_SEGUNDOS = 300;

    private const REGLAS = [
        'salud' => [],
        'buscar_completada' => ['solicitud_id' => 'required|uuid'],
        'obtener_ejecucion' => ['id' => 'required|uuid', 'empresa_id' => 'required|uuid', 'local_id' => 'required|uuid'],
        'modelo_vigente' => ['local_id' => 'required|uuid'],
        'guardar_ejecucion' => [
            'id' => 'required|uuid',
            'solicitud_id' => 'required|uuid',
            'empresa_id' => 'required|uuid',
            'local_id' => 'required|uuid',
            'solicitada_por' => 'required|uuid',
            'modelo_version_id' => 'nullable|uuid',
            'version_rc_pronostico' => 'required|string|max:20',
            'jornada_actual' => 'required|date_format:Y-m-d',
            'fecha_inicio' => 'required|date_format:Y-m-d',
            'horizonte_dias' => 'required|integer|between:1,7',
            'datos_desde' => 'nullable|date_format:Y-m-d',
            'datos_hasta' => 'nullable|date_format:Y-m-d',
            'huella_datos' => 'nullable|string|size:64',
            'calendario' => 'required|json',
            'datos_actualizados_hasta' => 'nullable|date',
            'estado' => 'required|in:completada,fallida',
            'error' => 'nullable|string|max:40',
            'duracion_ms' => 'nullable|integer|min:0',
            'dias_con_ventas' => 'nullable|integer|min:0',
            // 500 platos por 7 días. Cada fila se comprueba en `prediccionesValidas`.
            'predicciones' => 'present|array|max:3500',
        ],
        'marcar_vigente' => [
            'id' => 'required|uuid',
            'empresa_id' => 'required|uuid',
            'local_id' => 'required|uuid',
            'algoritmo' => 'required|string|max:80',
            'version_variables' => 'required|string|max:10',
            'datos_desde' => 'required|date_format:Y-m-d',
            'datos_hasta' => 'required|date_format:Y-m-d',
            'metricas' => 'required|json',
            'ficha' => 'required|json',
            'artefacto_uri' => 'required|string|max:2000',
            'artefacto_sha256' => 'required|string|size:64',
            'publicado_en' => 'required|date',
        ],
    ];

    public function __invoke(Request $request, ResultadosPronosticoService $resultados): JsonResponse
    {
        $secreto = (string) config('services.pronostico.bd_secreto');
        abort_if($secreto === '', 404);

        $cuerpo = $request->getContent();
        if (! $this->firmaValida($request, $cuerpo, $secreto)) {
            return ApiResponse::error('ERR_FIRMA_INVALIDA', 'La firma no es válida.', 401);
        }

        // Se lee el cuerpo firmado y no `$request->input()`, que también mezcla la cadena de consulta.
        $peticion = json_decode($cuerpo, true);
        $operacion = is_array($peticion) && is_string($peticion['operacion'] ?? null) ? $peticion['operacion'] : '';
        $datos = is_array($peticion['datos'] ?? null) ? $peticion['datos'] : [];

        if (! array_key_exists($operacion, self::REGLAS)) {
            return ApiResponse::error('ERR_OPERACION', 'Operación desconocida.', 422);
        }
        $validacion = Validator::make($datos, self::REGLAS[$operacion]);
        if ($validacion->fails() || ! $this->prediccionesValidas($datos['predicciones'] ?? [])) {
            return ApiResponse::error('ERR_VALIDACION', 'Los datos enviados no son válidos.', 422, [
                'campos' => $validacion->errors()->keys() ?: ['predicciones'],
            ]);
        }

        switch ($operacion) {
            case 'salud':
                $resultados->comprobar();

                return ApiResponse::ok(['bd' => 'ok']);
            case 'buscar_completada':
                return ApiResponse::ok($resultados->buscarCompletada($datos['solicitud_id']));
            case 'obtener_ejecucion':
                return ApiResponse::ok($resultados->obtenerEjecucion($datos['id'], $datos['empresa_id'], $datos['local_id']));
            case 'modelo_vigente':
                return ApiResponse::ok($resultados->modeloVigente($datos['local_id']));
            case 'marcar_vigente':
                $resultados->marcarVigente($datos);

                return ApiResponse::ok();
            default:
                return $resultados->guardarEjecucion($datos)
                    ? ApiResponse::ok()
                    : ApiResponse::error('ERR_SOLICITUD_YA_COMPLETADA', 'La solicitud ya tiene un pronóstico.', 409);
        }
    }

    private function firmaValida(Request $request, string $cuerpo, string $secreto): bool
    {
        $timestamp = (string) $request->header('X-Timestamp');

        return ctype_digit($timestamp)
            && abs(now()->timestamp - (int) $timestamp) <= self::TOLERANCIA_SEGUNDOS
            && hash_equals(FirmaInterna::firmar($timestamp, $cuerpo, $secreto), (string) $request->header('X-Firma'));
    }

    /** Forma de cada fila, a mano: las reglas con comodín de Laravel son muy lentas con miles de filas. */
    private function prediccionesValidas(mixed $filas): bool
    {
        foreach (is_array($filas) ? $filas : [null] as $f) {
            $valida = is_array($f)
                && is_string($f['producto_id'] ?? null) && preg_match('/^[0-9a-f-]{36}$/i', $f['producto_id'])
                && is_string($f['fecha'] ?? null) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $f['fecha'])
                && is_string($f['nombre'] ?? null) && mb_strlen($f['nombre']) <= 150
                && is_numeric($f['p50'] ?? null) && is_numeric($f['p90'] ?? null)
                && is_string($f['metodo'] ?? null)
                && array_key_exists('motivo', $f) && ($f['motivo'] === null || is_string($f['motivo']));
            if (! $valida) {
                return false;
            }
        }

        return true;
    }
}
