import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, ArrowLeft, AlertCircle, AlertTriangle, CalendarCheck, Gift, Check } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type { OrigenPagoSaaS, TipoAltaSaaS } from '@/types/saasTenants';
import { cn, hoyLocalStr } from '@/shared/utils';
import {
  esFechaOperacionValida,
  esFinDePruebaValido,
  MIN_NOTA_ADMINISTRATIVA,
  MIN_NUMERO_OPERACION,
  validarPaso4,
} from './validacionPasos';
import { diasHasta, fechaCorta, textoDias } from '../prueba';
import { PanelPaso } from './PanelPaso';
import { AYUDA, BORDE, BORDE_ERROR, CAMPO, ERROR_CAMPO, ETIQUETA } from './estilos';

const TIPOS_ALTA = [
  { valor: 'pagada', titulo: 'Pago verificado', detalle: 'La empresa ya pagó', icono: ShieldCheck },
  { valor: 'prueba', titulo: 'Prueba gratuita', detalle: 'Sin pago, por tiempo definido', icono: Gift },
] as const;

interface Paso4PagoBancarioProps {
  tipoAlta: TipoAltaSaaS;
  razonSocial: string;
  nombrePlan: string | null;
  /** Fin del periodo definido en el paso Plan: hasta ahí llega la prueba */
  fechaFinPeriodo: string;
  onIrAPlan: () => void;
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
    tipoAlta?: TipoAltaSaaS;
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
  tipoAlta,
  razonSocial,
  nombrePlan,
  fechaFinPeriodo,
  onIrAPlan,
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
  const [confirmando, setConfirmando] = useState(false);
  const esPrueba = tipoAlta === 'prueba';
  const finValido = esFinDePruebaValido(fechaFinPeriodo);
  const dias = textoDias(diasHasta(fechaFinPeriodo, hoy));
  const plan = nombrePlan ?? 'elegido';
  const esValido = validarPaso4({
    tipo_alta: tipoAlta,
    fecha_fin_periodo: fechaFinPeriodo,
    monto_cobrado_pen: montoCobrado,
    numero_operacion: numeroOperacion,
    fecha_operacion: fechaOperacion,
    nota_administrativa: notaAdministrativa,
  });

  return (
    <PanelPaso
      icono={esPrueba ? Gift : ShieldCheck}
      titulo="Activación de la cuenta"
      descripcion="Elige cómo accede la empresa."
      pie={
        <>
          <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} disabled={cargando} onClick={onAnterior}>
            Plan
          </Button>
          <Button disabled={!esValido} loading={cargando} onClick={esPrueba ? () => setConfirmando(true) : onSubmit}>
            {cargando ? (
              'Registrando alta…'
            ) : (
              <>
                {esPrueba ? 'Activar prueba gratuita' : 'Confirmar pago y activar empresa'}
                <CheckCircle2 className="hidden sm:block w-4 h-4 shrink-0 text-aurea-copper" aria-hidden="true" />
              </>
            )}
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className={ETIQUETA}>Tipo de alta</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TIPOS_ALTA.map(({ valor, titulo, detalle, icono: Icono }) => {
            const elegido = tipoAlta === valor;
            return (
              <label
                key={valor}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border-2 p-3 cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-aurea-copper/50',
                  elegido ? 'border-aurea-navy bg-champan-100/50 shadow-md' : 'border-aurea-champagne/70 bg-white hover:border-aurea-copper'
                )}
              >
                <input type="radio" name="alta-tipo" className="sr-only" checked={elegido} onChange={() => onChange({ tipoAlta: valor })} />
                <Icono className="w-5 h-5 shrink-0 text-cobre-500" aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-aurea-navy">{titulo}</span>
                  <span className="block text-xs text-aurea-navy/65">{detalle}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2', elegido ? 'border-aurea-navy' : 'border-aurea-champagne')}
                >
                  {elegido && <span className="size-2.5 rounded-full bg-aurea-navy" />}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {esPrueba ? (
        <>
          <div className={cn('flex items-start gap-3 rounded-2xl border-2 p-4', finValido ? 'border-aurea-copper bg-champan-100/50' : 'border-estado-error-500 bg-estado-error-50')}>
            <CalendarCheck className="w-6 h-6 shrink-0 text-cobre-600" aria-hidden="true" />
            <div className="min-w-0">
              {finValido ? (
                <>
                  <p className="font-serif text-xl text-aurea-navy">Acceso gratis por {dias}</p>
                  <p className="text-sm font-semibold text-aurea-navy">
                    Del {fechaCorta(hoy)} al {fechaCorta(fechaFinPeriodo)}, inclusive · Plan {plan}
                  </p>
                  <p className="mt-1 text-xs text-aurea-navy/65">
                    No se registra ningún pago. Al terminar ese día, el acceso se suspende solo.
                  </p>
                </>
              ) : (
                <p role="alert" className="text-sm font-semibold text-estado-error-700">
                  El periodo termina el {fechaCorta(fechaFinPeriodo)}. Para una prueba, la fecha de fin debe ser posterior a hoy.
                </p>
              )}
              <button type="button" onClick={onIrAPlan} className="mt-2 min-h-11 text-sm font-bold text-aurea-navy underline underline-offset-2 hover:text-cobre-600 cursor-pointer">
                Cambiar fechas en el paso Plan
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="alta-motivo" className={ETIQUETA}>Motivo de la prueba</label>
            <textarea
              id="alta-motivo"
              rows={2}
              value={notaAdministrativa}
              onChange={(e) => onChange({ notaAdministrativa: e.target.value })}
              placeholder="Por qué se concede y quién la acordó"
              className={cn(CAMPO, BORDE, 'py-2.5')}
            />
            <p className={AYUDA}>Obligatorio, mínimo {MIN_NOTA_ADMINISTRATIVA} caracteres. Se guarda en la ficha de la empresa.</p>
          </div>

          <Modal
            abierto={confirmando}
            onCerrar={() => setConfirmando(false)}
            titulo={`¿Activar prueba de ${dias}?`}
            icono={Gift}
            tono="alerta"
            tamano="sm"
            pie={
              <>
                <Button variant="outline" onClick={() => setConfirmando(false)}>Revisar</Button>
                <Button
                  onClick={() => {
                    setConfirmando(false);
                    void onSubmit();
                  }}
                >
                  Activar prueba
                  <Check className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
                </Button>
              </>
            }
          >
            <p className="text-sm text-aurea-navy">
              <strong>{razonSocial}</strong> tendrá el Plan {plan} sin pagar hasta el <strong>{fechaCorta(fechaFinPeriodo)}</strong>.
            </p>
            <p className="mt-3 rounded-xl border-l-4 border-l-estado-alerta-500 bg-estado-alerta-50 px-3 py-2 text-sm text-estado-alerta-800">
              El periodo es el que definiste en el paso Plan. Para una prueba más corta, cambia allí la fecha de fin.
            </p>
          </Modal>
        </>
      ) : (
        <>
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
        </>
      )}
    </PanelPaso>
  );
};
