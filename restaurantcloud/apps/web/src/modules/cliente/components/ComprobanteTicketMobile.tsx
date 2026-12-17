import React from 'react';
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Download,
  FileX,
  Link2,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { formatPEN } from '@/shared/utils';
import { Button, EstadoBadge } from '@/components/ui';
import type { ComprobantePublicoDTO } from '@/types/comprobante';
import { AvisoEstadoPdf } from './AvisoEstadoPdf';

interface ComprobanteTicketMobileProps {
  comprobante: ComprobantePublicoDTO;
  onCopiarEnlace: () => void;
  enlaceCopiado: boolean;
  /** El PDF sigue en preparación pasado el tiempo de espera de la página. */
  pdfDemorado?: boolean;
}

/** Muescas laterales del ticket sobre la línea punteada que separa sus secciones. */
const Perforacion: React.FC = () => (
  <div className="relative -mx-5 my-1" aria-hidden="true">
    <div className="border-t-2 border-dashed border-cobre-200" />
    <span className="absolute -left-2 -top-2.5 w-5 h-5 rounded-full bg-aurea-ivory border border-aurea-champagne/70" />
    <span className="absolute -right-2 -top-2.5 w-5 h-5 rounded-full bg-aurea-ivory border border-aurea-champagne/70" />
  </div>
);

