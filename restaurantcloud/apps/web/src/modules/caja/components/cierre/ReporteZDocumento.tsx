import React from 'react';
import { DetalleNotasCreditoTurno } from './DetalleNotasCreditoTurno';
import { DetalleEgresosCajaTurno } from './DetalleEgresosCajaTurno';
import { ResumenRecargosTurno } from './ResumenRecargosTurno';
import { Banknote, Building2, CreditCard, Receipt, ShieldAlert, Smartphone, type LucideIcon } from 'lucide-react';
import { ReporteZDTO } from '@/types/caja';
import { cn, formatPEN } from '@/shared/utils';
import { CLASE_TARJETA } from './estilosCierre';
import { esMedioVisible } from '../../utils/mediosVisibles';

const ETIQUETA_TIPO_COMPROBANTE: Record<'boleta' | 'factura' | 'nota_venta', string> = {
  boleta: 'Boletas',
  factura: 'Facturas',
  nota_venta: 'Notas de venta',
};

/** Dato del reporte: rótulo y cifra; `tono` lo pinta de verde o rojo cuando importa (discrepancia). */
const Dato: React.FC<{
  rotulo: React.ReactNode;
  children: React.ReactNode;
  tono?: 'ok' | 'error';
}> = ({ rotulo, children, tono }) => (
  <div
    className={cn(
      'rounded-xl border p-3 text-center',
      tono === 'ok' && 'border-estado-ok-200 bg-estado-ok-50 text-estado-ok-800',
      tono === 'error' && 'border-estado-error-200 bg-estado-error-50 text-estado-error-800',
      !tono && 'border-aurea-champagne'
    )}
  >
    <p className={cn('text-xs uppercase flex items-center justify-center gap-1', !tono && 'text-aurea-navy/70')}>
      {rotulo}
    </p>
    <p className="font-bold tabular-nums text-lg">{children}</p>
  </div>
);

const MedioDato: React.FC<{ icono: LucideIcon; color: string; nombre: string; monto: number }> = ({
  icono: Icono,
  color,
  nombre,
  monto,
}) => (
  <Dato
    rotulo={
      <>
        <Icono className={cn('w-3.5 h-3.5', color)} aria-hidden="true" />
        {nombre}
      </>
    }
  >
    {formatPEN(monto)}
  </Dato>
);

const Bloque: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <section className="p-4 sm:p-6 space-y-3">
    <h3 className="text-xs font-bold uppercase tracking-wide text-aurea-navy/70">{titulo}</h3>
    {children}
  </section>
);

const Insignia: React.FC<{ children: React.ReactNode; error?: boolean }> = ({ children, error }) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold',
      error ? 'bg-estado-error-100 text-estado-error-800' : 'bg-aurea-navy/5 text-aurea-navy'
    )}
  >
    {children}
  </span>
);

interface ReporteZDocumentoProps {
  reporte: ReporteZDTO;
  /** Contenido propio de cada pantalla (acciones, botones) dibujado al pie de la tarjeta. */
  pie?: React.ReactNode;
}

/**
 * Tarjeta del Reporte Z oficial del turno. La usan el cajero (al cerrar o consultar su Z) y la
 * administración (al auditar un cierre), para que ambos vean exactamente las mismas cifras.
 */
