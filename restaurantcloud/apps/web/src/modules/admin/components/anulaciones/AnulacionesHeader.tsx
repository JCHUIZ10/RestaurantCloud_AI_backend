import React from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  AlertTriangle,
  LayoutGrid,
  FileSpreadsheet,
  FileX2,
  RefreshCw,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { AnulacionesKPIsDTO } from '@/types/admin';
import { Button, IconButton, PageHeader, Pestanas, TarjetaIndicador } from '@/components/ui';

interface AnulacionesHeaderProps {
  fecha: string;
  onCambiarFecha: (nuevaFecha: string) => void;
  /** null = sin datos confiables (cargando por primera vez o la carga falló) */
  kpis: AnulacionesKPIsDTO | null;
  onRecargar?: () => void;
  /** Abre el modal de exportación a Excel */
  onExportar?: () => void;
  cargando?: boolean;
}

const getFechaIso = (d: Date): string => {
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

type AtajoFecha = 'hoy' | 'ayer' | 'otra';

const formatearPEN = (n: number) => `S/ ${n.toFixed(2)}`;

export const AnulacionesHeader: React.FC<AnulacionesHeaderProps> = ({
  fecha,
  onCambiarFecha,
  kpis,
  onRecargar,
  onExportar,
  cargando = false,
}) => {
  // Se recalculan en cada render para que "Hoy" siga siendo correcto si la pestaña queda abierta pasada la medianoche
  const ahora = new Date();
  const hoyIso = getFechaIso(ahora);
  const ayer = new Date(ahora);
  ayer.setDate(ayer.getDate() - 1);
  const ayerIso = getFechaIso(ayer);
  // Las cadenas ISO (AAAA-MM-DD) se comparan correctamente en orden alfabético
  const esDiaActualOFuturo = fecha >= hoyIso;
  const atajo: AtajoFecha = fecha === hoyIso ? 'hoy' : fecha === ayerIso ? 'ayer' : 'otra';

  const formatearFechaCabecera = (f: string) => {
    const partes = f.split('-');
    if (partes.length === 3) {
      const fechaObj = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
      const nombreMes = fechaObj.toLocaleString('es-PE', { month: 'long' });
      const dia = partes[2];
      const anio = partes[0];
      const prefijo = f === hoyIso ? 'Hoy, ' : f === ayerIso ? 'Ayer, ' : '';
      return `${prefijo}${dia} de ${nombreMes} ${anio}`;
    }
    return f;
  };

  const moverDia = (delta: number) => {
    const partes = fecha.split('-');
    if (partes.length === 3) {
      const d = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
      d.setDate(d.getDate() + delta);
      onCambiarFecha(getFechaIso(d));
    }
  };

  const sinDatos = 'Sin datos por ahora';

  return (
    <div className="space-y-6">
      <PageHeader
        icono={FileX2}
        titulo="Auditoría de anulaciones"
        descripcion="Platos y comandas canceladas en salón, con su tiempo de espera y lo que se perdió en cocina."
        acciones={
          <div className="grid grid-cols-2 gap-2 w-full md:w-auto md:flex">
            {onRecargar && (
              <Button
                variant="outline"
                onClick={onRecargar}
                disabled={cargando}
                leftIcon={<RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} aria-hidden="true" />}
              >
                {cargando ? 'Actualizando…' : 'Actualizar'}
              </Button>
            )}
            {onExportar && (
              <Button
                variant="primary"
                onClick={onExportar}
                leftIcon={<FileSpreadsheet className="w-4 h-4" aria-hidden="true" />}
              >
                Exportar a Excel
              </Button>
            )}
          </div>
        }
      />

      {/* Día que se está viendo */}
      <div className="flex flex-col items-start gap-2 md:flex-row md:flex-wrap md:items-center">
        <div className="inline-flex w-full md:w-auto items-center justify-between rounded-xl bg-white border border-aurea-champagne/70 shadow-sm">
          <IconButton etiqueta="Día anterior" icono={ChevronLeft} onClick={() => moverDia(-1)} />
          <span className="flex items-center gap-2 px-2 text-sm font-semibold text-aurea-navy whitespace-nowrap">
            <Calendar className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
            {formatearFechaCabecera(fecha)}
          </span>
          <IconButton
            etiqueta="Día siguiente"
            icono={ChevronRight}
            onClick={() => moverDia(1)}
            disabled={esDiaActualOFuturo}
          />
        </div>
        <Pestanas<AtajoFecha>
          etiqueta="Atajos de fecha"
          valor={atajo}
          onCambiar={(v) => onCambiarFecha(v === 'ayer' ? ayerIso : hoyIso)}
          opciones={[
            { valor: 'hoy', etiqueta: 'Hoy' },
            { valor: 'ayer', etiqueta: 'Ayer' },
          ]}
        />
      </div>

      {/* Indicadores del día */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <TarjetaIndicador
          tono="cobre"
          icono={FileX2}
          etiqueta="Anulaciones"
          valor={kpis ? kpis.total_anulaciones : '—'}
          unidad={kpis ? (kpis.total_anulaciones === 1 ? 'registro' : 'registros') : undefined}
          detalle={
            !kpis ? (
              sinDatos
            ) : kpis.pendientes_revision > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {kpis.pendientes_revision} por revisar
              </span>
            ) : kpis.total_anulaciones === 0 ? (
              'Nada por revisar'
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Todas revisadas
              </span>
            )
          }
        />
        <TarjetaIndicador
          tono="error"
          icono={TrendingDown}
          etiqueta="Monto"
          valor={kpis ? formatearPEN(kpis.monto_total) : '—'}
          detalle={kpis ? 'Venta cancelada en salón' : sinDatos}
        />
        <TarjetaIndicador
          tono={!kpis ? 'navy' : kpis.con_merma_cantidad > 0 ? 'alerta' : 'ok'}
          icono={AlertTriangle}
          etiqueta="Con pérdida"
          valor={kpis ? kpis.con_merma_cantidad : '—'}
          unidad={kpis ? (kpis.con_merma_cantidad === 1 ? 'plato' : 'platos') : undefined}
          detalle={
            !kpis
              ? sinDatos
              : kpis.costo_merma_total > 0
              ? `Insumos: ${formatearPEN(kpis.costo_merma_total)}`
              : 'Sin pérdida de insumos'
          }
        />
        <TarjetaIndicador
          tono="navy"
          icono={LayoutGrid}
          etiqueta="Mesas"
          valor={kpis ? kpis.mesas_afectadas : '—'}
          unidad={kpis ? (kpis.mesas_afectadas === 1 ? 'afectada' : 'afectadas') : undefined}
          detalle={kpis ? 'Con mesas unidas' : sinDatos}
        />
      </div>
    </div>
  );
};