export const ComprobanteTicketMobile: React.FC<ComprobanteTicketMobileProps> = ({
  comprobante,
  onCopiarEnlace,
  enlaceCopiado,
  pdfDemorado = false,
}) => {
  const isAnulado = comprobante.estado === 'anulado';
  // Una NC se guarda con montos negativos; el ticket muestra el monto acreditado en positivo
  const esNotaCredito = comprobante.tipo === 'nota_credito';
  const monto = (valor: number) => formatPEN(esNotaCredito ? Math.abs(valor) : valor);
  const pdfDisponible = comprobante.documento_digital?.pdf_disponible ?? true;
  const pdfError = comprobante.documento_digital?.estado === 'error';
  const urlPdf = comprobante.documento_digital?.url_descarga_pdf;
  const whatsappUrl = `https://wa.me/51${comprobante.emisor.telefono}?text=Hola%20${encodeURIComponent(
    comprobante.emisor.razon_social
  )},%20tengo%20una%20consulta%20sobre%20mi%20comprobante%20${comprobante.serie_numero}.`;

  const fecha = new Date(comprobante.fecha_emision);
  const fechaTexto = `${fecha.toLocaleDateString('es-PE')} · ${fecha.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
  const tachado = isAnulado ? 'line-through decoration-2' : '';

  const handleDownloadPdf = () => {
    if (urlPdf) {
      window.open(urlPdf, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!comprobante.documento_digital) {
      window.print();
    }
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      <article className="relative overflow-hidden rounded-2xl border border-aurea-champagne/70 bg-white shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
        {/* Marca de agua si está anulado */}
        {isAnulado && (
          <div
            className="absolute inset-0 pointer-events-none flex items-center justify-center -rotate-[24deg] z-10"
            aria-hidden="true"
          >
            <span className="font-serif font-bold text-6xl tracking-wide text-estado-error-600/15 border-4 border-estado-error-600/25 px-8 py-2 rounded-2xl">
              ANULADO
            </span>
          </div>
        )}

        {/* Cabecera: emisor y total, el protagonista del ticket */}
        <header
          className={`px-5 pt-5 pb-6 text-aurea-ivory ${
            isAnulado
              ? 'bg-gradient-to-br from-estado-error-950 via-estado-error-900 to-estado-error-800'
              : 'bg-marino'
          }`}
        >
          <h1 className="font-serif font-bold text-xl leading-tight">{comprobante.emisor.razon_social}</h1>
          <p className="text-xs text-tinta-200 mt-1">
            R.U.C. <span className="font-mono">{comprobante.emisor.ruc}</span> · {comprobante.emisor.direccion},{' '}
            {comprobante.emisor.distrito}
          </p>
          <p className="text-xs text-tinta-200 flex items-center gap-1.5 mt-0.5">
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            +51 {comprobante.emisor.telefono}
          </p>
          <div className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-aurea-champagne">
              {isAnulado ? 'Total anulado' : esNotaCredito ? 'Monto acreditado' : 'Total pagado'}
            </p>
            <p
              className={`font-serif font-bold text-5xl leading-none tabular-nums text-aurea-champagne mt-1 ${tachado}`}
            >
              {monto(comprobante.totales.total)}
            </p>
          </div>
        </header>

        <div className="p-5 flex flex-col gap-4">
          {/* Datos del comprobante */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-cobre-700">
                {comprobante.tipo_label.replace(' Electrónica', '')}
              </p>
              <p className={`font-mono text-lg font-bold ${tachado}`}>{comprobante.serie_numero}</p>
              <p className="text-xs text-aurea-navy/60">{fechaTexto}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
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
              {comprobante.cliente.mesa_codigo && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-cobre-700">
                  <UtensilsCrossed className="w-3.5 h-3.5 text-aurea-copper" aria-hidden="true" />
                  {comprobante.cliente.mesa_codigo}
                </span>
              )}
            </div>
          </div>

          {/* Cliente */}
          <section className="rounded-xl bg-aurea-ivory border border-aurea-champagne/70 p-3 flex flex-col gap-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-aurea-navy/60">
                <User className="w-3.5 h-3.5 text-aurea-copper" aria-hidden="true" />
                Cliente
              </span>
              {comprobante.cliente.tipo_documento && (
                <span className="font-mono text-xs font-semibold text-cobre-700">
                  {comprobante.cliente.tipo_documento} {comprobante.cliente.numero_documento}
                </span>
              )}
            </div>
            <p className="text-sm font-bold break-words">{comprobante.cliente.nombre}</p>
            {comprobante.cliente.direccion && (
              <p className="text-xs text-aurea-navy/70 leading-snug">{comprobante.cliente.direccion}</p>
            )}
          </section>

          <Perforacion />

          {/* Detalle */}
          <div>
            <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-aurea-navy/60 pb-1.5 border-b border-cobre-200">
              <span>Detalle</span>
              <span>Importe</span>
            </div>
            <ul className="divide-y divide-cobre-200/70">
              {comprobante.items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3 py-2.5">
                  <span className="w-9 h-8 rounded-lg bg-cobre-100 text-cobre-800 grid place-items-center text-sm font-bold tabular-nums shrink-0">
                    {item.cantidad}×
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">{item.descripcion}</p>
                    <p className="text-xs text-aurea-navy/60 tabular-nums">{formatPEN(item.precio_unitario)} c/u</p>
                  </div>
                  <span className="text-sm font-bold tabular-nums whitespace-nowrap">
                    {formatPEN(item.importe_total)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <Perforacion />

          {/* Liquidación */}
          <div className="flex flex-col gap-1.5 text-sm text-aurea-navy/80">
            <div className="flex justify-between gap-3">
              <span>Subtotal del consumo</span>
              <span className="tabular-nums whitespace-nowrap">{monto(comprobante.totales.subtotal_consumo)}</span>
            </div>
            {Math.abs(comprobante.totales.descuento) > 0 && (
              <div className="flex justify-between gap-3 text-estado-error-700 font-medium">
                <span>{comprobante.totales.descuento_motivo || 'Descuento aplicado'}</span>
                <span className="tabular-nums whitespace-nowrap">− {monto(comprobante.totales.descuento)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span>Operación gravada</span>
              <span className="tabular-nums whitespace-nowrap">{monto(comprobante.totales.base_imponible)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>IGV (18%)</span>
              <span className="tabular-nums whitespace-nowrap">{monto(comprobante.totales.igv)}</span>
            </div>
          </div>

          {/* Medio de pago */}
          <div className="flex items-start gap-2.5 rounded-xl bg-aurea-champagne/30 p-3 text-sm">
            <CreditCard className="w-5 h-5 text-cobre-700 mt-px shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-cobre-700">
                {esNotaCredito ? 'Medio de pago original' : 'Medio de pago'}
              </p>
              <p className="font-semibold">{comprobante.pago.metodo_nombre}</p>
              {comprobante.pago.numero_operacion && (
                <p className="text-xs text-aurea-navy/60">Operación n.º {comprobante.pago.numero_operacion}</p>
              )}
            </div>
          </div>

          <p className="flex items-center justify-center gap-2 text-xs text-aurea-navy/70 text-center">
            <ShieldCheck className="w-4 h-4 text-estado-ok-600" aria-hidden="true" />
            Comprobante electrónico válido para fines tributarios
          </p>
        </div>
      </article>

      {/* Acciones: una primaria y dos secundarias */}
      <div className="flex flex-col gap-2.5">
        <Button
          type="button"
          onClick={handleDownloadPdf}
          disabled={!pdfDisponible}
          loading={!pdfDisponible && !pdfError}
          leftIcon={
            pdfDisponible ? (
              <Download className="w-4 h-4" aria-hidden="true" />
            ) : pdfError ? (
              <FileX className="w-4 h-4" aria-hidden="true" />
            ) : undefined
          }
          className="w-full disabled:bg-tinta-100 disabled:text-tinta-500 disabled:opacity-100"
        >
          {pdfDisponible ? 'Descargar PDF' : pdfError ? 'PDF no disponible' : 'Preparando el PDF…'}
        </Button>
        <AvisoEstadoPdf estado={comprobante.documento_digital?.estado} demorado={pdfDemorado} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-tactil px-3 rounded-xl text-sm font-semibold border border-aurea-copper/50 bg-white text-aurea-navy shadow-sm hover:bg-aurea-champagne/25 transition-colors active:scale-[0.98]"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            Consultar al local
          </a>
          <Button type="button" variant="outline" onClick={onCopiarEnlace} leftIcon={enlaceCopiado ? <CheckCircle2 className="w-4 h-4 text-estado-ok-600" aria-hidden="true" /> : <Link2 className="w-4 h-4" aria-hidden="true" />}>
            {enlaceCopiado ? 'Enlace copiado' : 'Copiar enlace'}
          </Button>
        </div>
      </div>
    </div>
  );
};
