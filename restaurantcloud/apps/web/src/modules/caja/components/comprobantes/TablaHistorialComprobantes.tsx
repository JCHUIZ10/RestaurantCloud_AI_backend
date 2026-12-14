import React from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, FileMinus2, FileText, SearchX } from 'lucide-react';
import { Button, EstadoVacio, IconButton } from '@/components/ui';
import { cn, formatPEN } from '@/shared/utils';
import type { ComprobanteHistorialItemDTO, PaginacionHistorialDTO } from '@/types/caja';
import { EstadoFiscalBadge, MedioPagoChip } from './ComprobanteBadges';
import { etiquetaBotonVer, etiquetaTipo, montoMostrado, ventanaDePaginas } from './comprobanteFormato';

interface TablaHistorialComprobantesProps {
  comprobantes: ComprobanteHistorialItemDTO[];
  paginacion: PaginacionHistorialDTO;
  seleccionadoId: string | null;
  cargando: boolean;
  onSeleccionar: (comprobante: ComprobanteHistorialItemDTO) => void;
  onVerDocumento: (token?: string | null) => void;
  onAnular: (comprobante: ComprobanteHistorialItemDTO) => void;
  onCambiarPagina: (pagina: number) => void;
}

const Paginacion: React.FC<{
  paginacion: PaginacionHistorialDTO;
  onCambiarPagina: (pagina: number) => void;
}> = ({ paginacion, onCambiarPagina }) => {
  const { total, pagina, limite, total_paginas: totalPaginas } = paginacion;
  const desde = total === 0 ? 0 : (pagina - 1) * limite + 1;
  const hasta = Math.min(pagina * limite, total);

  return (
    <nav
      aria-label="Paginación de comprobantes"
      className="px-4 py-3 border-t border-cobre-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm"
    >
      <span className="text-aurea-navy/70 tabular-nums text-center sm:text-left">
        Mostrando {desde} – {hasta} de {total} comprobantes
      </span>

      <div className="flex items-center gap-1 tabular-nums">
        <IconButton
          etiqueta="Página anterior"
          icono={ChevronLeft}
          variant="outline"
          disabled={pagina <= 1}
          onClick={() => onCambiarPagina(pagina - 1)}
        />
        {ventanaDePaginas(pagina, totalPaginas).map((item) =>
          typeof item === 'number' ? (
            <Button
              key={item}
              variant={item === pagina ? 'primary' : 'ghost'}
              className="min-w-11 !px-2"
              aria-current={item === pagina ? 'page' : undefined}
              onClick={() => onCambiarPagina(item)}
            >
              {item}
            </Button>
          ) : (
            <span key={item} className="px-1 text-aurea-navy/50" aria-hidden="true">
              …
            </span>
          )
        )}
        <IconButton
          etiqueta="Página siguiente"
          icono={ChevronRight}
          variant="outline"
          disabled={pagina >= totalPaginas}
          onClick={() => onCambiarPagina(pagina + 1)}
        />
      </div>
    </nav>
  );
};

interface AccionesProps {
  comprobante: ComprobanteHistorialItemDTO;
  onVerDocumento: (token?: string | null) => void;
  onAnular: (comprobante: ComprobanteHistorialItemDTO) => void;
}

/** Acciones de la fila; se detienen los clics para no abrir el detalle al pulsarlas. */
const Acciones: React.FC<AccionesProps> = ({ comprobante, onVerDocumento, onAnular }) => {
  const esAnulado = comprobante.estado === 'anulado';
  const esNotaCredito = comprobante.tipo_comprobante === 'nota_credito';
  const detener = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div className="flex items-center justify-end gap-2" onClick={detener}>
      <Button
        variant="outline"
        className="!px-3"
        onClick={() => onVerDocumento(comprobante.token_digital)}
        aria-label={`${etiquetaBotonVer(comprobante.tipo_comprobante)} ${comprobante.serie_numero}`}
        title="Abrir el documento digital en una pestaña nueva"
        leftIcon={<ExternalLink className="w-4 h-4 text-cobre-600" aria-hidden="true" />}
      >
        <span className="md:max-xl:hidden">Ver</span>
      </Button>

      {!esAnulado && !esNotaCredito && (
        <Button
          variant="outline"
          className="!px-3 !border-estado-error-200 !text-estado-error-700 hover:!bg-estado-error-50"
          onClick={() => onAnular(comprobante)}
          aria-label={`Anular ${comprobante.serie_numero} con nota de crédito`}
          title="Anular el comprobante y emitir una Nota de Crédito electrónica"
          leftIcon={<FileMinus2 className="w-4 h-4" aria-hidden="true" />}
        >
          <span className="md:max-xl:hidden">Anular</span>
        </Button>
      )}

      {esAnulado && comprobante.nota_credito_token && (
        <Button
          variant="secondary"
          className="!px-3"
          onClick={() => onVerDocumento(comprobante.nota_credito_token)}
          aria-label="Ver la nota de crédito"
          title="Ver la Nota de Crédito que anuló este comprobante"
          leftIcon={<FileText className="w-4 h-4" aria-hidden="true" />}
        >
          <span className="md:max-xl:hidden">Ver NC</span>
        </Button>
      )}
    </div>
  );
};

