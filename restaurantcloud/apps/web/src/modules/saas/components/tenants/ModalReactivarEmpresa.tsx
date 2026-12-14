import React, { useState } from 'react';
import { AlertTriangle, Check, RotateCcw, X } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import type { TenantDetailResponseDTO } from '@/types/saasTenants';
import { formatearFecha } from './tenantFormato';

/** El backend exige una nota de auditoría de al menos 15 caracteres (SaasTenantController@reactivar) */
const NOTA_MIN = 15;
const NOTA_MAX = 500;

/** Reactivar no extiende el periodo: si ya venció, el proceso diario de cobro vuelve a actuar. */
const avisoPeriodoVencido = ({ fecha_proximo_cobro: fin, es_prueba }: TenantDetailResponseDTO) => {
  if (new Date(fin).getTime() > Date.now()) return null;
  return es_prueba
    ? `La prueba venció el ${formatearFecha(fin)}. Se volverá a suspender en el próximo proceso de cobro (06:00).`
    : `El periodo venció el ${formatearFecha(fin)}. En el próximo proceso de cobro (06:00) se intentará cobrar la renovación.`;
};

interface ModalReactivarEmpresaProps {
  expediente: TenantDetailResponseDTO;
  cargando: boolean;
  onCerrar: () => void;
  onConfirmar: (nota: string) => void;
}

/** Se monta al pedir la reactivación, así la nota empieza siempre vacía. */
export const ModalReactivarEmpresa: React.FC<ModalReactivarEmpresaProps> = ({
  expediente,
  cargando,
  onCerrar,
  onConfirmar,
}) => {
  const [nota, setNota] = useState('');
  const notaLimpia = nota.trim();
  const aviso = avisoPeriodoVencido(expediente);

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      cerrable={!cargando}
      titulo="Reactivar empresa"
      icono={RotateCcw}
      tamano="sm"
      pie={
        <>
          <Button variant="outline" disabled={cargando} onClick={onCerrar} leftIcon={<X className="w-4 h-4 text-cobre-500" aria-hidden="true" />}>
            Cancelar
          </Button>
          <Button loading={cargando} disabled={notaLimpia.length < NOTA_MIN} onClick={() => onConfirmar(notaLimpia)}>
            Reactivar
            <Check className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-aurea-navy/80">
        <p>
          <strong className="text-aurea-navy">{expediente.razon_social}</strong> recuperará el acceso de inmediato. El
          motivo quedará registrado en la auditoría.
        </p>
        {aviso && (
          <p className="flex items-start gap-2 rounded-xl border-l-4 border-l-estado-alerta-500 bg-estado-alerta-50 px-3 py-2 text-estado-alerta-800">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{aviso}</span>
          </p>
        )}
        <div>
          <label htmlFor="nota-reactivacion" className="block text-xs font-semibold text-aurea-navy mb-1">
            Motivo de la reactivación <span className="text-estado-error-700">*</span>
          </label>
          <textarea
            id="nota-reactivacion"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={NOTA_MAX}
            rows={3}
            disabled={cargando}
            placeholder="Ej.: Se aclaró el caso con el titular"
            className="w-full px-3 py-2 rounded-xl bg-white border border-aurea-copper/25 text-sm text-aurea-navy placeholder:text-aurea-navy/40 focus:outline-none focus:ring-2 focus:ring-aurea-copper/50 resize-none disabled:opacity-60"
          />
          <p className="mt-1 flex justify-between gap-3 text-xs text-aurea-navy/60 tabular-nums">
            <span>Mínimo {NOTA_MIN} caracteres</span>
            <span>
              {nota.length}/{NOTA_MAX}
            </span>
          </p>
        </div>
      </div>
    </Modal>
  );
};
