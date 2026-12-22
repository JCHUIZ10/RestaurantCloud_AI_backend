<?php

namespace App\Http\Controllers\Api\Admin;

use App\Domains\Carta\Services\ProductoService;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class ProductoController extends Controller
{
    public function __construct(private ProductoService $productos) {}

    public function index(Request $request): JsonResponse
    {
        $filtros = $request->validate([
            'categoria_id' => ['nullable', 'uuid'],
            'disponibilidad' => ['nullable', 'in:todos,disponible,agotado'],
            'busqueda' => ['nullable', 'string', 'max:100'],
            'pagina' => ['nullable', 'integer', 'min:1'],
            'limite' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        return ApiResponse::ok($this->productos->listado($this->sede($request), $filtros));
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $producto = $this->productos->obtener($id, $this->sede($request));

        return $producto ? ApiResponse::ok($producto) : $this->notFound();
    }

    public function store(Request $request): JsonResponse
    {
        $sede = $this->sede($request);

        return $this->run(function () use ($request, $sede): JsonResponse {
            return ApiResponse::ok(
                $this->productos->crear($sede, $this->validarProducto($request)),
                201,
            );
        });
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $sede = $this->sede($request);

        return $this->run(function () use ($request, $id, $sede): JsonResponse {
            $producto = $this->productos->actualizar(
                $id,
                $sede,
                $this->validarProducto($request),
            );

            return $producto ? ApiResponse::ok($producto) : $this->notFound();
        });
    }

    public function disponibilidad(Request $request, string $id): JsonResponse
    {
        $data = $request->validate(['disponibilidad' => ['required', 'in:disponible,agotado']]);
        $producto = $this->productos->cambiarDisponibilidad(
            $id,
            $this->sede($request),
            $request->user()->id,
            $data['disponibilidad'],
        );

        return $producto ? ApiResponse::ok($producto) : $this->notFound();
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $resultado = $this->productos->archivar($id, $this->sede($request));

        return $resultado ? ApiResponse::ok($resultado) : $this->notFound();
    }

    /**
     * El propietario puede no tener sede elegida: sin ella no hay carta que consultar ni modificar.
     */
    private function sede(Request $request): string
    {
        return $request->user()->local_id ?: throw new HttpResponseException(ApiResponse::error(
            'ERR_LOCAL_REQUERIDO',
            'Selecciona una sede para gestionar sus productos.',
            422,
        ));
    }

    private function validarProducto(Request $request): array
    {
        return $request->validate([
            'categoria_id' => ['required', 'uuid'],
            'nombre' => ['required', 'string', 'min:2', 'max:100'],
            'descripcion' => ['nullable', 'string', 'max:2000'],
            'precio' => ['required', 'numeric', 'min:0', 'max:999999.99'],
            'requiere_preparacion' => ['required', 'boolean'],
            'receta' => ['nullable', 'array'],
            'receta.*.insumo_id' => ['required', 'uuid'],
            'receta.*.modo_calculo' => ['required', 'string', 'in:rendimiento,exacto'],
            'receta.*.rendimiento_platos' => ['nullable', 'numeric', 'min:0.001'],
            'receta.*.cantidad_descuenta' => ['nullable', 'numeric', 'min:0.00001'],
        ]);
    }

    private function notFound(): JsonResponse
    {
        return ApiResponse::error(
            'ERR_PRODUCTO_NO_ENCONTRADO',
            'El producto solicitado no existe o fue archivado.',
            404,
        );
    }

    private function run(callable $callback): JsonResponse
    {
        try {
            return $callback();
        } catch (\DomainException $exception) {
            return ApiResponse::error('ERR_PRODUCTO_DUPLICADO', $exception->getMessage(), 422);
        } catch (\InvalidArgumentException $exception) {
            $codigo = str_contains($exception->getMessage(), 'categoría') ? 'ERR_CATEGORIA_INVALIDA' : 'ERR_DATOS_INVALIDOS';

            return ApiResponse::error($codigo, $exception->getMessage(), 422);
        } catch (ValidationException $exception) {
            Log::error('Validacion producto fallida: '.json_encode($exception->errors()));

            return ApiResponse::error('ERR_DATOS_INVALIDOS', json_encode($exception->errors()), 422, $exception->errors());
        } catch (\Throwable $exception) {
            Log::error('Error producto: '.$exception->getMessage().' '.$exception->getFile().':'.$exception->getLine());

            return ApiResponse::error('ERR_PRODUCTO_FALLIDO', $exception->getMessage(), 422);
        }
    }
}
