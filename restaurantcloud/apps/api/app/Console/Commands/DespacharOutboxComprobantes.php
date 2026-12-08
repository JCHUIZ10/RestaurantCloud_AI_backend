<?php

namespace App\Console\Commands;

use App\Domains\Caja\Jobs\GenerarComprobanteDigitalJob;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DespacharOutboxComprobantes extends Command
{
    protected $signature = 'outbox:despachar-comprobantes {--limite=25 : Maximo de eventos por ejecucion}';

    protected $description = 'Encola los documentos de comprobantes pendientes registrados en Outbox.';

    public function handle(): int
    {
        $limite = max(1, min((int) $this->option('limite'), 100));

        // Un evento en "procesando" que excedio el timeout puede provenir de
        // un worker detenido. Lo devolvemos a pendiente para que sea recuperable,
        // salvo que ya haya agotado sus intentos: entonces queda fallido.
        $colgados = DB::table('outbox_event')
            ->where('tipo_evento', 'comprobante.digital.solicitado')
            ->where('estado', 'procesando')
            ->where('updated_at', '<=', now()->subMinutes(10));

        (clone $colgados)
            ->where('intentos', '>=', GenerarComprobanteDigitalJob::MAX_INTENTOS)
            ->update([
                'estado' => 'fallido',
                'ultimo_error' => 'El proceso se interrumpio y se agotaron los intentos.',
                'updated_at' => now(),
            ]);

        $colgados->update([
            'estado' => 'pendiente',
            'disponible_desde' => now(),
            'updated_at' => now(),
        ]);

        $events = DB::table('outbox_event')
            ->where('tipo_evento', 'comprobante.digital.solicitado')
            ->whereIn('estado', ['pendiente', 'fallido'])
            // Un evento fallido con los intentos agotados ya no se reenvia: queda para revision manual.
            ->where(fn ($q) => $q->where('estado', 'pendiente')->orWhere('intentos', '<', GenerarComprobanteDigitalJob::MAX_INTENTOS))
            ->where('disponible_desde', '<=', now())
            ->orderBy('created_at')
            ->limit($limite)
            ->get();

        foreach ($events as $event) {
            GenerarComprobanteDigitalJob::dispatch($event->id);
        }

        $this->info("Eventos de comprobante enviados a Redis: {$events->count()}");

        return self::SUCCESS;
    }
}
