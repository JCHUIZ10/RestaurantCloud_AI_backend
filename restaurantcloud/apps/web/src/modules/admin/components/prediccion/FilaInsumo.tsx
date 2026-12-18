import React, { useId, useState } from 'react';
import { Ban, Calculator, CheckCircle2, ChevronDown, ChevronUp, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { LineaReposicionDTO, PrioridadReposicion } from '@/types/prediccion';
import { cantidadAComprar, formatoCantidad, formatoSoles, leerCantidad, nombreUnidad, reservaVigente, sugeridaVigente, textoEstado, textoPrioridad } from './utilidades';

interface FilaInsumoProps {
  linea: LineaReposicionDTO;
  cobertura: number;
  /** ¿Se suma el margen de seguridad? (por defecto sí) */
  conReserva?: boolean;
  elegida: boolean;
  /** Lo que el usuario escribió en la cantidad (aún sin validar) */
  cantidadTexto?: string;
  /** El usuario dijo «no lo necesito esta semana» (todavía no se guarda en el servidor) */
  descartada: boolean;
  onElegir: (linea: LineaReposicionDTO, on: boolean) => void;
  onCambiarCantidad: (linea: LineaReposicionDTO, texto: string) => void;
  onDescartar: (linea: LineaReposicionDTO) => void;
  onDeshacer: (linea: LineaReposicionDTO) => void;
}

const TONO: Record<PrioridadReposicion, { barra: string; texto: string }> = {
  urgente: { barra: 'bg-estado-error-400', texto: 'text-estado-error-800' },
  pronto: { barra: 'bg-estado-alerta-400', texto: 'text-estado-alerta-800' },
  cubierto: { barra: 'bg-estado-ok-400', texto: 'text-estado-ok-800' },
};

/** Una sola barra delgada: cuánto de lo que necesitas ya tienes. */
function Cobertura({ linea, conReserva, abierto, onAlternar, idDetalle }: { linea: LineaReposicionDTO; conReserva: boolean; abierto: boolean; onAlternar?: () => void; idDetalle: string }) {
  const u = linea.unidad_medida;
  const necesidad = linea.consumo_previsto + reservaVigente(linea, conReserva);
  if (necesidad <= 0) {
    return (
      <p className="text-xs text-aurea-navy/70">
        Tienes {formatoCantidad(linea.stock_al_calcular, u)}; el mínimo que dejaste es {formatoCantidad(linea.stock_minimo, u)}.
      </p>
    );
  }
  const pct = Math.min(100, (linea.stock_al_calcular / necesidad) * 100);
  return (
    <div className="min-w-0 flex flex-col gap-1.5">
      <div
        role="img"
        aria-label={`Tienes ${formatoCantidad(linea.stock_al_calcular, u)} de unos ${formatoCantidad(necesidad, u)} que necesitas`}
        className="h-1.5 rounded-full bg-aurea-champagne/50 overflow-hidden"
      >
        <div className={cn('h-full rounded-full', TONO[linea.prioridad].barra)} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-aurea-navy/70 tabular-nums">
        Tienes {formatoCantidad(linea.stock_al_calcular, u)} · necesitas ≈ {formatoCantidad(necesidad, u)}
      </p>
      {onAlternar && (
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={abierto}
          aria-controls={idDetalle}
          className="self-start inline-flex items-center gap-1 text-xs font-semibold text-aurea-navy underline underline-offset-2 min-h-tactil -my-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper"
        >
          {abierto ? 'Ocultar cálculo' : 'Cómo se calculó'}
          {abierto ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}

/** «Lo que usarás + reserva − lo que tienes = comprar», con los números que calculó el servidor. */
function Desglose({ linea, conReserva, id }: { linea: LineaReposicionDTO; conReserva: boolean; id: string }) {
  const u = linea.unidad_medida;
  const sugerida = sugeridaVigente(linea, conReserva);
  const celda = (op: string, etiqueta: string, valor: string, nota: string, fuerte = false) => (
    <div className={cn('min-w-0 rounded-xl border px-3 py-2.5', fuerte ? 'bg-aurea-champagne/60 border-aurea-copper/50' : 'bg-white border-aurea-champagne/70')}>
      <p className="text-xs font-semibold text-aurea-navy/70">
        {op && <span className="font-bold text-aurea-navy" aria-hidden="true">{op} </span>}
        {etiqueta}
      </p>
      <p className="font-serif font-bold text-xl tabular-nums leading-tight text-aurea-navy">{valor}</p>
      <p className="text-xs text-aurea-navy/60">{nota}</p>
    </div>
  );
  return (
    <div id={id} className="mx-2 sm:ml-14 sm:mr-4 mb-3 rounded-2xl bg-aurea-ivory border border-aurea-champagne/70 p-4 space-y-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-aurea-navy">
        <Calculator className="w-4 h-4 text-cobre-700" aria-hidden="true" />
        Así llegamos a ≈ {formatoCantidad(sugerida, u)} de {linea.insumo.toLowerCase()}
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {celda('', 'Lo que usarás', formatoCantidad(linea.consumo_previsto, u), 'según lo que esperamos vender')}
        {conReserva || linea.estado !== 'pendiente'
          ? celda('+', 'Reserva', formatoCantidad(linea.margen_seguridad, u), 'por si hay un día de mucho movimiento')
          : celda('+', 'Reserva', 'Sin incluir', 'la apagaste arriba')}
        {celda('−', 'Lo que tienes', formatoCantidad(linea.stock_al_calcular, u), 'en tu almacén hoy')}
        {celda('=', 'Comprar', formatoCantidad(sugerida, u), 'redondeado hacia arriba', true)}
      </div>
    </div>
  );
}

/** Un insumo de la lista: se elige, se ajusta su cantidad o se descarta; nada se guarda hasta registrar la compra. */
export const FilaInsumo: React.FC<FilaInsumoProps> = ({ linea, cobertura, conReserva = true, elegida, cantidadTexto, descartada, onElegir, onCambiarCantidad, onDescartar, onDeshacer }) => {
  const [verCalculo, setVerCalculo] = useState(false);
  const idDetalle = useId();
  const idCantidad = useId();
  const u = linea.unidad_medida;
  const decidida = linea.estado !== 'pendiente';
  const sugerida = sugeridaVigente(linea, conReserva);
  const nada = !decidida && sugerida <= 0;
  // Con la reserva sí había que comprar; sin ella, lo que tienes alcanza
  const nadaPorReserva = nada && !conReserva && linea.cantidad_sugerida > 0;
  const editable = !decidida && !nada && !descartada;
  const leida = cantidadTexto === undefined ? sugerida : leerCantidad(cantidadTexto);
  const invalida = editable && leida === null;
  const cambiada = editable && leida !== null && leida !== sugerida;
  const cantidad = decidida ? cantidadAComprar(linea) : (leida ?? 0);
  const precio = linea.proveedor?.precio ?? 0;

  const estado = decidida ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-estado-ok-800">
      {linea.estado !== 'descartada' && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
      {textoEstado(linea)}
    </span>
  ) : descartada ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-aurea-navy/70">
      <Ban className="w-3.5 h-3.5" aria-hidden="true" />
      No lo necesitas esta semana
    </span>
  ) : (
    <span className={cn('text-xs font-semibold', TONO[linea.prioridad].texto)}>{textoPrioridad(linea, cobertura, conReserva)}</span>
  );

  const casilla = nada || decidida || descartada ? (
    <span className="inline-flex items-center justify-center min-h-tactil min-w-tactil" aria-hidden="true">
      {decidida && linea.estado !== 'descartada' && <CheckCircle2 className="w-5 h-5 text-estado-ok-600" />}
    </span>
  ) : (
    <label className="inline-flex items-center justify-center min-h-tactil min-w-tactil cursor-pointer">
      <span className="sr-only">Elegir {linea.insumo}</span>
      <input
        type="checkbox"
        checked={elegida}
        onChange={(e) => onElegir(linea, e.target.checked)}
        className="w-5 h-5 rounded accent-aurea-navy cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper focus-visible:ring-offset-2"
      />
    </label>
  );

  return (
    <li
      className={cn(
        'list-none',
        descartada ? 'bg-aurea-ivory/60 opacity-80' : cambiada ? 'bg-estado-alerta-50' : elegida && editable ? 'bg-champan-100/40' : 'bg-white'
      )}
    >
      <div className="pl-2 pr-3 py-3 grid items-center gap-x-4 gap-y-2 grid-cols-[2.75rem_minmax(0,1fr)] lg:grid-cols-[2.75rem_minmax(0,1.2fr)_minmax(0,1fr)_14rem_9.5rem]">
        {casilla}
        <div className="min-w-0">
          <p className={cn('font-semibold leading-snug text-aurea-navy', descartada && 'line-through decoration-aurea-navy/30')}>{linea.insumo}</p>
          <div className="mt-0.5">{estado}</div>
        </div>

        <div className="col-start-2 lg:col-start-auto min-w-0">
          {descartada ? null : <Cobertura linea={linea} conReserva={conReserva} abierto={verCalculo} idDetalle={idDetalle} onAlternar={nada || decidida || linea.consumo_previsto + reservaVigente(linea, conReserva) <= 0 ? undefined : () => setVerCalculo((v) => !v)} />}
        </div>

        <div className="col-start-2 lg:col-start-auto min-w-0">
          {nadaPorReserva ? (
            <div>
              <p className="text-sm font-semibold text-aurea-navy">Ya no hace falta comprar</p>
              <p className="text-xs text-aurea-navy/60">Sin la reserva, lo que tienes alcanza.</p>
            </div>
          ) : nada ? (
            <p className="text-sm text-aurea-navy/60">Nada que comprar</p>
          ) : decidida || descartada ? (
            <p className={cn('text-sm font-semibold tabular-nums text-aurea-navy', descartada && 'text-aurea-navy/50 line-through')}>
              {formatoCantidad(decidida ? cantidad : sugerida, u)}
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor={idCantidad}>Cantidad de {linea.insumo}</label>
                <input
                  id={idCantidad}
                  type="text"
                  inputMode="decimal"
                  value={cantidadTexto ?? String(sugerida)}
                  onChange={(e) => onCambiarCantidad(linea, e.target.value)}
                  aria-invalid={invalida || undefined}
                  className={cn(
                    'w-24 min-h-tactil px-3 rounded-xl border bg-white text-right text-base font-semibold text-aurea-navy tabular-nums focus:outline-none focus:ring-2 focus:ring-aurea-copper',
                    invalida ? 'border-estado-error-500' : cambiada ? 'border-estado-alerta-500' : 'border-aurea-champagne'
                  )}
                />
                <span className="text-sm text-aurea-navy/70">{nombreUnidad(u, leida ?? sugerida)}</span>
              </div>
              {invalida && (
                <p role="alert" className="text-xs font-semibold text-estado-error-700">Escribe un número mayor o igual a 0 (con 0 se descarta).</p>
              )}
              {cambiada && (
                <p className="text-xs font-semibold text-estado-alerta-800">Cambiada por ti · sugerimos {formatoCantidad(sugerida, u)}</p>
              )}
            </div>
          )}
        </div>

        <div className="col-start-2 lg:col-start-auto flex lg:flex-col items-center lg:items-end justify-between gap-1">
          {nada ? (
            <span className="text-aurea-navy/40" aria-hidden="true">—</span>
          ) : descartada ? (
            <Button variant="ghost" size="sm" onClick={() => onDeshacer(linea)} leftIcon={<Undo2 className="w-4 h-4" aria-hidden="true" />} aria-label={`Deshacer: ${linea.insumo}`}>
              Deshacer
            </Button>
          ) : (
            <>
              <div className="text-left lg:text-right">
                <p className={cn('font-bold tabular-nums whitespace-nowrap text-aurea-navy')}>
                  {linea.proveedor ? `≈ ${formatoSoles(precio * cantidad)}` : 'Sin precio'}
                </p>
                {linea.proveedor && <p className="text-xs text-aurea-navy/60 whitespace-nowrap">último {formatoSoles(precio)} c/u</p>}
              </div>
              {editable && (
                <button
                  type="button"
                  onClick={() => onDescartar(linea)}
                  className="inline-flex items-center gap-1.5 min-h-tactil px-2 -mr-2 text-xs font-semibold text-aurea-navy/70 hover:text-estado-error-700 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper"
                >
                  <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                  No lo necesito<span className="sr-only"> esta semana: {linea.insumo}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {verCalculo && !descartada && <Desglose linea={linea} conReserva={conReserva} id={idDetalle} />}
    </li>
  );
};
