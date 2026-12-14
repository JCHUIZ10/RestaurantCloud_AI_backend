import React from 'react';
import { Check, Pencil, Send, X, type LucideIcon } from 'lucide-react';
import { Button, IconButton } from '@/components/ui';
import { cn } from '@/shared/utils';

interface FilaEnvioComprobanteProps {
  canal: string;
  icono: LucideIcon;
  tono: string;
  valor: string;
  editando: boolean;
  enviado: boolean;
  puedeEnviar: boolean;
  /** Campo de edición propio de cada canal */
  campo: React.ReactNode;
  onEditar: () => void;
  onGuardar: () => void;
  onCancelar: () => void;
  onEnviar: () => void;
}

/** Envío del comprobante por un canal: ver, corregir el dato y enviar. */
export const FilaEnvioComprobante: React.FC<FilaEnvioComprobanteProps> = ({
  canal,
  icono: Icono,
  tono,
  valor,
  editando,
  enviado,
  puedeEnviar,
  campo,
  onEditar,
  onGuardar,
  onCancelar,
  onEnviar,
}) => (
  <div className="rounded-xl border border-aurea-champagne p-3 flex flex-wrap items-center gap-3">
    <span className={cn('w-9 h-9 rounded-lg grid place-items-center shrink-0', tono)}>
      <Icono className="w-4 h-4" aria-hidden="true" />
    </span>
    {editando ? (
      <form
        className="flex-1 flex items-center gap-2 min-w-0"
        onSubmit={(e) => {
          e.preventDefault();
          onGuardar();
        }}
      >
        <div className="flex-1 min-w-0">{campo}</div>
        <Button type="submit" leftIcon={<Check className="w-4 h-4" aria-hidden="true" />}>
          Guardar
        </Button>
        <IconButton etiqueta="Cancelar edición" icono={X} onClick={onCancelar} />
      </form>
    ) : (
      <>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-aurea-navy/70">{canal}</p>
          <p className={cn('text-sm truncate', valor ? 'font-semibold' : 'text-aurea-navy/70')}>
            {valor || 'No registrado'}
          </p>
        </div>
        <IconButton etiqueta={`Modificar ${canal}`} icono={Pencil} onClick={onEditar} />
        <Button
          variant="outline"
          disabled={!puedeEnviar}
          onClick={onEnviar}
          leftIcon={
            enviado ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )
          }
        >
          {enviado ? 'Enviado' : 'Enviar'}
        </Button>
      </>
    )}
  </div>
);
