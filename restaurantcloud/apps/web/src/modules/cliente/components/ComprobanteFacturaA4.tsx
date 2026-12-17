import React from 'react';
import { Ban, CheckCircle2, CreditCard, MapPin, Phone, Receipt, RotateCcw, ShieldCheck } from 'lucide-react';
import { formatPEN } from '@/shared/utils';
import { EstadoBadge } from '@/components/ui';
import type { ComprobantePublicoDTO } from '@/types/comprobante';

interface ComprobanteFacturaA4Props {
  comprobante: ComprobantePublicoDTO;
}

const ROTULO = 'text-xs font-semibold uppercase tracking-wide text-aurea-navy/60';

export const ComprobanteFacturaA4: React.FC<ComprobanteFacturaA4Props> = ({ comprobante }) => {
  const isAnulado = comprobante.estado === 'anulado';
  // Una NC se guarda con montos negativos; el documento muestra el monto acreditado en positivo
  const esNotaCredito = comprobante.tipo === 'nota_credito';
  const monto = (valor: number) => formatPEN(esNotaCredito ? Math.abs(valor) : valor);
  const tachado = isAnulado ? 'line-through decoration-2' : '';
  const fecha = new Date(comprobante.fecha_emision);
  const fechaTexto = `${fecha.toLocaleDateString('es-PE')} · ${fecha.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  return (
    <article className="relative overflow-hidden rounded-xl border border-aurea-champagne/70 bg-white shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)] p-6 sm:p-8 lg:p-10 flex flex-col gap-6">
      {/* Marca de agua si está anulado */}
      {isAnulado && (
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center -rotate-[24deg] z-10"
          aria-hidden="true"
        >
          <span className="font-serif font-bold text-7xl border-[6px] tracking-wide text-estado-error-600/15 border-estado-error-600/25 px-8 py-2 rounded-2xl">
            ANULADO
          </span>
        </div>
      )}

      {/* 1. Cabecera: emisor a la izquierda, cuadro fiscal a la derecha */}
      <header className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start pb-6 border-b border-cobre-200">
        <div className="md:col-span-7 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-10 h-10 rounded-xl bg-cobre-100 text-cobre-700 grid place-items-center">
              <Receipt className="w-5 h-5" aria-hidden="true" />
            </span>
            {isAnulado ? (
              <EstadoBadge tono="error" icono={Ban}>
                Anulado
              </EstadoBadge>
            ) : esNotaCredito ? (
              <EstadoBadge tono="alerta" icono={RotateCcw}>
                Nota de crédito
              </EstadoBadge>
            ) : (
              <EstadoBadge tono="ok" icono={CheckCircle2}>
                Emitido
              </EstadoBadge>
            )}
          </div>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl leading-tight break-words">
            {comprobante.emisor.razon_social}
          </h1>
          <p className="text-sm text-aurea-navy/80 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
            {comprobante.emisor.direccion} · {comprobante.emisor.distrito}, {comprobante.emisor.ciudad}
          </p>
          <p className="text-sm text-aurea-navy/80 flex items-center gap-1.5">
            <Phone className="w-4 h-4 text-aurea-copper" aria-hidden="true" />+51 {comprobante.emisor.telefono}
          </p>
          <span className="self-start mt-1 inline-flex items-center rounded-lg border border-cobre-200 bg-aurea-ivory px-2.5 py-0.5 text-xs font-semibold text-cobre-700">
            {comprobante.emisor.local_nombre}
          </span>
        </div>

        {/* Cuadro fiscal: R.U.C., tipo y número */}
        <div className="md:col-span-5 rounded-xl border-2 border-aurea-navy bg-aurea-ivory p-4 text-center flex flex-col gap-1">
          <span className="text-sm font-semibold">
            R.U.C. <span className="font-mono">{comprobante.emisor.ruc}</span>
          </span>
          <span className="font-serif font-bold text-lg uppercase tracking-wide">{comprobante.tipo_label}</span>
          <span className={`font-mono text-xl font-bold tracking-wide ${tachado}`}>N.º {comprobante.serie_numero}</span>
        </div>
      </header>

      {/* 2. Datos del cliente */}
      <section className="rounded-xl border border-cobre-200 bg-aurea-ivory p-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
        <div className="flex flex-col gap-1 min-w-0">
          <p className={ROTULO}>Cliente</p>
          <p className="font-bold text-base leading-snug break-words">{comprobante.cliente.nombre}</p>
          {comprobante.cliente.direccion && <p className="text-aurea-navy/70">{comprobante.cliente.direccion}</p>}
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 content-start md:justify-end md:text-right">
          {comprobante.cliente.tipo_documento && (
            <>
              <dt className={`${ROTULO} self-center`}>{comprobante.cliente.tipo_documento}</dt>
              <dd className="font-mono font-semibold">{comprobante.cliente.numero_documento}</dd>
            </>
          )}
          <dt className={`${ROTULO} self-center`}>Emisión</dt>
          <dd className="font-medium tabular-nums">{fechaTexto}</dd>
          <dt className={`${ROTULO} self-center`}>Moneda</dt>
          <dd className="font-medium">Soles (PEN)</dd>
        </dl>
      </section>

      {/* 3. Detalle */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-champan-100 text-xs font-bold uppercase tracking-wide text-aurea-navy">
              <th scope="col" className="py-2.5 px-3 rounded-l-lg">Código</th>
              <th scope="col" className="py-2.5 px-3 text-center">Cant.</th>
              <th scope="col" className="py-2.5 px-3">Descripción</th>
              <th scope="col" className="py-2.5 px-3 text-right">P. unitario</th>
              <th scope="col" className="py-2.5 px-3 text-right rounded-r-lg">Importe</th>
            </tr>
          </thead>
          <tbody>
            {comprobante.items.map((item, idx) => (
              <tr key={idx} className="border-b border-cobre-200/70">
                <td className="py-3 px-3 font-mono text-xs text-aurea-navy/60">{item.codigo || '—'}</td>
                <td className="py-3 px-3 text-center font-bold tabular-nums">{item.cantidad}</td>
                <td className="py-3 px-3 font-medium">{item.descripcion}</td>
                <td className="py-3 px-3 text-right tabular-nums text-aurea-navy/80">
                  {formatPEN(item.precio_unitario)}
                </td>
                <td className="py-3 px-3 text-right font-bold tabular-nums">{formatPEN(item.importe_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 4. Pie: validez y liquidación */}
      <footer className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pt-2">
        <div className="lg:col-span-7 flex items-start gap-3">
          <span className="w-11 h-11 rounded-full bg-estado-ok-100 text-estado-ok-800 grid place-items-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-bold">Comprobante de pago electrónico</p>
            <p className="text-aurea-navy/70">
              Representación impresa de un comprobante electrónico válido para fines tributarios.
            </p>
            <p className="flex items-center gap-1.5 pt-1">
              <CreditCard className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
              <span className="text-aurea-navy/70">
                {esNotaCredito ? 'Medio de pago original' : 'Medio de pago'}:
              </span>
              <span className="font-semibold">{comprobante.pago.metodo_nombre}</span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-2">
          <div className="flex flex-col gap-1.5 text-sm text-aurea-navy/80">
            <div className="flex justify-between gap-3">
              <span>Subtotal del consumo</span>
              <span className="tabular-nums">{monto(comprobante.totales.subtotal_consumo)}</span>
            </div>
            {Math.abs(comprobante.totales.descuento) > 0 && (
              <div className="flex justify-between gap-3 text-estado-error-700 font-medium">
                <span>{comprobante.totales.descuento_motivo || 'Descuento'}</span>
                <span className="tabular-nums">− {monto(comprobante.totales.descuento)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span>Operación gravada</span>
              <span className="tabular-nums">{monto(comprobante.totales.base_imponible)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>IGV (18%)</span>
              <span className="tabular-nums">{monto(comprobante.totales.igv)}</span>
            </div>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-champan-100 to-aurea-ivory border border-cobre-200 px-4 py-3 flex items-baseline justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-cobre-700 whitespace-nowrap">
              {isAnulado ? 'Total anulado' : esNotaCredito ? 'Monto acreditado' : 'Total a pagar'}
            </span>
            <span className={`font-serif font-bold text-4xl leading-none tabular-nums whitespace-nowrap ${tachado}`}>
              {monto(comprobante.totales.total)}
            </span>
          </div>
        </div>
      </footer>
    </article>
  );
};
