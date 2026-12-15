import React, { useEffect, useState } from 'react';
import { ArrowRight, Repeat } from 'lucide-react';
import { ReservaCardDTO } from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';
import { Button, Modal } from '@/components/ui';
import { cn } from '@/shared/utils';
import { nombreDeMesas } from './estadosReserva';
import { Aviso, EmblemaModal, Seccion } from './piezasModalReserva';
import { SelectorMesasReserva } from './SelectorMesasReserva';
import { useSeleccionMesasReserva } from './useSeleccionMesasReserva';

interface ModalCambiarMesaReservaProps {
  abierto: boolean;
  reserva: ReservaCardDTO | null;
  onCerrar: () => void;
  /** La reserva ya cambió de mesa en el servidor: la pantalla debe refrescar sus datos. */
  onReasignada: (reserva: ReservaCardDTO) => void;
}

const MOTIVOS_RAPIDOS = ['Mesa ocupada por clientes anteriores', 'Preferencia del cliente'];

const mismoConjunto = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((id) => b.includes(id));

/** Cambia la mesa (o mesas) de una reserva con las mismas reglas que al crearla. */
export const ModalCambiarMesaReserva: React.FC<ModalCambiarMesaReservaProps> = ({
  abierto,
  reserva,
  onCerrar,
  onReasignada,
}) => {
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fecha = reserva ? new Date(reserva.fecha_hora).toLocaleDateString('en-CA') : null;

  const seleccion = useSeleccionMesasReserva({
    activo: abierto && reserva !== null,
    fecha,
    hora: reserva?.hora_texto ?? null,
    numPersonas: reserva?.num_personas ?? 1,
    excluirReservaId: reserva?.id,
    mesasIniciales: reserva?.mesa_ids,
    onError: setError,
  });

  // Cada apertura empieza limpia
  useEffect(() => {
    setMotivo('');
    setError(null);
    setGuardando(false);
  }, [abierto, reserva?.id]);

  if (!abierto || !reserva) return null;

  const { seleccionIds, capacidadSuficiente, unionValida, bloqueoHorario, cargando, recargar } = seleccion;
  const cambio = !mismoConjunto(seleccionIds, reserva.mesa_ids);
  const puedeConfirmar =
    !guardando && !cargando && !bloqueoHorario && seleccionIds.length > 0 && capacidadSuficiente && unionValida && cambio;
  const nuevaMesa = cambio && seleccion.mesasElegidas.length > 0 ? nombreDeMesas(seleccion.etiquetaMesas) : null;

  const confirmar = async () => {
    setError(null);
    setGuardando(true);
    try {
      const res = await mozoService.reasignarMesaReserva(reserva.id, {
        mesa_ids: seleccionIds,
        motivo: motivo.trim() || undefined,
      });
      if (!res.exito) throw new Error();
      onReasignada(res.datos ?? { ...reserva, mesa_ids: seleccionIds, mesas_etiqueta: seleccion.etiquetaMesas });
      onCerrar();
    } catch (e) {
      setError(mensajeDeErrorApi(e, 'No se pudo cambiar la mesa de la reserva.'));
      // Otro mozo pudo ocupar la mesa mientras tanto: mostrar la disponibilidad real
      recargar();
    } finally {
      setGuardando(false);
    }
  };

  const barra = (
    <div className="flex items-center gap-2 bg-white px-4 py-2 text-sm">
      <p className="mr-auto min-w-0 truncate">
        <strong>{reserva.cliente_nombre}</strong>
        <span className="text-aurea-navy/70">
          <span className="hidden sm:inline"> · {reserva.hora_texto}</span> · {reserva.num_personas}
          <span className="sr-only sm:not-sr-only"> {reserva.num_personas === 1 ? 'persona' : 'personas'}</span>
        </span>
      </p>
      <span className="shrink-0 rounded-lg bg-tinta-100 px-2.5 py-1 font-semibold">
        <span className="sr-only">Mesa actual: </span>
        {nombreDeMesas(reserva.mesas_etiqueta)}
      </span>
      <ArrowRight className="w-4 h-4 shrink-0 text-cobre-600" aria-hidden="true" />
      <span
        className={cn(
          'shrink-0 rounded-lg px-2.5 py-1 font-semibold',
          nuevaMesa ? 'bg-aurea-navy text-aurea-ivory' : 'border border-dashed border-cobre-300'
        )}
      >
        <span className="sr-only">Mesa nueva: </span>
        {nuevaMesa ?? '¿?'}
      </span>
    </div>
  );

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      cerrable={!guardando}
      soloCierreExplicito
      etiqueta="Salón · Reserva"
      titulo="Cambiar mesa"
      emblema={<EmblemaModal icono={Repeat} />}
      cabeceraMarina
      contraste
      tamano="lg"
      barra={barra}
      claseCuerpo="bg-aurea-ivory space-y-3 p-4 sm:px-4 sm:py-4"
      pie={
        <>
          <Button variant="outline" onClick={onCerrar} disabled={guardando} className="sm:mr-auto">
            Cancelar
          </Button>
          <Button
            size="lg"
            onClick={confirmar}
            loading={guardando}
            disabled={!puedeConfirmar}
            leftIcon={<Repeat className="w-4 h-4" aria-hidden="true" />}
          >
            {nuevaMesa ? `Cambiar a ${nuevaMesa}` : 'Cambiar mesa'}
          </Button>
        </>
      }
    >
      {error && (
        <Aviso tono="error" alerta>
          {error}
        </Aviso>
      )}

      <Seccion>
        <SelectorMesasReserva seleccion={seleccion} numPersonas={reserva.num_personas} hayHora columnas={5} />
      </Seccion>

      <div className="space-y-1.5">
        <label htmlFor="motivo-cambio-mesa" className="block text-sm font-semibold">
          Motivo (opcional)
        </label>
        <div className="flex flex-wrap gap-1.5">
          {MOTIVOS_RAPIDOS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMotivo(m)}
              aria-pressed={motivo === m}
              className={cn(
                'min-h-tactil rounded-xl border px-3 text-sm font-semibold transition-colors',
                motivo === m
                  ? 'bg-aurea-navy border-aurea-navy text-aurea-ivory'
                  : 'bg-white border-aurea-champagne hover:bg-aurea-champagne/25'
              )}
            >
              {m}
            </button>
          ))}
        </div>
        <input
          id="motivo-cambio-mesa"
          type="text"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={500}
          placeholder="Ej. El cliente pidió una mesa junto a la ventana"
          className="w-full min-h-12 rounded-xl border border-cobre-300 bg-white px-3 text-base sm:text-sm placeholder:text-aurea-navy/45 focus:outline-none focus:ring-2 focus:ring-aurea-copper"
        />
        <p className="text-xs text-aurea-navy/70">Queda registrado en el historial. No se avisa al cliente.</p>
      </div>
    </Modal>
  );
};
