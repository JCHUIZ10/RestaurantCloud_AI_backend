import React from 'react';
import type { GastoCajaTurnoDTO } from '@/types/caja';

import { etiquetaCortaCategoriaGasto } from '@/shared/constants/categoriasGasto';
import { formatPEN } from '@/shared/utils';

interface DetalleEgresosCajaTurnoProps {
  egresos: GastoCajaTurnoDTO[];
}

/** Rótulo bajo el concepto: "Compra de insumos" o la categoría del gasto. Los Z antiguos no traen `tipo` (eran gastos). */
const rotulo = (egreso: GastoCajaTurnoDTO): string => {
  if (egreso.tipo === 'compra') return 'Compra de insumos';
  return egreso.categoria ? etiquetaCortaCategoriaGasto(egreso.categoria) : 'Gasto de caja';
};

/**
 * Gastos y compras de insumos pagados con efectivo de la gaveta durante el turno: quién los registró, a quién se
 * pagó y cuánto salió. Se descuentan del efectivo esperado, así que explican la diferencia con el fondo y las ventas.
 */
export const DetalleEgresosCajaTurno: React.FC<DetalleEgresosCajaTurnoProps> = ({ egresos }) => (
  <div className="overflow-x-auto rounded-xl border border-aurea-champagne">
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="bg-champan-100 uppercase tracking-wide">
          <th scope="col" className="px-3 py-2 font-bold">Hora</th>
          <th scope="col" className="px-3 py-2 font-bold">Concepto</th>
          <th scope="col" className="px-3 py-2 font-bold">Registrado por</th>
          <th scope="col" className="px-3 py-2 text-right font-bold">Monto</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-cobre-200">
        {egresos.map((egreso) => (
          <tr key={egreso.id}>
            <td className="px-3 py-2 text-aurea-navy/80 whitespace-nowrap">
              {new Date(egreso.fecha).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
            </td>
            <td className="px-3 py-2">
              <span className="font-semibold">{egreso.proveedor_nombre ?? 'Sin proveedor'}</span>
              <span className="block text-aurea-navy/70">
                {/* En una compra, la descripción ya dice "Compra de insumos · N° de comprobante" */}
                {egreso.tipo === 'compra'
                  ? (egreso.descripcion ?? rotulo(egreso))
                  : `${rotulo(egreso)}${egreso.descripcion ? ` · ${egreso.descripcion}` : ''}`}
              </span>
            </td>
            <td className="px-3 py-2 text-aurea-navy/80">{egreso.registrado_por_nombre ?? '—'}</td>
            <td className="px-3 py-2 text-right font-bold tabular-nums text-estado-error-700 whitespace-nowrap">
              − {formatPEN(egreso.monto)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
