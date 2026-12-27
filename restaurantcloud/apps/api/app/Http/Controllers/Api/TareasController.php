<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

/**
 * Reemplaza al scheduler en un hosting sin cron: un programador externo la llama cada minuto y se reintentan
 * los comprobantes y eventos pendientes del outbox. No ejecuta los cobros de suscripciones a propósito.
 */
class TareasController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $token = (string) config('app.tareas_token');

        abort_if($token === '' || ! hash_equals($token, (string) $request->header('X-Tareas-Token')), 404);

        Artisan::call('outbox:despachar-comprobantes', ['--limite' => 5]);
        Artisan::call('outbox:despachar-eventos', ['--limite' => 20]);

        return ApiResponse::ok(['ejecutado' => true]);
    }
}
