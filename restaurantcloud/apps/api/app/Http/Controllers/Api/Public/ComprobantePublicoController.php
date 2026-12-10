<?php

namespace App\Http\Controllers\Api\Public;

use App\Domains\Caja\Jobs\GenerarComprobanteDigitalJob;
use App\Domains\Caja\Services\ComprobanteDigitalService;
use App\Models\Archivo;
use App\Support\ApiResponse;
use App\Support\ContextoBd;
use Closure;
use Illuminate\Filesystem\AwsS3V3Adapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Psr\Http\Message\StreamInterface;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ComprobantePublicoController
{
    public function __construct(
        private ComprobanteDigitalService $service,
    ) {}

    /**
     * CU-CLIENTE-02: Consulta publica mediante token QR, sin exponer object_key.
     */
    public function show(string $token): JsonResponse
    {
        $lectura = $this->conComprobante($token, fn (object $comprobante): array => [
            'comprobante' => $comprobante,
            'archivo' => $archivo = $this->archivoPdf($comprobante->id),
            'items' => DB::table('comprobante_item')
                ->where('comprobante_id', $comprobante->id)
                ->orderBy('created_at')
                ->get()
                ->map(fn ($item) => [
                    'cantidad' => (int) $item->cantidad,
                    'descripcion' => $item->descripcion,
                    'precio_unitario' => (float) $item->precio_unitario,
                    'importe_total' => (float) $item->subtotal,
                ]),
            'referencia' => $this->service->referenciaFiscal($comprobante),
            'generacion_agotada' => $archivo === null && $this->generacionAgotada($comprobante->id),
        ]);

        if ($lectura === null) {
            return ApiResponse::error(
                'COMPROBANTE_NO_ENCONTRADO',
                'No pudimos encontrar ningun comprobante con el enlace suministrado.',
                404,
            );
        }

        ['comprobante' => $comprobante, 'archivo' => $archivo, 'items' => $items, 'referencia' => $referencia] = $lectura;

        return ApiResponse::ok([
            'token' => $comprobante->token_qr,
            'tipo' => $comprobante->tipo,
            'tipo_label' => $this->service->tipoLabel($comprobante->tipo),
            'serie' => $comprobante->serie,
            'correlativo' => (int) $comprobante->correlativo,
            'serie_numero' => $comprobante->serie.'-'.str_pad((string) $comprobante->correlativo, 8, '0', STR_PAD_LEFT),
            'fecha_emision' => $comprobante->fecha,
            'estado' => $comprobante->estado,
            'hash_seguridad' => $archivo?->sha256 ?? hash('sha256', $comprobante->id.$comprobante->token_qr),
            'documento_digital' => [
                'estado' => $archivo ? 'disponible' : ($lectura['generacion_agotada'] ? 'error' : 'generando'),
                'pdf_disponible' => $archivo !== null,
                'url_descarga_pdf' => $archivo ? route('public.comprobantes.pdf', ['token' => $comprobante->token_qr]) : null,
            ],
            'emisor' => [
                'razon_social' => $comprobante->empresa_razon_social,
                'ruc' => $comprobante->empresa_ruc,
                'local_nombre' => $comprobante->local_nombre,
                'direccion' => $comprobante->local_direccion,
                'distrito' => $comprobante->local_distrito,
                'ciudad' => $comprobante->local_ciudad,
                'telefono' => $comprobante->local_telefono,
                'slug_sede' => $comprobante->local_slug,
                'horario' => null,
            ],
            'cliente' => [
                'nombre' => $comprobante->nombre_cliente,
                'tipo_documento' => $this->tipoDocumento($comprobante->documento_cliente),
                'numero_documento' => $comprobante->documento_cliente,
                'mesa_codigo' => $comprobante->mesa_numero ? "Mesa {$comprobante->mesa_numero}" : null,
            ],
            'items' => $items,
            'totales' => [
                'subtotal_consumo' => (float) $comprobante->subtotal_consumo,
                'descuento' => (float) $comprobante->descuento,
                'descuento_motivo' => null,
                'base_imponible' => (float) $comprobante->base_imponible,
                'igv' => (float) $comprobante->igv,
                'monto_recargo' => (float) $comprobante->monto_recargo,
                'total' => (float) $comprobante->total,
            ],
            'pago' => [
                'medio_pago' => $comprobante->medio_pago,
                'metodo_nombre' => $this->metodoNombre($comprobante->medio_pago),
                'monto_recibido' => (float) $comprobante->monto_recibido,
                'vuelto' => (float) $comprobante->vuelto,
            ],
            'nota_credito' => $referencia['nota_credito'],
            'documento_afectado' => $referencia['documento_afectado'],
            'url_carta_digital' => "/sede/{$comprobante->local_slug}/carta",
        ]);
    }

    /**
     * CU-CLIENTE-02: entrega el PDF por streaming desde Laravel. La clave
     * privada de MinIO y sus credenciales nunca llegan al navegador.
     */
    public function descargarPdf(string $token): StreamedResponse|JsonResponse
    {
        $lectura = $this->conComprobante($token, fn (object $comprobante): array => [$comprobante, $this->archivoPdf($comprobante->id)]);

        if ($lectura === null) {
            return ApiResponse::error('COMPROBANTE_NO_ENCONTRADO', 'El comprobante solicitado no existe.', 404);
        }

        [$comprobante, $archivo] = $lectura;
        if (! $archivo) {
            return ApiResponse::error(
                'DOCUMENTO_AUN_NO_DISPONIBLE',
                'El documento digital todavia se encuentra en generacion. Intente nuevamente en unos segundos.',
                409,
            );
        }

        try {
            $emitir = $this->abrirPdf($archivo);
        } catch (\Throwable $exception) {
            Log::warning('No fue posible abrir el PDF privado del comprobante.', [
                'archivo_id' => $archivo->id,
                'comprobante_id' => $comprobante->id,
                'error' => $exception->getMessage(),
            ]);

            return ApiResponse::error(
                'DOCUMENTO_NO_ACCESIBLE',
                'El PDF fue generado, pero no se pudo abrir temporalmente. Intente nuevamente en unos segundos.',
                503,
            );
        }

        // "inline" permite verlo en el navegador del movil; el comprobante es privado: no se guarda en cache.
        return response()->streamDownload($emitir, $archivo->nombre_original, [
            'Content-Type' => 'application/pdf',
            'Content-Length' => (string) $archivo->tamanio_bytes,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }

    /**
     * Abre el objeto privado y devuelve la funcion que lo emite por bloques. Falla antes de
     * enviar cabeceras si el almacenamiento no responde, para poder contestar con un 503 limpio.
     *
     * @return callable(): void
     */
    private function abrirPdf(Archivo $archivo): callable
    {
        $disk = Storage::disk('s3');

        // El adaptador Flysystem puede devolver false en readStream() aun cuando el objeto exista.
        // El cliente S3 nativo entrega el stream autenticado y ya fue validado contra MinIO.
        if ($disk instanceof AwsS3V3Adapter) {
            $resultado = $disk->getClient()->getObject([
                'Bucket' => config('filesystems.disks.s3.bucket'),
                'Key' => $archivo->object_key,
            ]);
            $stream = $resultado['Body'];

            if (! $stream instanceof StreamInterface) {
                throw new \RuntimeException('MinIO no devolvio un stream legible para el documento.');
            }

            return function () use ($stream): void {
                while (! $stream->eof()) {
                    echo $stream->read(1024 * 1024);
                }

                $stream->close();
            };
        }

        // Otros discos (entornos de prueba): lectura por el adaptador generico.
        $recurso = $disk->readStream($archivo->object_key);

        if (! is_resource($recurso)) {
            throw new \RuntimeException('El almacenamiento no devolvio un stream legible para el documento.');
        }

        return function () use ($recurso): void {
            fpassthru($recurso);
            fclose($recurso);
        };
    }

    /**
     * Busca el comprobante del token y ejecuta las lecturas con el contexto RLS público, acotado a su
     * sede y a ese token: la ruta no tiene sesión. Solo la sede se resuelve como sistema, porque sin
     * ella el contexto público no ve la caja del comprobante.
     *
     * @template T
     *
     * @param  Closure(object): T  $leer
     * @return T|null Null si el token no es válido o no corresponde a ningún comprobante.
     */
    private function conComprobante(string $token, Closure $leer): mixed
    {
        if (! preg_match('/^[0-9a-fA-F-]{36}$/', $token)) {
            return null;
        }

        $localId = ContextoBd::comoSistema(fn () => DB::table('comprobante as c')
            ->join('caja as ca', 'ca.id', '=', 'c.caja_id')
            ->where('c.token_qr', $token)
            ->value('ca.local_id'));

        if ($localId === null) {
            return null;
        }

        return ContextoBd::publico($localId, $token, function () use ($token, $leer): mixed {
            $comprobante = $this->service->obtenerComprobantePorToken($token);

            return $comprobante ? $leer($comprobante) : null;
        });
    }

    /**
     * Verdadero cuando la generacion del PDF fallo y el sistema ya no la reintentara sola.
     */
    private function generacionAgotada(string $comprobanteId): bool
    {
        return DB::table('outbox_event')
            ->where('tipo_evento', 'comprobante.digital.solicitado')
            ->where('agregado_id', $comprobanteId)
            ->where('estado', 'fallido')
            ->where('intentos', '>=', GenerarComprobanteDigitalJob::MAX_INTENTOS)
            ->exists();
    }

    private function archivoPdf(string $comprobanteId): ?Archivo
    {
        return Archivo::query()
            ->where('entidad_tipo', 'comprobante_pdf')
            ->where('entidad_id', $comprobanteId)
            ->where('estado', 'disponible')
            ->whereNull('deleted_at')
            ->latest('created_at')
            ->first();
    }

    private function tipoDocumento(?string $documento): ?string
    {
        return match (strlen((string) $documento)) {
            8 => 'DNI',
            11 => 'RUC',
            default => null,
        };
    }

    private function metodoNombre(string $medioPago): string
    {
        return match ($medioPago) {
            'tarjeta' => 'Tarjeta POS',
            'billetera_digital' => 'Yape / Plin',
            default => 'Efectivo',
        };
    }
}
