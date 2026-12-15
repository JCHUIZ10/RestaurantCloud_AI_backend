import React from 'react';
import { Check, OctagonAlert, RefreshCw, Send } from 'lucide-react';
import { ConflictoStockDTO } from '@/types/mozo';
import { Button, Modal } from '@/components/ui';
import { cn } from '@/shared/utils';

interface ModalConflictoStockProps {
  abierto: boolean;
  conflicto: ConflictoStockDTO | null;
  onCerrar: () => void;
  onQuitarYEnviarRestantes: (productoId: string) => void;
  onAjustarYEnviar: (productoId: string, cantidadMaxima: number) => void;
  onVolverACatalogo: () => void;
}

const Opcion: React.FC<{
  principal?: boolean;
  icono: React.ReactNode;
  titulo: string;
  detalle: string;
  onClick: () => void;
}> = ({ principal, icono, titulo, detalle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'w-full text-left rounded-xl px-4 py-3 min-h-tactil flex items-start gap-3 transition-colors',
      principal
        ? 'bg-estado-ok-600 text-white hover:bg-estado-ok-700 shadow-sm'
        : 'bg-white text-aurea-navy border border-aurea-champagne hover:bg-aurea-champagne/25'
    )}
  >
    <span className="mt-0.5 shrink-0">{icono}</span>
    <span>
      <span className="block text-sm font-semibold">{titulo}</span>
      <span className={cn('block text-sm font-normal', principal ? 'text-estado-ok-100' : 'text-aurea-navy/70')}>{detalle}</span>
    </span>
  </button>
);

export const ModalConflictoStock: React.FC<ModalConflictoStockProps> = ({
  abierto,
  conflicto,
  onCerrar,
  onQuitarYEnviarRestantes,
  onAjustarYEnviar,
  onVolverACatalogo,
}) => {
  if (!conflicto) return null;

  const esStockInsuficiente = conflicto.codigo === 'ERR_STOCK_INSUFICIENTE';
  const disponibles = conflicto.raciones_disponibles ?? 0;
  const puedeAjustar = esStockInsuficiente && disponibles > 0;

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={`${esStockInsuficiente ? 'Stock insuficiente' : 'Plato agotado'}: ${conflicto.producto_nombre}`}
      descripcion={
        esStockInsuficiente
          ? `Pides ${conflicto.cantidad_solicitada ?? '?'} · Quedan ${disponibles}`
          : 'Se agotó mientras armabas la comanda'
      }
      icono={OctagonAlert}
      tono="error"
      tamano="md"
      pie={
        <Button variant="ghost" onClick={onCerrar}>
          Cerrar y mantener la comanda
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="text-sm text-aurea-navy/80">
          {conflicto.mensaje}
          {conflicto.insumo_critico && (
            <>
              {' '}Falta: <strong className="text-aurea-navy">{conflicto.insumo_critico}</strong>.
            </>
          )}
        </div>

        <p className="text-sm font-semibold text-aurea-navy">¿Cómo lo resuelves con la mesa?</p>

        <div className="flex flex-col gap-2">
          {puedeAjustar && (
            <Opcion
              principal
              icono={<Check className="w-5 h-5" aria-hidden="true" />}
              titulo={`Ajustar a ${disponibles} ${disponibles === 1 ? 'unidad' : 'unidades'} y enviar`}
              detalle="Se envía lo que sí hay y el resto de la comanda sin cambios."
              onClick={() => onAjustarYEnviar(conflicto.producto_id, disponibles)}
            />
          )}
          <Opcion
            principal={!puedeAjustar}
            icono={<Send className="w-5 h-5" aria-hidden="true" />}
            titulo={`Quitar ${conflicto.producto_nombre} y enviar el resto`}
            detalle="La mesa recibe sus otros platos sin esperar."
            onClick={() => onQuitarYEnviarRestantes(conflicto.producto_id)}
          />
          <Opcion
            icono={<RefreshCw className="w-5 h-5" aria-hidden="true" />}
            titulo="Volver a la carta y ofrecer otro plato"
            detalle="Los demás platos se quedan en la comanda."
            onClick={onVolverACatalogo}
          />
        </div>
      </div>
    </Modal>
  );
};
