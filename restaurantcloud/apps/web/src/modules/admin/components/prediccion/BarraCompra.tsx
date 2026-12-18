import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui';
import type { ResumenCompra } from './seleccionCompra';
import { formatoSoles } from './utilidades';

interface BarraCompraProps {
  resumen: ResumenCompra;
  cobertura: number;
  onPreparar: () => void;
}

/** Barra fija al pie: lo elegido, el total y el único botón principal de la vista. */
export const BarraCompra: React.FC<BarraCompraProps> = ({ resumen, cobertura, onPreparar }) => {
  const { insumos, proveedores, costo, cambiadas, invalidas } = resumen;
  const sinNada = insumos === 0;
  const hayInvalidas = invalidas > 0;

  return (
    <div
      aria-label="Tu compra"
      role="region"
      className="sticky -bottom-4 sm:-bottom-6 lg:-bottom-8 z-10 -mx-4 sm:-mx-6 lg:-mx-8 bg-white/95 backdrop-blur border-t border-aurea-champagne/70 shadow-[0_-10px_24px_-14px_rgba(11,35,64,0.25)] px-4 sm:px-6 lg:px-8 py-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <p role="status" className="text-sm font-semibold text-aurea-navy/70">
            {sinNada
              ? 'Aún no elegiste ningún insumo'
              : `${insumos} ${insumos === 1 ? 'insumo elegido' : 'insumos elegidos'} · ${proveedores} ${proveedores === 1 ? 'proveedor' : 'proveedores'}`}
            {cambiadas > 0 && (
              <span className="text-estado-alerta-800"> · {cambiadas} {cambiadas === 1 ? 'cantidad cambiada' : 'cantidades cambiadas'}</span>
            )}
          </p>
          {hayInvalidas ? (
            <p role="alert" className="text-sm font-semibold text-estado-error-700">Revisa las cantidades marcadas antes de continuar.</p>
          ) : (
            <p className="flex items-baseline gap-2 text-aurea-navy">
              <span className="font-serif font-bold text-3xl tabular-nums">≈ {formatoSoles(costo)}</span>
              <span className="text-xs text-aurea-navy/60">para {cobertura} días · precio estimado</span>
            </p>
          )}
          <p className="hidden sm:flex items-center gap-1.5 text-xs text-aurea-navy/60 mt-0.5">
            <ShieldCheck className="w-3.5 h-3.5 text-cobre-600" aria-hidden="true" />
            Es una recomendación: tú decides y registras la compra. Los precios pueden cambiar.
          </p>
        </div>
        <Button
          size="lg"
          onClick={onPreparar}
          disabled={sinNada || hayInvalidas}
          className="w-full sm:w-auto bg-aurea-copper text-aurea-navy hover:brightness-95 shadow-sm"
        >
          Preparar compra
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
};
