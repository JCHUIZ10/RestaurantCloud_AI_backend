import React from 'react';
import { CheckCircle2, ChefHat, Hourglass, IdCard, Building2, UserRound } from 'lucide-react';
import type { PrecuentaSubcuentaDTO } from '../../../../../types/mozo';
import { DIVISOR_IGV } from '@/shared/constants/tributario';
import { EstadoCocinaBadge } from '../EstadoCocinaBadge';
import { estiloComprobante, estiloMedioPago, formatearSoles } from '../estilosComprobante';

interface SubcuentaPrecuentaCardProps {
  subcuenta: PrecuentaSubcuentaDTO;
}

/** Tarjeta de comprobante de una subcuenta: titular, pago, platos, desglose y estado de cobro. */
export const SubcuentaPrecuentaCard: React.FC<SubcuentaPrecuentaCardProps> = ({ subcuenta }) => {
  const comprobante = estiloComprobante(subcuenta.tipo_comprobante);
  const medioPago = estiloMedioPago(subcuenta.medio_pago_tentativo);
  const IconoComprobante = comprobante.icono;
  const IconoPago = medioPago.icono;

  const cobrada = subcuenta.estado === 'cobrado';
  const pendientesServicio = subcuenta.items_pendientes_servicio ?? 0;
  const items = subcuenta.items ?? [];
  const total = Number(subcuenta.total_neto);
  const baseImponible = subcuenta.base_imponible ?? Math.round((total / DIVISOR_IGV) * 100) / 100;
  const igv = subcuenta.igv ?? Math.round((total - baseImponible) * 100) / 100;
  const descuento = subcuenta.descuento ?? 0;
  const recargo = subcuenta.monto_recargo ?? 0;
  const documento = subcuenta.documento_cliente?.trim();
  const sinDocumento = !documento || documento === '00000000';
  const esRuc = (documento?.length ?? 0) === 11;
  const IconoDocumento = esRuc ? Building2 : IdCard;
  const textoOperacion =
    medioPago.esBilletera && subcuenta.numero_operacion ? ` · Op. ${subcuenta.numero_operacion}` : '';

  return (
    <article className="flex flex-col rounded-2xl overflow-hidden border border-aurea-champagne/80 bg-white shadow-sm">
      <div className={`h-1.5 ${comprobante.franja}`} aria-hidden="true" />

      <header className="px-3 py-2.5 flex items-center gap-2.5 border-b border-aurea-champagne/60">
        <span className="w-9 h-9 rounded-full bg-aurea-navy text-aurea-ivory grid place-items-center font-serif font-bold text-lg shrink-0">
          {subcuenta.numero_subcuenta}
        </span>
        <div className="min-w-0 mr-auto">
          <p className="flex items-center gap-1.5 text-sm font-bold text-aurea-navy">
            <UserRound className="w-4 h-4 text-cobre-700 shrink-0" aria-hidden="true" />
            <span className="truncate">{subcuenta.nombre_titular || subcuenta.nombre_referencia}</span>
          </p>
          <p className="flex items-center gap-1.5 text-xs text-tinta-600">
            <IconoDocumento className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {sinDocumento ? 'Consumidor final' : `${esRuc ? 'RUC' : 'DNI'} ${documento}`}
            </span>
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-bold border whitespace-nowrap ${comprobante.insignia}`}
        >
          <IconoComprobante className="w-3.5 h-3.5" aria-hidden="true" />
          {comprobante.etiqueta}
        </span>
      </header>

      <p className="px-3 py-2 flex items-center gap-2 text-xs font-medium text-aurea-navy bg-champan-50 border-b border-aurea-champagne/60">
        <IconoPago className="w-4 h-4 text-cobre-700 shrink-0" aria-hidden="true" />
        {medioPago.etiqueta}
        {textoOperacion && <span className="font-mono text-tinta-700">{textoOperacion}</span>}
      </p>

      <ul className="divide-y divide-aurea-champagne/50">
        {items.length === 0 && (
          <li className="px-3 py-5 text-center text-xs text-tinta-600">Esta subcuenta no tiene platos asignados.</li>
        )}
        {items.map((item, indice) => (
          <li key={`${item.id ?? item.producto_id}-${indice}`} className="px-3 py-2 flex items-start gap-2">
            <span className="text-xs font-bold text-cobre-800 bg-cobre-100 rounded-md px-1.5 py-0.5 shrink-0">
              {item.cantidad}×
            </span>
            <div className="min-w-0 mr-auto">
              <p className="text-sm font-medium leading-snug text-aurea-navy">{item.nombre || item.producto_nombre}</p>
              <div className="mt-1">
                <EstadoCocinaBadge estado={item.estado_cocina} tema="claro" />
              </div>
            </div>
            <span className="text-sm font-bold tabular-nums text-aurea-navy shrink-0">{formatearSoles(item.subtotal)}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-auto px-3 py-2 border-t border-aurea-champagne/60 text-xs text-tinta-600 space-y-1">
        {descuento > 0 && (
          <div className="flex justify-between text-estado-ok-700">
            <dt>Descuento</dt>
            <dd className="tabular-nums">- {formatearSoles(descuento)}</dd>
          </div>
        )}
        {recargo > 0 && (
          <div className="flex justify-between text-estado-alerta-800">
            <dt>Recargo por medio de pago</dt>
            <dd className="tabular-nums">+ {formatearSoles(recargo)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <dt>Base imponible · IGV 18 %</dt>
          <dd className="tabular-nums">
            {formatearSoles(baseImponible)} · {formatearSoles(igv)}
          </dd>
        </div>
        <div className="flex items-end justify-between pt-1">
          <dt className="text-sm font-bold text-aurea-navy">Total</dt>
          <dd className="font-serif font-bold text-2xl leading-none text-aurea-navy tabular-nums">
            {formatearSoles(total)}
          </dd>
        </div>
      </dl>

      {cobrada ? (
        <p className="px-3 py-2 flex items-center gap-2 text-sm font-semibold bg-estado-ok-100 text-estado-ok-800 border-t border-estado-ok-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          Cobrada en Caja
        </p>
      ) : (
        <div className="px-3 py-2 bg-estado-alerta-50 text-estado-alerta-900 border-t border-estado-alerta-200 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <Hourglass className="w-4 h-4 shrink-0" aria-hidden="true" />
            Pendiente de cobro en Caja
          </p>
          {pendientesServicio > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium">
              <ChefHat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {pendientesServicio} {pendientesServicio === 1 ? 'plato por servir' : 'platos por servir'}
            </p>
          )}
        </div>
      )}
    </article>
  );
};