const filaTotal = (c: ComprobanteHistorialItemDTO) => {
  const esAnulado = c.estado === 'anulado';
  return (
    <>
      <span
        className={cn(
          'font-serif font-bold text-lg tabular-nums whitespace-nowrap',
          esAnulado ? 'line-through text-aurea-navy/50' : c.total < 0 && 'text-estado-error-700'
        )}
      >
        {formatPEN(montoMostrado(c.total))}
      </span>
      {c.total < 0 && <span className="text-xs text-estado-error-700 block">Extorno</span>}
    </>
  );
};

const claseFila = (c: ComprobanteHistorialItemDTO, seleccionado: boolean) =>
  cn(
    'transition-colors cursor-pointer',
    seleccionado
      ? 'bg-champan-100'
      : c.estado === 'anulado'
      ? 'bg-estado-error-50 hover:bg-estado-error-100/60'
      : 'hover:bg-aurea-ivory'
  );

const botonSerie = (c: ComprobanteHistorialItemDTO, onSeleccionar: (c: ComprobanteHistorialItemDTO) => void) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onSeleccionar(c);
    }}
    className={cn(
      'font-bold tabular-nums text-left hover:underline rounded focus-visible:ring-2 focus-visible:ring-aurea-copper',
      c.estado === 'anulado' && 'line-through text-aurea-navy/50'
    )}
    aria-label={`Ver detalle de ${c.serie_numero}`}
  >
    {c.serie_numero}
  </button>
);

export const TablaHistorialComprobantes: React.FC<TablaHistorialComprobantesProps> = ({
  comprobantes,
  paginacion,
  seleccionadoId,
  cargando,
  onSeleccionar,
  onVerDocumento,
  onAnular,
  onCambiarPagina,
}) => {
  if (comprobantes.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
        <EstadoVacio
          icono={SearchX}
          titulo="Sin comprobantes"
          descripcion="Ningún comprobante coincide. Ajusta la búsqueda o elige otro estado, tipo o medio de pago."
        />
      </div>
    );
  }

  return (
    <div
      className={cn('overflow-hidden transition-opacity rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]', cargando && 'opacity-60')}
      aria-busy={cargando}
    >
      {/* Tablet y escritorio */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="bg-champan-100 text-xs uppercase tracking-wide">
              <th scope="col" className="py-3 px-4">Comprobante</th>
              <th scope="col" className="py-3 px-3">Hora</th>
              <th scope="col" className="py-3 px-3">Mesa</th>
              <th scope="col" className="py-3 px-3">Cliente</th>
              <th scope="col" className="py-3 px-3">Medio de pago</th>
              <th scope="col" className="py-3 px-3 text-right">Total</th>
              <th scope="col" className="py-3 px-3">Estado</th>
              <th scope="col" className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cobre-200">
            {comprobantes.map((c) => (
              <tr key={c.id} onClick={() => onSeleccionar(c)} className={claseFila(c, c.id === seleccionadoId)}>
                <td className="py-2 px-4 whitespace-nowrap">
                  {botonSerie(c, onSeleccionar)}
                  <span className="text-xs text-aurea-navy/70 block">{etiquetaTipo(c.tipo_comprobante)}</span>
                </td>
                <td className="py-2 px-3 tabular-nums">{c.hora}</td>
                <td className="py-2 px-3">
                  <div className="font-semibold whitespace-nowrap">
                    Mesa {c.mesa_numero}
                    {c.subcuenta_numero && <span className="text-cobre-700"> · Sub {c.subcuenta_numero}</span>}
                  </div>
                  <span className="text-xs text-aurea-navy/70 block">Comanda #{c.comanda_numero}</span>
                </td>
                <td className="py-2 px-3">
                  <div className="font-semibold">{c.cliente_nombre}</div>
                  <span className="text-xs text-aurea-navy/70">{c.cliente_documento || 'Sin documento'}</span>
                </td>
                <td className="py-2 px-3">
                  <MedioPagoChip medio={c.medio_pago} nombre={c.metodo_pago_nombre} numeroOperacion={c.numero_operacion} />
                </td>
                <td className="py-2 px-3 text-right">{filaTotal(c)}</td>
                <td className="py-2 px-3" title={c.sustento_motivo || undefined}>
                  <EstadoFiscalBadge comprobante={c} />
                  {c.motivo_codigo_sunat && (
                    <span className="text-xs text-aurea-navy/70 block mt-0.5">Motivo {c.motivo_codigo_sunat}</span>
                  )}
                </td>
                <td className="py-2 px-4">
                  <Acciones comprobante={c} onVerDocumento={onVerDocumento} onAnular={onAnular} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil: lista de tarjetas */}
      <ul className="md:hidden divide-y divide-cobre-200">
        {comprobantes.map((c) => (
          <li key={c.id} className={cn('p-3 space-y-2', claseFila(c, c.id === seleccionadoId))} onClick={() => onSeleccionar(c)}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {botonSerie(c, onSeleccionar)}
                <span className="text-xs text-aurea-navy/70 block">
                  {etiquetaTipo(c.tipo_comprobante)} · {c.hora} · Mesa {c.mesa_numero}
                </span>
              </div>
              <div className="text-right shrink-0">{filaTotal(c)}</div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{c.cliente_nombre}</p>
                <MedioPagoChip medio={c.medio_pago} nombre={c.metodo_pago_nombre} numeroOperacion={c.numero_operacion} />
              </div>
              <EstadoFiscalBadge comprobante={c} />
            </div>
            <Acciones comprobante={c} onVerDocumento={onVerDocumento} onAnular={onAnular} />
          </li>
        ))}
      </ul>

      <Paginacion paginacion={paginacion} onCambiarPagina={onCambiarPagina} />
    </div>
  );
};
