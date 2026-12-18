import React, { useId, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock, OctagonAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';
import type { LineaReposicionDTO, PrioridadReposicion } from '@/types/prediccion';
import { FilaInsumo } from './FilaInsumo';
import { cantidadElegida, esElegible, type AccionesSeleccion, type SeleccionCompra } from './seleccionCompra';
import { coincideConBusqueda, formatoSoles } from './utilidades';

interface GrupoPrioridadProps {
  prioridad: PrioridadReposicion;
  lineas: LineaReposicionDTO[];
  cobertura: number;
  seleccion: SeleccionCompra;
  acciones: AccionesSeleccion;
  /** Lo que se escribió en el buscador; con texto, solo se ven los insumos que coinciden */
  busqueda?: string;
}

const TEXTOS: Record<PrioridadReposicion, { titulo: string; subtitulo: string; icono: LucideIcon; capsula: string; franja: string; abierto: boolean }> = {
  urgente: { titulo: 'Comprar cuanto antes', subtitulo: 'No alcanzan para el primer día o están por debajo de tu mínimo', icono: OctagonAlert, capsula: 'bg-estado-error-50 text-estado-error-700', franja: 'border-l-estado-error-500', abierto: true },
  pronto: { titulo: 'Se acaban en estos días', subtitulo: 'Alcanzan, pero no para los días de tu compra', icono: Clock, capsula: 'bg-estado-alerta-50 text-estado-alerta-700', franja: 'border-l-estado-alerta-500', abierto: true },
  cubierto: { titulo: 'Tienes suficiente', subtitulo: 'No hace falta comprar, o muy poco', icono: CheckCircle2, capsula: 'bg-estado-ok-50 text-estado-ok-700', franja: 'border-l-estado-ok-500', abierto: false },
};

function etiquetaTodas(n: number, todos: boolean, buscando: boolean): string {
  if (n === 1) return todos ? 'Elegido' : 'Elegir';
  return `${todos ? `Los ${n} elegidos` : `Elegir los ${n}`}${buscando ? ' que ves' : ''}`;
}

/** Insumos de una misma urgencia en un acordeón, con lo elegido a la vista aunque esté plegado. No se dibuja si no hay ninguno. */
export const GrupoPrioridad: React.FC<GrupoPrioridadProps> = ({ prioridad, lineas: todas, cobertura, seleccion, acciones, busqueda = '' }) => {
  const t = TEXTOS[prioridad];
  const [plegable, setAbierto] = useState(t.abierto);
  const idCuerpo = useId();
  const buscando = busqueda.trim() !== '';
  const lineas = buscando ? todas.filter((l) => coincideConBusqueda(l.insumo, busqueda)) : todas;
  if (lineas.length === 0) return null;

  // Al buscar se abre solo, para que no haya que desplegar cada grupo para ver los resultados
  const abierto = buscando || plegable;
  const Icono = t.icono;
  const pendientes = lineas.filter((l) => esElegible(l, seleccion.conReserva) && !seleccion.descartadas.includes(l.id));
  const elegidas = pendientes.filter((l) => seleccion.elegidas.includes(l.id));
  const todos = pendientes.length > 0 && elegidas.length === pendientes.length;
  const monto = elegidas.reduce((n, l) => n + (l.proveedor?.precio ?? 0) * (cantidadElegida(l, seleccion) ?? 0), 0);
  const resumen =
    prioridad === 'cubierto' && pendientes.length === 0
      ? 'No hace falta comprar'
      : elegidas.length > 0
        ? `${elegidas.length} ${elegidas.length === 1 ? 'elegido' : 'elegidos'} · ≈ ${formatoSoles(monto)}`
        : 'Ninguno elegido';

  return (
    <section aria-label={t.titulo} className={cn('bg-white rounded-2xl border border-aurea-champagne/50 border-l-4 shadow-sm overflow-hidden', t.franja)}>
      <h2>
        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-controls={idCuerpo}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center gap-3 text-left min-h-14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aurea-copper"
        >
          <span className={cn('w-10 h-10 rounded-xl grid place-items-center shrink-0', t.capsula)} aria-hidden="true">
            <Icono className="w-5 h-5" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="font-bold text-base text-aurea-navy">{t.titulo}</span>
              <span className="px-2 rounded-full text-xs font-semibold tabular-nums bg-aurea-champagne/50 text-aurea-navy">{buscando ? `${lineas.length} de ${todas.length}` : lineas.length}</span>
            </span>
            <span className="hidden sm:block text-sm font-normal text-aurea-navy/70">{t.subtitulo}</span>
          </span>
          <span className={cn('hidden sm:block text-sm font-semibold tabular-nums shrink-0 text-right', elegidas.length === 0 && 'text-aurea-navy/60')}>{resumen}</span>
          {abierto ? <ChevronUp className="w-5 h-5 text-aurea-navy/60 shrink-0" aria-hidden="true" /> : <ChevronDown className="w-5 h-5 text-aurea-navy/60 shrink-0" aria-hidden="true" />}
        </button>
      </h2>

      {abierto && (
        <div id={idCuerpo}>
          {pendientes.length > 0 && (
            <div className="px-4 sm:px-5 py-2 border-t border-aurea-champagne/40 bg-aurea-ivory/60 flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2.5 min-h-tactil text-sm font-semibold text-aurea-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={todos}
                  onChange={(e) => acciones.elegir(pendientes.map((l) => l.id), e.target.checked)}
                  className="w-5 h-5 rounded accent-aurea-navy cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper focus-visible:ring-offset-2"
                />
                {etiquetaTodas(pendientes.length, todos, buscando)}
              </label>
              <span className="sm:hidden text-xs font-semibold tabular-nums text-aurea-navy">{resumen}</span>
            </div>
          )}
          <ul className="divide-y divide-aurea-champagne/40 border-t border-aurea-champagne/40">
            {lineas.map((l) => (
              <FilaInsumo
                key={l.id}
                linea={l}
                cobertura={cobertura}
                conReserva={seleccion.conReserva}
                elegida={seleccion.elegidas.includes(l.id)}
                cantidadTexto={seleccion.cantidades[l.id]}
                descartada={seleccion.descartadas.includes(l.id)}
                onElegir={(x, on) => acciones.elegir([x.id], on)}
                onCambiarCantidad={(x, texto) => acciones.cambiarCantidad(x.id, texto)}
                onDescartar={(x) => acciones.descartar(x.id)}
                onDeshacer={(x) => acciones.deshacer(x.id)}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
