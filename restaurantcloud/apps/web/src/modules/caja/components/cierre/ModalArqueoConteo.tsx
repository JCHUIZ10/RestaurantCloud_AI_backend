import React, { useState, useEffect, useId, useRef } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, Info, Lock, Smartphone } from 'lucide-react';
import { Button, EstadoBadge, Modal } from '@/components/ui';
import { BalancePreArqueoDTO, CerrarCajaRequest } from '@/types/caja';
import { cn, formatPEN } from '@/shared/utils';
import { esMedioVisible } from '../../utils/mediosVisibles';

interface ModalArqueoConteoProps {
  isOpen: boolean;
  balance: BalancePreArqueoDTO;
  onClose: () => void;
  onConfirmarCierre: (req: CerrarCajaRequest) => Promise<void>;
  isSubmitting?: boolean;
}

const ID_FORMULARIO = 'formulario-arqueo-conteo';

const Linea: React.FC<{ texto: string; valor: string; clase?: string }> = ({ texto, valor, clase }) => (
  <div className={cn('flex justify-between gap-3 py-2 text-sm', clase)}>
    <span>{texto}</span>
    <span className="tabular-nums font-semibold whitespace-nowrap">{valor}</span>
  </div>
);

const FilaMedio: React.FC<{ icono: React.ReactNode; nombre: string; monto: number; capsula: string }> = ({
  icono,
  nombre,
  monto,
  capsula,
}) => (
  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-aurea-champagne p-3">
    <span className={cn('w-9 h-9 shrink-0 rounded-lg grid place-items-center', capsula)} aria-hidden="true">
      {icono}
    </span>
    <span className="text-sm font-semibold mr-auto">{nombre}</span>
    <span className="font-bold tabular-nums">{formatPEN(monto)}</span>
    <EstadoBadge tono="neutro">Registrado en sistema</EstadoBadge>
  </div>
);

