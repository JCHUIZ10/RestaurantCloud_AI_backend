<?php

namespace App\Console\Commands;

use App\Domains\Eventos\Jobs\EntregarEventoJob;
use App\Domains\Eventos\Services\PausaDeDestinos;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DespacharOutboxEventos extends Command
{
    protected $signature = 'outbox:despachar-eventos {--limite=50 : Maximo de entregas por ejecucion}';

    protected $description = 'Encola las entregas de eventos a microservicios que estan pendientes y vencidas.';

    public function handle(): int
    {
        $limite = max(1, min((int) $this->option('limite'), 200));
        $reservaSegundos = (int) config('eventos.reserva_segundos');

        // Un destino en pausa (no responde) no recibe envíos hasta que venza: encolarlos solo llenaría la cola.
        $pausados = app(PausaDeDestinos::class)->destinosPausados();

        // Reserva y lee en una transacción con SKIP LOCKED: dos despachos simultáneos no encolan la misma
        // entrega, y una entrega encolada no se vuelve a encolar hasta que venza su reserva.
        $entregas = DB::transaction(function () use ($pausados, $reservaSegundos, $limite): array {
            $ids = DB::table('outbox_entrega')
                ->where('estado', 'pendiente')
                ->where('proximo_intento_en', '<=', DB::raw('NOW()'))
                ->when($pausados !== [], fn ($q) => $q->whereNotIn('destino', $pausados))
                ->orderBy('proximo_intento_en')
                ->limit($limite)
                ->lock('for update skip locked')
                ->pluck('id')
                ->all();

            if ($ids !== []) {
                DB::table('outbox_entrega')->whereIn('id', $ids)
                    ->update(['proximo_intento_en' => DB::raw('NOW() + INTERVAL '.(int) $reservaSegundos.' SECOND')]);
            }

            return $ids;
        });

        foreach ($entregas as $id) {
            EntregarEventoJob::dispatch($id);
        }

        $this->info('Entregas de eventos enviadas a Redis: '.count($entregas));

        return self::SUCCESS;
    }
}
