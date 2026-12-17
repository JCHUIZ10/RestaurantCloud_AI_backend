import React, { useState } from 'react';
import { CheckCircle2, Info, LayoutGrid, type LucideIcon } from 'lucide-react';
import type { PrecuentaMozoResponseDTO } from '../../../../../types/mozo';
import { estiloComprobante } from '../estilosComprobante';
import { SubcuentaPrecuentaCard } from './SubcuentaPrecuentaCard';
import { ProgresoCobro } from './ProgresoCobro';
import { ResumenConciliacion } from './ResumenConciliacion';

interface VistaCuentaDivididaProps {
  data: PrecuentaMozoResponseDTO;
}

const TODAS = 'todas';

interface PestanaSubcuentaProps {
  activa: boolean;
  onClick: () => void;
  icono: LucideIcon;
  cobrada?: boolean;
  children: React.ReactNode;
}

const PestanaSubcuenta: React.FC<PestanaSubcuentaProps> = ({ activa, onClick, icono: Icono, cobrada, children }) => (
  <button
    type="button"
    role="tab"
    aria-selected={activa}
    onClick={onClick}
    className={`shrink-0 min-h-11 px-3.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper ${
      activa
        ? 'bg-aurea-navy text-aurea-ivory border-aurea-navy'
        : 'bg-white text-aurea-navy border-aurea-copper/40 hover:bg-aurea-champagne/25'
    }`}
  >
    <Icono className="w-4 h-4" aria-hidden="true" />
    {children}
    {cobrada && (
      <CheckCircle2
        className={`w-4 h-4 ${activa ? 'text-estado-ok-200' : 'text-estado-ok-700'}`}
        aria-label="Cobrada"
      />
    )}
  </button>
);

export const VistaCuentaDividida: React.FC<VistaCuentaDivididaProps> = ({ data }) => {
  const subcuentas = data.subcuentas ?? [];
  const [vista, setVista] = useState<string>(TODAS);
  const seleccionada = subcuentas.find((s) => s.id === vista);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_17rem] gap-4 items-start">
      <div className="space-y-3 min-w-0">
        <ProgresoCobro subcuentas={subcuentas} />

        <div role="tablist" aria-label="Subcuentas de la mesa" className="flex gap-2 overflow-x-auto pb-1">
          <PestanaSubcuenta activa={vista === TODAS} onClick={() => setVista(TODAS)} icono={LayoutGrid}>
            Todas ({subcuentas.length})
          </PestanaSubcuenta>

          {subcuentas.map((sub) => {
            const activa = vista === sub.id;
            return (
              <PestanaSubcuenta
                key={sub.id}
                activa={activa}
                onClick={() => setVista(sub.id)}
                icono={estiloComprobante(sub.tipo_comprobante).icono}
                cobrada={sub.estado === 'cobrado'}
              >
                Subcuenta {sub.numero_subcuenta}
              </PestanaSubcuenta>
            );
          })}
        </div>

        {seleccionada ? (
          <div className="max-w-md">
            <SubcuentaPrecuentaCard subcuenta={seleccionada} />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {subcuentas.map((sub) => (
              <SubcuentaPrecuentaCard key={sub.id} subcuenta={sub} />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 lg:sticky lg:top-0">
        <ResumenConciliacion subcuentas={subcuentas} consumoMesa={data.tributacion_sunat.consumo_bruto} />
        <p className="flex items-start gap-2.5 rounded-xl border border-aurea-navy/25 bg-aurea-navy/5 px-3 py-2.5 text-sm text-aurea-navy">
          <Info className="w-5 h-5 shrink-0" aria-hidden="true" />
          Cada subcuenta se cobra con su propio comprobante en Caja.
        </p>
      </div>
    </div>
  );
};