export const ModalArqueoConteo: React.FC<ModalArqueoConteoProps> = ({
  isOpen,
  balance,
  onClose,
  onConfirmarCierre,
  isSubmitting = false,
}) => {
  const idContado = useId();
  const idJustificacion = useId();
  const idNotas = useId();

  // El campo nace autorrellenado con el esperado vigente para que el cajero detecte de inmediato
  // cualquier diferencia. La página monta este modal solo al abrirlo, así que el valor es siempre fresco.
  const [montoContado, setMontoContado] = useState<string>(
    balance.efectivo_esperado.toFixed(2)
  );
  const [montoEditado, setMontoEditado] = useState<boolean>(false);
  const esperadoInicialRef = useRef<number>(balance.efectivo_esperado);
  const [comentarioDiscrepancia, setComentarioDiscrepancia] = useState<string>('');
  const [notasCierre, setNotasCierre] = useState<string>(
    `Turno entregado sin novedades. Fondo S/ ${balance.monto_apertura.toFixed(2)} listo en gaveta.`
  );

  // Si el esperado cambia con el modal abierto (cobros nuevos), el campo lo sigue mientras el cajero
  // no lo haya tocado; si ya escribió, se respeta su dato y solo se recalcula la discrepancia.
  useEffect(() => {
    if (!montoEditado) {
      setMontoContado(balance.efectivo_esperado.toFixed(2));
    }
  }, [balance.efectivo_esperado, montoEditado]);

  // Atajo F9: confirma el cierre. Usa requestSubmit para pasar por la misma validación que el botón.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const montoNumero = parseFloat(montoContado) || 0;
  const montoValido = montoContado.trim() !== '' && !isNaN(parseFloat(montoContado)) && parseFloat(montoContado) >= 0;
  const esperado = balance.efectivo_esperado;
  const mostrarTarjetas = esMedioVisible(balance.medios_visibles, 'tarjeta');
  const mostrarBilleteras = esMedioVisible(balance.medios_visibles, 'billetera_digital');
  const esperadoCambio = Math.abs(esperado - esperadoInicialRef.current) > 0.001;
  const discrepancia = Math.round((montoNumero - esperado) * 100) / 100;
  const tieneDiscrepancia = Math.abs(discrepancia) > 0.001;
  const esFaltante = discrepancia < 0;

  // Validación de justificación obligatoria si hay discrepancia (mínimo 10 caracteres)
  const comentarioValido = !tieneDiscrepancia || comentarioDiscrepancia.trim().length >= 10;
  const caracteresFaltantes = Math.max(0, 10 - comentarioDiscrepancia.trim().length);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!montoValido) return;
    if (!comentarioValido) return;

    onConfirmarCierre({
      monto_real_fisico: montoNumero,
      comentario_discrepancia: tieneDiscrepancia ? comentarioDiscrepancia.trim() : undefined,
      notas_cierre: notasCierre.trim() || undefined,
    });
  };

  const gastos = balance.egresos_gasto_caja ?? 0;
  const compras = balance.egresos_compra_caja ?? 0;

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!isSubmitting}
      tamano="xl"
      cabeceraMarina
      icono={Lock}
      etiqueta="Cierre formal Z"
      titulo={`Arqueo de efectivo · Turno #${String(balance.turno_correlativo).padStart(3, '0')}`}
      descripcion={`Responsable: ${balance.cajero_nombre}`}
      pie={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancelar y volver al balance
          </Button>
          <Button
            type="submit"
            form={ID_FORMULARIO}
            size="lg"
            loading={isSubmitting}
            disabled={isSubmitting || !comentarioValido || !montoValido}
            leftIcon={!isSubmitting ? <Lock className="w-4 h-4" aria-hidden="true" /> : undefined}
          >
            {isSubmitting ? 'Cerrando el turno…' : 'Cerrar turno definitivamente'}
            {!isSubmitting && (
              <kbd className="hidden lg:inline text-xs font-sans rounded bg-white/15 px-1.5">F9</kbd>
            )}
          </Button>
        </>
      }
    >
      <form id={ID_FORMULARIO} ref={formRef} onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Lo que el sistema espera encontrar en la gaveta */}
          <div className="space-y-4">
            <section className="rounded-xl border border-aurea-champagne p-4" aria-label="Efectivo esperado según el sistema">
              <h3 className="text-xs font-bold uppercase tracking-wide mb-1">Efectivo esperado según el sistema</h3>
              <div className="divide-y divide-cobre-200">
                <Linea texto="Fondo de apertura" valor={formatPEN(balance.monto_apertura)} />
                <Linea texto="+ Ventas en efectivo" valor={formatPEN(balance.ingresos_efectivo)} clase="text-estado-ok-700" />
                <Linea
                  texto="− Devoluciones / notas de crédito"
                  valor={formatPEN(balance.egresos_devolucion_nc)}
                  clase="text-estado-error-700"
                />
                {gastos > 0 && (
                  <Linea texto="− Gastos pagados con efectivo de caja" valor={formatPEN(gastos)} clase="text-estado-error-700" />
                )}
                {compras > 0 && (
                  <Linea
                    texto="− Compras de insumos pagadas con efectivo de caja"
                    valor={formatPEN(compras)}
                    clase="text-estado-error-700"
                  />
                )}
              </div>
              <div className="rounded-xl bg-aurea-navy text-aurea-ivory p-3 mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-aurea-champagne">
                  Efectivo objetivo en gaveta
                </span>
                <span className="font-serif font-bold text-3xl tabular-nums">{formatPEN(esperado)}</span>
              </div>
            </section>

            {/* Conciliación de medios electrónicos: solo los medios activos o con cobros en el turno */}
            {(mostrarTarjetas || mostrarBilleteras) && (
              <section className="rounded-xl border border-aurea-champagne p-4 space-y-2" aria-label="Medios electrónicos">
                <h3 className="text-xs font-bold uppercase tracking-wide">Medios electrónicos</h3>
                {mostrarTarjetas && (
                  <FilaMedio
                    icono={<CreditCard className="w-4 h-4" />}
                    nombre={`Tarjetas POS${balance.operador_tarjeta ? ` (${balance.operador_tarjeta})` : ''}`}
                    monto={balance.tarjetas_pos_total}
                    capsula="bg-cobre-100 text-cobre-700"
                  />
                )}
                {mostrarBilleteras && (
                  <FilaMedio
                    icono={<Smartphone className="w-4 h-4" />}
                    nombre="Yape / Plin"
                    monto={balance.billeteras_total}
                    capsula="bg-estado-info-100 text-estado-info-700"
                  />
                )}
              </section>
            )}
          </div>

          {/* Conteo real, diferencia y notas */}
          <div className="space-y-4">
            <div>
              <label htmlFor={idContado} className="block text-sm font-semibold mb-1.5">
                Efectivo contado en la gaveta <span className="text-estado-error-700">*</span>
              </label>
              <div
                className={cn(
                  'rounded-xl border-2 px-4 py-3 flex items-baseline justify-center gap-2 bg-white focus-within:ring-2 focus-within:ring-aurea-copper/30',
                  tieneDiscrepancia
                    ? esFaltante
                      ? 'border-estado-error-400'
                      : 'border-estado-alerta-400'
                    : 'border-aurea-copper'
                )}
              >
                <span className="text-xl text-aurea-navy/70" aria-hidden="true">S/</span>
                <input
                  id={idContado}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={montoContado}
                  onChange={(e) => {
                    setMontoEditado(true);
                    setMontoContado(e.target.value);
                  }}
                  placeholder="0.00"
                  className="w-full min-w-0 max-w-[14rem] text-center font-serif font-bold text-4xl sm:text-5xl tabular-nums bg-transparent text-aurea-navy focus-visible:outline-none focus-visible:shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  required
                  autoFocus
                />
              </div>
            </div>

            {esperadoCambio && (
              <div
                role="status"
                className="rounded-xl bg-estado-info-100 text-estado-info-800 p-3 text-xs flex items-start gap-2"
              >
                <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  El efectivo esperado se actualizó a <strong>{formatPEN(esperado)}</strong> (al abrir el arqueo era{' '}
                  {formatPEN(esperadoInicialRef.current)}).
                  {montoEditado ? ' Revise el monto contado.' : ' El monto se ajustó automáticamente.'}
                </span>
              </div>
            )}

            {/* Estado de la diferencia: se recalcula al escribir */}
            {!tieneDiscrepancia ? (
              <div
                role="status"
                className="rounded-xl border border-estado-ok-200 bg-estado-ok-50 text-estado-ok-800 p-3 flex flex-wrap items-center gap-3"
              >
                <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                <div className="mr-auto min-w-0">
                  <p className="font-bold text-sm">Caja cuadrada</p>
                  <p className="text-xs">
                    Esperado {formatPEN(esperado)} · contado {formatPEN(montoNumero)}
                  </p>
                </div>
                <p className="font-serif font-bold text-3xl tabular-nums">{formatPEN(0)}</p>
              </div>
            ) : (
              <div
                role="status"
                className={cn(
                  'rounded-xl border p-3 space-y-3',
                  esFaltante
                    ? 'border-estado-error-200 bg-estado-error-50 text-estado-error-800'
                    : 'border-estado-alerta-200 bg-estado-alerta-50 text-estado-alerta-800'
                )}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <div className="mr-auto min-w-0">
                    <p className="font-bold text-sm">{esFaltante ? 'Faltante de efectivo' : 'Sobrante de efectivo'}</p>
                    <p className="text-xs">
                      Esperado {formatPEN(esperado)} · contado {formatPEN(montoNumero)}
                    </p>
                  </div>
                  <p className="font-serif font-bold text-3xl tabular-nums">
                    {esFaltante ? '−' : '+'} {formatPEN(Math.abs(discrepancia))}
                  </p>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label htmlFor={idJustificacion} className="text-sm font-semibold">
                      Justificación obligatoria <span aria-hidden="true">*</span>
                    </label>
                    <EstadoBadge tono={comentarioValido ? 'ok' : esFaltante ? 'error' : 'alerta'} className="bg-white">
                      {comentarioValido ? 'Justificación suficiente' : `Faltan ${caracteresFaltantes} caracteres`}
                    </EstadoBadge>
                  </div>
                  <textarea
                    id={idJustificacion}
                    rows={3}
                    value={comentarioDiscrepancia}
                    onChange={(e) => setComentarioDiscrepancia(e.target.value)}
                    placeholder="Ej. Cambio entregado de más en la mesa 2, comprobado al contar."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-current/30 bg-white text-aurea-navy focus:outline-none focus:ring-2 focus:ring-aurea-copper/40 resize-none"
                    required={tieneDiscrepancia}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor={idNotas} className="block text-sm font-semibold mb-1.5">
                Notas de entrega de turno <span className="font-normal text-aurea-navy/70">(opcional)</span>
              </label>
              <input
                id={idNotas}
                type="text"
                value={notasCierre}
                onChange={(e) => setNotasCierre(e.target.value)}
                placeholder="Ej. Turno entregado sin novedades."
                className="w-full min-h-11 px-3 text-sm rounded-xl border border-aurea-champagne bg-white focus:outline-none focus:border-aurea-copper focus:ring-2 focus:ring-aurea-copper/30"
              />
              <p className="text-xs text-aurea-navy/70 mt-1">
                Quedan en el Reporte Z y la administración puede consultarlas.
              </p>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
};
