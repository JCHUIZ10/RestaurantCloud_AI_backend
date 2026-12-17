import React, { useState } from 'react';
import {
  AlertTriangle,
  X,
  ArrowLeft,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Trash2,
} from 'lucide-react';
import { AnularPorQuiebreRequestDTO } from '@/types/mozo';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';

interface ModalAnulacionQuiebreProps {
  abierto: boolean;
  mesaNumero: string;
  comandaNumero: number | string;
  productoNombre: string;
  precioUnitario: number;
  subtotalActual: number;
  onVolver: () => void;
  onCerrar: () => void;
  onConfirmarAnulacion: (payload: AnularPorQuiebreRequestDTO) => Promise<void>;
}

export const ModalAnulacionQuiebre: React.FC<ModalAnulacionQuiebreProps> = ({
  abierto,
  mesaNumero,
  comandaNumero,
  productoNombre,
  precioUnitario,
  subtotalActual,
  onVolver,
  onCerrar,
  onConfirmarAnulacion,
}) => {
  const [notaAdicional, setNotaAdicional] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!abierto) return null;

  const nuevoSubtotal = Math.max(0, subtotalActual - precioUnitario);

  const handleConfirmar = async () => {
    try {
      setProcesando(true);
      setError(null);
      const motivoCompleto = notaAdicional.trim()
        ? `Quiebre de stock en cocina: ${notaAdicional.trim()}`
        : 'Quiebre de stock de insumo en cocina informado al comensal';

      await onConfirmarAnulacion({
        motivo_detalle: motivoCompleto,
      });
    } catch (err: unknown) {
      const msg = mensajeDeErrorApi(err, 'Error al anular plato.');
      setError(msg);
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-anulacion-quiebre-titulo"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-red-500/30 bg-slate-900 shadow-2xl shadow-red-950/30 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabecera */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-red-950/30 to-slate-900 px-3 py-3 sm:gap-3 sm:px-5">
          <button
            type="button"
            onClick={onVolver}
            aria-label="Volver a las opciones"
            title="Volver a las opciones"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-500 bg-slate-700 text-white transition-colors hover:bg-slate-600"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="mr-auto min-w-0">
            <h2 id="modal-anulacion-quiebre-titulo" className="truncate font-serif text-base font-bold text-slate-100 sm:text-lg">
              Anular plato por quiebre
            </h2>
            <p className="truncate text-xs text-slate-400">
              Mesa {mesaNumero} · Comanda #{comandaNumero}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Tarjeta de impacto en comanda */}
          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs text-slate-400">Plato a retirar:</span>
              <span className="text-xs font-bold text-slate-100">{productoNombre}</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Monto a descontar:</span>
              <span className="font-mono font-bold text-red-400">-S/ {precioUnitario.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
              <span className="text-slate-400">Recálculo de Subtotal:</span>
              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono">
                <span className="text-slate-500 line-through">S/ {subtotalActual.toFixed(2)}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span className="text-sm font-bold text-emerald-400">S/ {nuevoSubtotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Bloque de Auditoría y Control de Merma */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>Qué pasa al confirmar</span>
            </div>
            <ul className="list-inside list-disc space-y-1.5 text-xs text-slate-300">
              <li>
                <strong className="text-white">Sin costo para el comensal:</strong> la cuenta se recalcula de inmediato.
              </li>
              <li>
                <strong className="text-emerald-300">No cuenta como merma:</strong> el plato se anula por falta de insumo, no por un error del equipo.
              </li>
              <li>
                <strong className="text-white">Aviso automático:</strong> se avisa al administrador de la sede.
              </li>
            </ul>
          </div>

          {/* Nota opcional */}
          <div className="space-y-1.5">
            <label htmlFor="nota-anulacion-quiebre" className="text-xs font-medium text-slate-300">
              Nota o aclaración para el registro (opcional):
            </label>
            <input
              id="nota-anulacion-quiebre"
              type="text"
              placeholder="Ej: el comensal prefirió no pedir otro plato"
              value={notaAdicional}
              onChange={(e) => setNotaAdicional(e.target.value)}
              className="h-11 w-full px-3 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-red-400"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 flex items-center gap-2 text-red-300 text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Pie de modal */}
        <div className="border-t border-slate-800 bg-slate-950 p-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onVolver}
            className="h-11 px-4 rounded-xl border border-slate-500 bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold transition-colors"
          >
            Regresar
          </button>

          <button
            type="button"
            disabled={procesando}
            onClick={handleConfirmar}
            className={`inline-flex h-11 items-center gap-2 px-4 rounded-xl font-bold text-sm shadow-lg transition-all ${
              procesando
                ? 'bg-slate-700/60 text-slate-400 border border-slate-600 cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-500 text-white shadow-red-950/50 active:scale-95'
            }`}
          >
            {procesando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Anulando…</span>
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                <span>Confirmar anulación</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
