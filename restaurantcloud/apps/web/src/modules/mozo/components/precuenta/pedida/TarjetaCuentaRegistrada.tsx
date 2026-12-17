import React from 'react';
import { BadgePercent, Building2, CheckCircle2, Hash, IdCard, UserRound } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import type { CuentaRegistradaDTO, PromocionSedeDTO } from '../../../../../types/mozo';
import { etiquetaPromocion } from '../../../utils/descuentoPromocion';
import { estiloComprobante, estiloMedioPago } from '../estilosComprobante';

interface TarjetaCuentaRegistradaProps {
  cuenta: CuentaRegistradaDTO;
  promocion?: PromocionSedeDTO | null;
}

const Dato: React.FC<{ icono: React.ElementType; titulo: string; children: React.ReactNode }> = ({
  icono: Icono,
  titulo,
  children,
}) => (
  <div className="flex items-start gap-3">
    <span className="w-8 h-8 rounded-lg bg-aurea-navy/10 text-aurea-navy grid place-items-center shrink-0" aria-hidden="true">
      <Icono className="w-4 h-4" />
    </span>
    <div className="min-w-0">
      <dt className="text-xs text-tinta-600">{titulo}</dt>
      {children}
    </div>
  </div>
);

/** Lo que el mozo registró al pedir la cuenta: comprobante, cliente y medio de pago. */
export const TarjetaCuentaRegistrada: React.FC<TarjetaCuentaRegistradaProps> = ({ cuenta, promocion }) => {
  const comprobante = estiloComprobante(cuenta.tipo_comprobante);
  const medioPago = estiloMedioPago(cuenta.medio_pago);
  const IconoComprobante = comprobante.icono;

  const documento = cuenta.documento_cliente?.trim();
  const esRuc = (documento?.length ?? 0) === 11;
  const nombre = cuenta.consumidor_final ? 'Consumidor final' : cuenta.nombre_cliente || 'Cliente sin nombre';

  return (
    <section className="rounded-2xl overflow-hidden border border-aurea-champagne/80 bg-white shadow-sm">
      <div className={`h-1.5 ${comprobante.franja}`} aria-hidden="true" />

      <header className="px-4 py-3 flex items-center justify-between gap-3 border-b border-aurea-champagne/60">
        <h3 className="text-sm font-bold text-aurea-navy">Cuenta registrada</h3>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-bold border whitespace-nowrap ${comprobante.insignia}`}
        >
          <IconoComprobante className="w-3.5 h-3.5" aria-hidden="true" />
          {comprobante.etiqueta}
        </span>
      </header>

      <dl className="p-4 space-y-3.5">
        <Dato icono={UserRound} titulo="Cliente">
          <dd className="text-sm font-semibold text-aurea-navy break-words">{nombre}</dd>
          {!cuenta.consumidor_final && documento && (
            <dd className="mt-0.5 flex items-center gap-1.5 text-xs text-tinta-600">
              {esRuc ? <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> : <IdCard className="w-3.5 h-3.5" aria-hidden="true" />}
              {esRuc ? 'RUC' : 'DNI'} {documento}
            </dd>
          )}
        </Dato>

        <Dato icono={medioPago.icono} titulo="Medio de pago">
          <dd className="text-sm font-semibold text-aurea-navy">{medioPago.etiqueta}</dd>
          {medioPago.esBilletera && cuenta.numero_operacion && (
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-tinta-700">
                <Hash className="w-3.5 h-3.5" aria-hidden="true" />
                Op. {cuenta.numero_operacion}
              </span>
              <EstadoBadge tono="ok" icono={CheckCircle2}>Pago verificado</EstadoBadge>
            </dd>
          )}
        </Dato>

        {promocion && (
          <Dato icono={BadgePercent} titulo="Promoción aplicada">
            <dd className="text-sm font-semibold text-aurea-navy">
              {promocion.nombre}
              <span className="ml-2 text-estado-ok-700">· {etiquetaPromocion(promocion)}</span>
            </dd>
          </Dato>
        )}
      </dl>
    </section>
  );
};
