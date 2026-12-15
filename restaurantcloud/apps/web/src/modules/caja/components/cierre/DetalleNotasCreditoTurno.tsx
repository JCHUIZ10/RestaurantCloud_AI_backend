import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { NotaCreditoTurnoDTO } from '@/types/caja';
import { IconButton } from '@/components/ui';
import { formatPEN } from '@/shared/utils';

const ETIQUETA_MEDIO: Record<string, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  billetera_digital: 'Yape / Plin',
};

interface DetalleNotasCreditoTurnoProps {
  notas: NotaCreditoTurnoDTO[];
  /** Filas por página. Sin valor se muestran todas (Reporte Z y PDF son documentos completos). */
  porPagina?: number;
}

/**
 * Tabla de las notas de crédito emitidas en el turno: qué documento anula cada una,
 * por qué medio se devolvió y si el dinero salió de la gaveta.
 */
export const DetalleNotasCreditoTurno: React.FC<DetalleNotasCreditoTurnoProps> = ({ notas, porPagina }) => {
  const [paginaSolicitada, setPaginaSolicitada] = useState(1);

  const totalPaginas = porPagina ? Math.max(1, Math.ceil(notas.length / porPagina)) : 1;
  // Si la lista se acorta con un refresco, la página se ajusta a la última disponible
  const pagina = Math.min(paginaSolicitada, totalPaginas);
  const visibles = porPagina ? notas.slice((pagina - 1) * porPagina, pagina * porPagina) : notas;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-aurea-champagne">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-champan-100 uppercase tracking-wide">
              <th scope="col" className="px-3 py-2 font-bold">Nota de crédito</th>
              <th scope="col" className="px-3 py-2 font-bold">Anula a</th>
              <th scope="col" className="px-3 py-2 font-bold">Medio</th>
              <th scope="col" className="px-3 py-2 font-bold">Motivo</th>
              <th scope="col" className="px-3 py-2 text-right font-bold">Monto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cobre-200">
            {visibles.map((nc) => (
              <tr key={nc.documento}>
                <td className="px-3 py-2 font-semibold whitespace-nowrap">{nc.documento}</td>
                <td className="px-3 py-2 text-aurea-navy/80 whitespace-nowrap">{nc.documento_modificado ?? '—'}</td>
                <td className="px-3 py-2 text-aurea-navy/80">
                  {ETIQUETA_MEDIO[nc.medio_pago] ?? nc.medio_pago}
                  <span className="block text-aurea-navy/70">
                    {nc.afecta_gaveta ? 'Salió de la gaveta' : 'No afecta la gaveta'}
                  </span>
                </td>
                <td className="px-3 py-2 text-aurea-navy/80">
                  {nc.motivo_texto ?? nc.motivo_codigo_sunat ?? '—'}
                  {nc.sustento_motivo && (
                    <span className="block text-aurea-navy/70 italic line-clamp-2">{nc.sustento_motivo}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right font-bold tabular-nums text-estado-error-700 whitespace-nowrap">
                  − {formatPEN(nc.monto)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPaginas > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-aurea-navy/70">
          <span>
            Página {pagina} de {totalPaginas} · {notas.length} notas
          </span>
          <div className="flex items-center gap-1">
            <IconButton
              etiqueta="Página anterior"
              icono={ChevronLeft}
              variant="outline"
              onClick={() => setPaginaSolicitada(pagina - 1)}
              disabled={pagina <= 1}
            />
            <IconButton
              etiqueta="Página siguiente"
              icono={ChevronRight}
              variant="outline"
              onClick={() => setPaginaSolicitada(pagina + 1)}
              disabled={pagina >= totalPaginas}
            />
          </div>
        </div>
      )}
    </div>
  );
};
