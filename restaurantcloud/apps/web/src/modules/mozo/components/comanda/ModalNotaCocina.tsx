import React, { useState, useEffect } from 'react';
import { Check, Info, MessageSquare } from 'lucide-react';
import { ItemPedidoBorrador } from '@/types/mozo';
import { Button, Modal } from '@/components/ui';

interface ModalNotaCocinaProps {
  item: ItemPedidoBorrador | null;
  abierto: boolean;
  onCerrar: () => void;
  onGuardarNota: (itemId: string, nota: string | null) => void;
}

export const ModalNotaCocina: React.FC<ModalNotaCocinaProps> = ({ item, abierto, onCerrar, onGuardarNota }) => {
  const [textoNota, setTextoNota] = useState<string>('');

  useEffect(() => {
    if (item) {
      setTextoNota(item.nota_cocina && item.nota_cocina.trim() !== '' ? item.nota_cocina : '');
    }
  }, [item, abierto]);

  if (!item) return null;

  // Sin texto no hay nota: se guarda como nula, igual que antes
  const handleGuardar = () => {
    onGuardarNota(item.id, textoNota.trim() ? textoNota.trim() : null);
    onCerrar();
  };

  const esDirecto = !item.requiere_preparacion;

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={esDirecto ? 'Indicación para el servicio' : 'Nota para cocina'}
      descripcion={`${item.nombre} · S/ ${item.precio_unitario.toFixed(2)}`}
      icono={MessageSquare}
      tamano="sm"
      pie={
        <>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button leftIcon={<Check className="w-4 h-4" aria-hidden="true" />} onClick={handleGuardar}>
            Guardar nota
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="nota-cocina" className="text-sm font-semibold text-aurea-navy">
          {esDirecto ? 'Indicación' : 'Indicación de preparación'}
        </label>
        <textarea
          id="nota-cocina"
          rows={4}
          maxLength={200}
          value={textoNota}
          onChange={(e) => setTextoNota(e.target.value)}
          placeholder="Ej: término 3/4, sin cebolla, salsa aparte"
          className="w-full p-3 rounded-xl text-base md:text-sm border border-aurea-champagne bg-white text-aurea-navy placeholder:text-aurea-navy/40 resize-none focus:outline-none focus:border-aurea-copper focus:ring-2 focus:ring-aurea-copper/30"
        />
        <div className="flex items-center justify-between text-xs text-aurea-navy/60">
          <span className="flex items-center gap-1">
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            {esDirecto ? 'Se mostrará al entregar el producto.' : 'La nota aparece en la pantalla de cocina.'}
          </span>
          <span className="tabular-nums">{textoNota.length} / 200</span>
        </div>
      </div>
    </Modal>
  );
};
