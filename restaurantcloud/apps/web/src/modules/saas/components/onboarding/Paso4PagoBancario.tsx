import React from 'react';
import { ShieldCheck, CheckCircle2, ArrowLeft, AlertCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { OrigenPagoSaaS } from '@/types/saasTenants';
import { cn, hoyLocalStr } from '@/shared/utils';
import {
  esFechaOperacionValida,
  MIN_NOTA_ADMINISTRATIVA,
  MIN_NUMERO_OPERACION,
  validarPaso4,
} from './validacionPasos';
import { PanelPaso } from './PanelPaso';
import { AYUDA, BORDE, BORDE_ERROR, CAMPO, ERROR_CAMPO, ETIQUETA } from './estilos';

interface Paso4PagoBancarioProps {
  montoCobrado: number;
  /** Precio de lista del plan y ciclo elegidos (null si el catálogo no está disponible) */
  montoSugerido: number | null;
  origenPago: OrigenPagoSaaS;
  numeroOperacion: string;
  fechaOperacion: string;
  notaAdministrativa: string;
  propietarioNombre: string;
  cargando: boolean;
  onChange: (fields: {
    montoCobrado?: number;
    origenPago?: OrigenPagoSaaS;
    numeroOperacion?: string;
    fechaOperacion?: string;
    notaAdministrativa?: string;
  }) => void;
  onAnterior: () => void;
  onSubmit: () => Promise<void>;
}

export const Paso4PagoBancario: React.FC<Paso4PagoBancarioProps> = ({
  montoCobrado,
  montoSugerido,
  origenPago,
  numeroOperacion,
  fechaOperacion,
  notaAdministrativa,
  propietarioNombre,
  cargando,
  onChange,
  onAnterior,
  onSubmit,
}) => {
  const hoy = hoyLocalStr();
  const fechaOperacionValida = esFechaOperacionValida(fechaOperacion);
  const esValido = validarPaso4({
    monto_cobrado_pen: montoCobrado,
    numero_operacion: numeroOperacion,
    fecha_operacion: fechaOperacion,
    nota_administrativa: notaAdministrativa,
  });

  return (
    <PanelPaso
      icono={ShieldCheck}
      titulo="Pago verificado"
      descripcion="El registro no se podrá editar después."
      pie={
        <>
          <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} disabled={cargando} onClick={onAnterior}>
            Plan
          </Button>
          <Button disabled={!esValido} loading={cargando} onClick={onSubmit}>
            {cargando ? 'Registrando alta y pago…' : (
              <>
                Confirmar pago y activar empresa
                <CheckCircle2 className="hidden sm:block w-4 h-4 shrink-0 text-aurea-copper" aria-hidden="true" />
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="alta-monto" className={ETIQUETA}>Monto cobrado</label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-aurea-navy/70 pointer-events-none">S/</span>
            <input
              id="alta-monto"
              type="number"
              step="0.01"
              min="1"
              value={montoCobrado}
              onChange={(e) => onChange({ montoCobrado: parseFloat(e.target.value) || 0 })}
              className={cn(CAMPO, 'pl-10 font-mono font-bold', montoCobrado > 0 ? BORDE : BORDE_ERROR)}
            />
          </div>
          {montoCobrado <= 0 && (
            <p className={ERROR_CAMPO}>
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              El monto debe ser mayor a cero.
            </p>
          )}
          {montoSugerido !== null && montoCobrado > 0 && montoCobrado !== montoSugerido && (
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-estado-alerta-800">
              Difiere del precio del plan: S/ {montoSugerido.toLocaleString('es-PE', { minimumFractionDigits: 2 })}.
              <button
                type="button"
                onClick={() => onChange({ montoCobrado: montoSugerido })}
                className="underline underline-offset-2 text-aurea-navy hover:text-cobre-600 cursor-pointer"
              >
                Usar sugerido
              </button>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="alta-medio" className={ETIQUETA}>Medio de pago</label>
          <select
            id="alta-medio"
            value={origenPago}
            onChange={(e) => onChange({ origenPago: e.target.value as OrigenPagoSaaS })}
            className={cn(CAMPO, BORDE, 'font-semibold cursor-pointer')}
          >
            <option value="transferencia_bancaria">Transferencia bancaria BCP</option>
            <option value="deposito_bancario">Depósito en cuenta BBVA / Interbank</option>
            <option value="yape_empresa">Yape Empresa</option>
            <option value="efectivo">Efectivo en oficina</option>
          </select>
        </div>

        <div>
          <label htmlFor="alta-operacion" className={ETIQUETA}>N.º de operación</label>
          <input
            id="alta-operacion"
            type="text"
            value={numeroOperacion}
            onChange={(e) => onChange({ numeroOperacion: e.target.value })}
            placeholder="ej. OP-90481239"
            className={cn(CAMPO, BORDE, 'font-mono font-bold')}
          />
          <p className={AYUDA}>El de la constancia bancaria (mínimo {MIN_NUMERO_OPERACION} caracteres)</p>
        </div>

        <div>
          <label htmlFor="alta-fecha-operacion" className={ETIQUETA}>Fecha de la operación</label>
          <input
            id="alta-fecha-operacion"
            type="date"
            value={fechaOperacion}
            max={hoy}
            onChange={(e) => onChange({ fechaOperacion: e.target.value })}
            aria-invalid={!fechaOperacionValida}
            className={cn(CAMPO, fechaOperacionValida ? BORDE : BORDE_ERROR)}
          />
          {!fechaOperacionValida && (
            <p className={ERROR_CAMPO}>
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {fechaOperacion
                ? 'La fecha de la operación no puede ser posterior a hoy.'
                : 'Indica la fecha en que se realizó la operación.'}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="alta-nota" className={ETIQUETA}>Nota de Tesorería</label>
          <textarea
            id="alta-nota"
            rows={2}
            value={notaAdministrativa}
            onChange={(e) => onChange({ notaAdministrativa: e.target.value })}
            placeholder="Quién confirmó el abono y con qué comprobante"
            className={cn(CAMPO, BORDE, 'py-2.5')}
          />
          <p className={AYUDA}>Mínimo {MIN_NOTA_ADMINISTRATIVA} caracteres. Se guarda junto al pago.</p>
        </div>
      </div>

      <p className="flex items-start gap-2.5 rounded-xl border-l-4 border-l-estado-alerta-500 bg-estado-alerta-50 px-4 py-3 text-sm text-estado-alerta-800">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          Revisa el monto y la operación: al confirmar, la empresa queda activada y se genera el enlace de
          activación para {propietarioNombre.trim() || 'el titular'}.
        </span>
      </p>
    </PanelPaso>
  );
};