export const ReporteZDocumento: React.FC<ReporteZDocumentoProps> = ({ reporte, pie }) => {
  const fechaAperturaStr = new Date(reporte.fecha_apertura).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const fechaCierreStr = new Date(reporte.fecha_cierre).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Z cerrado antes de esta regla (sin medios_visibles): se muestran todos los medios, como se cerró.
  const esZAntiguo = reporte.medios_visibles === undefined;
  const mostrarTarjetas = esMedioVisible(reporte.medios_visibles, 'tarjeta');
  const mostrarBilleteras = esMedioVisible(reporte.medios_visibles, 'billetera_digital');
  const mostrarOtros = esZAntiguo || (reporte.otros_medios_total ?? 0) !== 0;
  // Clases literales para que Tailwind las incluya; evita huecos cuando se ocultan medios
  const columnasMedios = 1 + Number(mostrarTarjetas) + Number(mostrarBilleteras) + Number(mostrarOtros);
  const claseGrillaMedios =
    columnasMedios === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : columnasMedios === 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : columnasMedios === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  const isCuadrada = Math.abs(reporte.discrepancia) < 0.001;
  const numeroTurno = String(reporte.turno_correlativo).padStart(3, '0');

  return (
    <article className={cn(CLASE_TARJETA, 'overflow-hidden divide-y divide-cobre-200 text-sm')}>
      {/* Encabezado fiscal */}
      <header className="p-4 sm:p-6 bg-champan-100 text-center space-y-2">
        <span className="inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full bg-white px-3 py-1 text-xs font-semibold">
          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
          {reporte.local_nombre}
          <span aria-hidden="true">·</span>
          RUC {reporte.empresa_ruc}
        </span>
        <h2 className="font-serif font-bold text-xl sm:text-2xl">Reporte Z · cierre formal del turno #{numeroTurno}</h2>
        <p className="text-sm text-aurea-navy/70 flex flex-wrap justify-center gap-x-4 gap-y-1">
          <span>Apertura {fechaAperturaStr}</span>
          <span>Cierre {fechaCierreStr}</span>
          <span>Duración {reporte.duracion_turno}</span>
          <span>
            Cajero <b className="text-aurea-navy">{reporte.cajero_nombre}</b>
          </span>
        </p>
      </header>

      {/* Cierre de rescate: lo ejecutó la administración, no el cajero del turno */}
      {reporte.cierre_forzado && (
        <div className="px-4 sm:px-6 py-3 bg-estado-alerta-50 text-estado-alerta-800 text-sm flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">
              Cierre forzado por administración{reporte.cerrado_por_nombre ? ` — ${reporte.cerrado_por_nombre}` : ''}
            </p>
            {reporte.justificacion_forzado && <p className="italic">&ldquo;{reporte.justificacion_forzado}&rdquo;</p>}
          </div>
        </div>
      )}

      {/* 1. Movimiento y arqueo de efectivo en gaveta */}
      <Bloque titulo="1. Movimiento y arqueo de efectivo en gaveta">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Dato rotulo="Fondo de apertura">{formatPEN(reporte.monto_apertura)}</Dato>
          <Dato rotulo="Efectivo real contado">{formatPEN(reporte.efectivo_real_contado)}</Dato>
          <Dato rotulo="Discrepancia" tono={isCuadrada ? 'ok' : 'error'}>
            {isCuadrada
              ? `${formatPEN(0)} · cuadrada`
              : reporte.discrepancia < 0
              ? `− ${formatPEN(Math.abs(reporte.discrepancia))} · faltante`
              : `+ ${formatPEN(reporte.discrepancia)} · sobrante`}
          </Dato>
        </div>

        <p className="text-sm text-aurea-navy/70">
          Fondo {formatPEN(reporte.monto_apertura)} + ventas en efectivo {formatPEN(reporte.total_ventas_efectivo)}
          {(reporte.total_devoluciones_efectivo ?? 0) > 0 ? ` − devoluciones NC ${formatPEN(reporte.total_devoluciones_efectivo ?? 0)}` : ''}
          {(reporte.total_gastos_caja_efectivo ?? 0) > 0 ? ` − gastos de caja ${formatPEN(reporte.total_gastos_caja_efectivo ?? 0)}` : ''}
          {(reporte.total_compras_caja_efectivo ?? 0) > 0 ? ` − compras de insumos ${formatPEN(reporte.total_compras_caja_efectivo ?? 0)}` : ''} = {formatPEN(reporte.efectivo_esperado)} esperado en gaveta.
        </p>

        {reporte.comentario_discrepancia && (
          <p className="rounded-xl bg-estado-alerta-50 text-estado-alerta-800 p-3 text-sm">
            <b>Justificación registrada:</b> <i>{reporte.comentario_discrepancia}</i>
          </p>
        )}
      </Bloque>

      {/* 2. Total recaudado por medio de pago */}
      <Bloque titulo="2. Total recaudado por medio de pago">
        <div className={cn('grid gap-3', claseGrillaMedios)}>
          <MedioDato
            icono={Banknote}
            color="text-estado-ok-700"
            nombre="Efectivo gaveta"
            monto={reporte.total_efectivo_neto ?? reporte.total_ventas_efectivo}
          />
          {mostrarTarjetas && (
            <MedioDato icono={CreditCard} color="text-cobre-700" nombre="Tarjetas POS" monto={reporte.total_tarjetas_pos} />
          )}
          {mostrarBilleteras && (
            <MedioDato
              icono={Smartphone}
              color="text-estado-info-700"
              nombre="Yape / Plin"
              monto={reporte.total_billeteras_digital}
            />
          )}
          {mostrarOtros && (
            <MedioDato icono={Receipt} color="text-estado-alerta-700" nombre="Otros medios" monto={reporte.otros_medios_total ?? 0.0} />
          )}
        </div>

        <div className="rounded-xl bg-marino text-aurea-ivory p-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold uppercase tracking-wide">Total facturado neto del turno</span>
          <span className="font-serif font-bold text-3xl sm:text-4xl tabular-nums">{formatPEN(reporte.total_neto_facturado)}</span>
        </div>
      </Bloque>

      {/* Consumo vs recargos (solo en Z que lo guardaron y con recargos en el turno) */}
      {(reporte.total_recargos ?? 0) > 0 && (
        <div className="p-4 sm:p-6">
          <ResumenRecargosTurno
            totalNeto={reporte.total_neto_facturado}
            recargoTarjetas={reporte.recargo_tarjetas ?? 0}
            recargoBilleteras={reporte.recargo_billeteras ?? 0}
            totalRecargos={reporte.total_recargos ?? 0}
            ingresoConsumo={reporte.ingreso_consumo ?? reporte.total_neto_facturado}
          />
        </div>
      )}

      {/* 3. Resumen tributario SUNAT */}
      <Bloque titulo="3. Resumen tributario SUNAT">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Dato rotulo="Base imponible gravada">{formatPEN(reporte.base_imponible_gravada)}</Dato>
          <Dato rotulo="IGV 18%">{formatPEN(reporte.igv_18)}</Dato>
          <Dato rotulo="Inafecto / exonerado">{formatPEN(0)}</Dato>
        </div>
      </Bloque>

      {/* 4. Documentos y series emitidas */}
      <Bloque titulo="4. Documentos y series emitidas">
        <div className="flex flex-wrap gap-2">
          <Insignia>{reporte.boletas_emitidas} boletas B001</Insignia>
          <Insignia>{reporte.facturas_emitidas} facturas F001</Insignia>
          <Insignia>{reporte.notas_venta_emitidas} notas de venta NV01</Insignia>
          <Insignia error>{reporte.notas_credito_emitidas} notas de crédito BC01</Insignia>
        </div>
      </Bloque>

      {/* Ventas por tipo de comprobante y descuentos (solo en Z que lo guardaron al cerrar) */}
      {(reporte.ventas_por_tipo?.length ?? 0) > 0 && (
        <Bloque titulo="Ventas vigentes por tipo de comprobante">
          <div className="overflow-x-auto rounded-xl border border-aurea-champagne">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-champan-100 uppercase tracking-wide">
                  <th scope="col" className="px-3 py-2 font-bold">Tipo</th>
                  <th scope="col" className="px-3 py-2 text-center font-bold">Cantidad</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cobre-200">
                {(reporte.ventas_por_tipo ?? []).map((t) => (
                  <tr key={t.tipo}>
                    <td className="px-3 py-2">
                      {ETIQUETA_TIPO_COMPROBANTE[t.tipo]}
                      {t.tipo === 'nota_venta' && (
                        <span className="block text-aurea-navy/70">Documento interno, no es comprobante SUNAT</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center tabular-nums">{t.cantidad}</td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums">{formatPEN(t.monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(reporte.descuentos_turno?.total ?? 0) > 0 && (
            <p className="text-sm text-aurea-navy/80">
              Descuentos y promociones aplicados: <strong>{formatPEN(reporte.descuentos_turno?.total ?? 0)}</strong>{' '}
              en {reporte.descuentos_turno?.comprobantes} comprobante{reporte.descuentos_turno?.comprobantes === 1 ? '' : 's'}.
            </p>
          )}
        </Bloque>
      )}

      {/* Detalle de notas de crédito (solo en Z que lo guardaron al cerrar) */}
      {(reporte.notas_credito_detalle?.length ?? 0) > 0 && (
        <Bloque titulo="Detalle de notas de crédito del turno">
          <DetalleNotasCreditoTurno notas={reporte.notas_credito_detalle ?? []} />
        </Bloque>
      )}

      {/* Gastos y compras pagados con efectivo de la gaveta (solo en Z que los guardaron al cerrar) */}
      {(reporte.gastos_caja_detalle?.length ?? 0) > 0 && (
        <Bloque titulo="Egresos pagados con efectivo de la gaveta">
          <DetalleEgresosCajaTurno egresos={reporte.gastos_caja_detalle ?? []} />
        </Bloque>
      )}

      {/* 5. Notas de cierre y traspaso */}
      {reporte.notas_cierre && (
        <Bloque titulo="5. Notas de cierre y traspaso">
          <p className="italic rounded-xl bg-aurea-ivory border border-aurea-champagne/70 p-3">
            &ldquo;{reporte.notas_cierre}&rdquo;
          </p>
        </Bloque>
      )}

      {pie}
    </article>
  );
};
