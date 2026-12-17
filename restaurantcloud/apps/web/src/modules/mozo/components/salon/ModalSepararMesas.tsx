import React, { useState, useEffect } from 'react';
import { Anchor, Check, CheckCircle2, Receipt, Scissors, Users } from 'lucide-react';
import { ValidacionSeparacionMesaDTO } from '@/types/mozo';
import { Button, EstadoBadge, Modal } from '@/components/ui';
import { cn } from '@/shared/utils';
import { Aviso, EmblemaModal } from '../reservas/piezasModalReserva';

interface ModalSepararMesasProps {
  isOpen: boolean;
  onClose: () => void;
  mesaId: string;
  validacion: ValidacionSeparacionMesaDTO | null;
  onConfirmarSeparacion: (mesaId: string, secundariasIds?: string[]) => Promise<void>;
}

const Capacidad: React.FC<{ valor: number }> = ({ valor }) => (
  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-champan-300 bg-white px-2 py-1 text-sm font-semibold tabular-nums">
    <Users className="w-4 h-4 text-cobre-600" aria-hidden="true" />
    <span className="sr-only">Capacidad </span>
    {valor}
  </span>
);

export const ModalSepararMesas: React.FC<ModalSepararMesasProps> = ({
  isOpen,
  onClose,
  mesaId,
  validacion,
  onConfirmarSeparacion,
}) => {
  const [seleccionadasIds, setSeleccionadasIds] = useState<string[]>([]);
  const [separando, setSeparando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Obtener titular y secundarias del DTO
  const mesaTitular =
    validacion?.mesa_titular ||
    validacion?.mesas_a_restaurar.find((m) => m.rol === 'titular') || {
      id: mesaId,
      numero: 'Titular',
      capacidad: 4,
    };

  const secundarias =
    validacion?.mesas_secundarias ||
    validacion?.mesas_a_restaurar.filter((m) => m.rol === 'secundaria') ||
    [];

  // Por defecto, preseleccionar todas las secundarias
  useEffect(() => {
    if (validacion && secundarias.length > 0) {
      setSeleccionadasIds(secundarias.map((s) => s.id));
    }
  }, [validacion]);

  if (!isOpen || !validacion) return null;

  const toggleSeleccion = (id: string) => {
    setSeleccionadasIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const seleccionarTodas = () => {
    setSeleccionadasIds(secundarias.map((s) => s.id));
  };

  const deseleccionarTodas = () => {
    setSeleccionadasIds([]);
  };

  const handleConfirmar = async () => {
    if (seleccionadasIds.length === 0) return;
    setSeparando(true);
    setErrorMsg(null);
    try {
      await onConfirmarSeparacion(mesaId, seleccionadasIds);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'No pudimos separar las mesas. Inténtalo de nuevo.');
    } finally {
      setSeparando(false);
    }
  };

  // Cálculos predictivos de las mesas que quedan y las que se van
  const secundariasADesvincular = secundarias.filter((s) => seleccionadasIds.includes(s.id));
  const secundariasQuePermanecen = secundarias.filter((s) => !seleccionadasIds.includes(s.id));
  const grupoQuedaraDisuelto = secundariasQuePermanecen.length === 0;

  const numerosRestantes = [mesaTitular.numero, ...secundariasQuePermanecen.map((s) => s.numero)].sort();
  const labelFuturo = grupoQuedaraDisuelto
    ? `Mesa ${mesaTitular.numero} (sola)`
    : `Mesa [ ${numerosRestantes.join(' ; ')} ]`;

  const nSeparar = seleccionadasIds.length;
  const hayDetalleConsumo = validacion.total_consumo !== undefined && validacion.items_activos !== undefined;

  const rotulo = (paso: number, texto: string) => (
    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-cobre-700">
      <span className="w-6 h-6 shrink-0 rounded-full bg-aurea-navy text-aurea-champagne grid place-items-center">
        {paso}
      </span>
      {texto}
    </h3>
  );

  return (
    <Modal
      abierto
      onCerrar={onClose}
      cerrable={!separando}
      soloCierreExplicito
      etiqueta={`Salón · ${validacion.mesa_label}`}
      titulo="Separar mesas"
      emblema={<EmblemaModal icono={Scissors} />}
      cabeceraMarina
      contraste
      tamano="lg"
      clasePanel="md:max-w-3xl"
      claseCuerpo="bg-aurea-ivory p-4 sm:px-4 sm:py-4"
      pie={
        <>
          <Button variant="outline" onClick={onClose} disabled={separando} className="sm:mr-auto">
            Cancelar
          </Button>
          <Button
            size="lg"
            onClick={handleConfirmar}
            loading={separando}
            disabled={nSeparar === 0}
            leftIcon={<Scissors className="w-4 h-4" aria-hidden="true" />}
          >
            {separando
              ? 'Separando mesas…'
              : nSeparar > 0
                ? `Separar ${nSeparar} ${nSeparar === 1 ? 'mesa' : 'mesas'}`
                : 'Separar mesas'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 md:grid md:grid-cols-[minmax(0,1fr)_17rem] md:grid-rows-[auto_1fr] md:items-start md:gap-x-4">
        {/* Banner de consumo activo: asegura que el pedido se conserva */}
        {validacion.tiene_consumo_activo && (
          <div className="md:col-start-2 md:row-start-1">
            <Aviso tono="info" icono={Receipt}>
              {hayDetalleConsumo ? (
                <>
                  El pedido de <strong className="tabular-nums">S/ {validacion.total_consumo!.toFixed(2)}</strong> (
                  {validacion.items_activos} {validacion.items_activos === 1 ? 'plato' : 'platos'}) sigue activo en la
                  Mesa {mesaTitular.numero}. Las mesas que separes quedan libres.
                </>
              ) : (
                <>
                  El pedido actual sigue activo en la Mesa {mesaTitular.numero}. Las mesas que separes quedan libres.
                </>
              )}
            </Aviso>
          </div>
        )}

        <div className="flex flex-col gap-3 md:col-start-1 md:row-span-2 md:row-start-1">
          {/* Bloque A: mesa titular (fija) */}
          {rotulo(1, 'Mesa principal')}
          <div className="flex items-center gap-3 rounded-2xl border border-l-[6px] border-aurea-champagne/80 border-l-aurea-navy bg-white p-3 shadow-sm">
            <span
              className="w-11 h-11 shrink-0 rounded-xl bg-aurea-navy text-aurea-champagne grid place-items-center"
              aria-hidden="true"
            >
              <Anchor className="w-5 h-5" />
            </span>
            <div className="mr-auto min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-serif font-bold text-xl leading-none">Mesa {mesaTitular.numero}</span>
                <EstadoBadge tono="info">Principal</EstadoBadge>
                <EstadoBadge tono="alerta">Ocupada</EstadoBadge>
              </p>
              <p className="mt-1 text-sm text-aurea-navy/70">Se queda con la comanda y los comensales.</p>
            </div>
            <Capacidad valor={mesaTitular.capacidad} />
          </div>

          {/* Bloque B: mesas secundarias a desvincular (interactivas) */}
          <div className="flex items-center justify-between gap-2">
            {rotulo(2, 'Mesas a separar')}
            {secundarias.length > 1 && (
              <span className="flex gap-1 text-sm font-semibold">
                <button
                  type="button"
                  onClick={seleccionarTodas}
                  className="min-h-11 px-2 rounded-lg text-cobre-700 hover:bg-aurea-champagne/30"
                >
                  Marcar todas
                </button>
                <button
                  type="button"
                  onClick={deseleccionarTodas}
                  className="min-h-11 px-2 rounded-lg text-aurea-navy/70 hover:bg-aurea-champagne/30"
                >
                  Desmarcar
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {secundarias.map((s) => {
              const seleccionada = seleccionadasIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSeleccion(s.id)}
                  aria-pressed={seleccionada}
                  className={cn(
                    'w-full min-h-14 text-left rounded-xl border-2 p-3 flex items-center gap-3 transition-colors motion-safe:active:scale-[0.99]',
                    seleccionada
                      ? 'border-estado-ok-600 bg-estado-ok-50'
                      : 'border-aurea-champagne bg-white hover:border-cobre-300'
                  )}
                >
                  <span
                    className={cn(
                      'w-6 h-6 shrink-0 rounded-md border-2 grid place-items-center',
                      seleccionada ? 'bg-estado-ok-600 border-estado-ok-600 text-white' : 'bg-white border-cobre-300'
                    )}
                    aria-hidden="true"
                  >
                    {seleccionada && <Check className="w-4 h-4" />}
                  </span>
                  <span className="mr-auto min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-serif font-bold text-lg leading-none">Mesa {s.numero}</span>
                      <EstadoBadge tono={seleccionada ? 'ok' : 'neutro'}>
                        {seleccionada ? 'Se libera' : 'Sigue unida'}
                      </EstadoBadge>
                    </span>
                    <span className="mt-1 block text-sm text-aurea-navy/70">
                      {seleccionada
                        ? 'Vuelve al salón como mesa libre e independiente.'
                        : 'Continúa junto a la mesa principal.'}
                    </span>
                  </span>
                  <Capacidad valor={s.capacidad} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Resumen de impacto */}
        <div className="flex flex-col gap-2 md:col-start-2 md:row-start-2">
          <div className="rounded-xl border border-estado-ok-300 bg-estado-ok-50 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-estado-ok-800">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Pasan a libres
            </p>
            <p className="mt-1 font-serif font-bold text-lg leading-tight">
              {secundariasADesvincular.length > 0 ? (
                secundariasADesvincular.map((s) => `Mesa ${s.numero}`).join(' · ')
              ) : (
                <span className="font-sans font-normal text-sm text-aurea-navy/70">Elige al menos una mesa</span>
              )}
            </p>
          </div>
          <div className="rounded-xl border border-aurea-navy/25 bg-aurea-navy/5 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-aurea-navy">
              <Anchor className="w-4 h-4" aria-hidden="true" />
              Siguen con el pedido
            </p>
            <p className="mt-1 font-serif font-bold text-lg leading-tight">{labelFuturo}</p>
          </div>

          {errorMsg && (
            <Aviso tono="error" alerta>
              {errorMsg}
            </Aviso>
          )}
        </div>
      </div>
    </Modal>
  );
};
