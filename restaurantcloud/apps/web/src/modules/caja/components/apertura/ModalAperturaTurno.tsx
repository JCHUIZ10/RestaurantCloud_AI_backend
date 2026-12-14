import React, { useState } from 'react';
import { Check, Info, LogOut, RotateCcw, User, Wallet } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { Button, Modal } from '@/components/ui';
import { cn } from '@/shared/utils';

interface ModalAperturaTurnoProps {
  isOpen: boolean;
  correlativoProyectado: number;
  sedeNombre?: string;
  onConfirmarApertura: (monto: number, notas?: string) => Promise<void>;
  onCerrarSesion: () => void;
  isSubmitting?: boolean;
}

const ID_FORMULARIO = 'form-apertura-turno';

export const ModalAperturaTurno: React.FC<ModalAperturaTurnoProps> = ({
  isOpen,
  correlativoProyectado,
  sedeNombre,
  onConfirmarApertura,
  onCerrarSesion,
  isSubmitting = false,
}) => {
  const usuario = useAuthStore((s) => s.usuario);

  const [monto, setMonto] = useState<string>('0.00');
  const [notas, setNotas] = useState<string>('');
  const [errorMonto, setErrorMonto] = useState<string | null>(null);

  const montoNumero = parseFloat(monto) || 0;

  const handleChipIncrement = (delta: number) => {
    const nuevo = Math.max(0, Math.round((montoNumero + delta) * 100) / 100);
    setMonto(nuevo.toFixed(2));
    setErrorMonto(null);
  };

  const handleMontoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setMonto(val);
    const num = parseFloat(val);
    if (isNaN(num) || num < 0) {
      setErrorMonto('El monto inicial no puede ser negativo ni vacío');
    } else {
      setErrorMonto(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalNum = parseFloat(monto);
    if (isNaN(finalNum) || finalNum < 0) {
      setErrorMonto('Ingresa un monto inicial válido (S/ 0.00 o mayor)');
      return;
    }
    onConfirmarApertura(finalNum, notas);
  };

  const fechaHora = new Date().toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <Modal
      abierto={isOpen}
      // No se puede descartar: sin turno abierto la caja no opera
      onCerrar={() => undefined}
      cerrable={false}
      icono={Wallet}
      etiqueta={`Turno #${String(correlativoProyectado).padStart(3, '0')}`}
      titulo="Abrir turno de caja"
      descripcion={sedeNombre}
      pie={
        <>
          <Button
            variant="outline"
            onClick={onCerrarSesion}
            disabled={isSubmitting}
            leftIcon={<LogOut className="w-4 h-4" aria-hidden="true" />}
          >
            Cerrar sesión
          </Button>
          <Button
            type="submit"
            form={ID_FORMULARIO}
            loading={isSubmitting}
            leftIcon={<Check className="w-4 h-4" aria-hidden="true" />}
          >
            {isSubmitting ? 'Abriendo turno...' : 'Abrir turno'}
          </Button>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="flex flex-wrap justify-between gap-2 text-sm text-aurea-navy/70">
          <span className="inline-flex items-center gap-2">
            {usuario?.nombre && (
              <>
                <User className="w-4 h-4" aria-hidden="true" />
                {usuario.nombre}
              </>
            )}
          </span>
          <span className="tabular-nums">{fechaHora}</span>
        </p>

        <div>
          <label htmlFor="monto-apertura" className="block text-sm font-semibold mb-1.5">
            Efectivo inicial en gaveta
          </label>
          <div
            className={cn(
              'flex items-baseline gap-2 rounded-xl border-2 px-4 py-2 focus-within:ring-2 focus-within:ring-aurea-copper/40',
              errorMonto ? 'border-estado-error-400' : 'border-aurea-copper'
            )}
          >
            <span className="text-xl">S/</span>
            <input
              id="monto-apertura"
              type="number"
              inputMode="decimal"
              step="0.50"
              min="0"
              value={monto}
              onChange={handleMontoChange}
              placeholder="0.00"
              aria-invalid={errorMonto ? true : undefined}
              aria-describedby={errorMonto ? 'error-monto-apertura' : undefined}
              className="w-full min-w-0 bg-transparent font-serif font-bold text-4xl tabular-nums focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
              required
              autoFocus
            />
          </div>
          {errorMonto && (
            <p id="error-monto-apertura" className="mt-1 text-sm text-estado-error-700">
              {errorMonto}
            </p>
          )}

          <div className="mt-2 grid grid-cols-4 gap-2">
            {[50, 100, 200].map((inc) => (
              <Button key={inc} variant="outline" className="px-2" onClick={() => handleChipIncrement(inc)}>
                + {inc}
              </Button>
            ))}
            <Button
              variant="ghost"
              className="px-2"
              onClick={() => {
                setMonto('0.00');
                setErrorMonto(null);
              }}
              leftIcon={<RotateCcw className="w-4 h-4" aria-hidden="true" />}
            >
              Borrar
            </Button>
          </div>
        </div>

        <div>
          <label htmlFor="notas-apertura" className="block text-sm font-semibold mb-1.5">
            Observaciones <span className="font-normal text-aurea-navy/70">(opcional)</span>
          </label>
          <textarea
            id="notas-apertura"
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej. Fondo recibido en sobre cerrado"
            className="w-full px-3 py-2 text-base md:text-sm rounded-xl border border-aurea-champagne bg-white resize-none focus:outline-none focus:border-aurea-copper"
          />
        </div>

        <p className="rounded-xl bg-champan-100 p-3 text-sm flex gap-2">
          <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          Solo puede haber un turno de caja abierto por sede.
        </p>
      </form>
    </Modal>
  );
};
