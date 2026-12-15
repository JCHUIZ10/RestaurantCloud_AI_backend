import React from 'react';
import { ArrowLeft, CheckCircle2, FileDown, Info, Lock, LogOut, Printer, ShieldCheck, Sparkles } from 'lucide-react';
import { Button, EstadoBadge } from '@/components/ui';
import { ReporteZDTO } from '@/types/caja';
import { ReporteZDocumento } from './ReporteZDocumento';
import { useDescargaReporteZ } from './useDescargaReporteZ';

interface ReporteZCerradoViewProps {
  reporte: ReporteZDTO;
  /**
   * 'cierre': el Z que el cajero acaba de generar (banner de éxito y acciones de fin de turno).
   * 'consulta': un Z ya archivado que se abre a demanda (banner informativo y botón para volver).
   */
  modo?: 'cierre' | 'consulta';
  onVolver?: () => void;
  onIrAperturaNuevoTurno: () => void;
  onCerrarSesion: () => void;
}

export const ReporteZCerradoView: React.FC<ReporteZCerradoViewProps> = ({
  reporte,
  modo = 'cierre',
  onVolver,
  onIrAperturaNuevoTurno,
  onCerrarSesion,
}) => {
  const esConsulta = modo === 'consulta';
  const { descargando, descargadoExito, errorDescarga, descargar: handleDescargarPdf } = useDescargaReporteZ(reporte);
  const numeroTurno = String(reporte.turno_correlativo).padStart(3, '0');

  const fechaCierreStr = new Date(reporte.fecha_cierre).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="space-y-4 max-w-4xl mx-auto animate-in fade-in duration-300">
      {esConsulta ? (
        /* Banner de consulta: documento archivado, no un cierre recién hecho */
        <div
          role="status"
          className="rounded-xl bg-estado-info-100 text-estado-info-800 p-4 flex items-center gap-3 print:hidden"
        >
          <Info className="w-6 h-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold text-sm">Consulta del último Reporte Z · turno #{numeroTurno}</p>
            <p className="text-xs">
              Cajero: {reporte.cajero_nombre} · cerrado el {fechaCierreStr}. Documento archivado e inmutable.
            </p>
          </div>
        </div>
      ) : (
        /* Banner superior de confirmación del cierre */
        <div
          role="status"
          className="rounded-xl bg-estado-ok-50 border border-estado-ok-200 text-estado-ok-800 p-4 flex flex-wrap items-center gap-3 print:hidden"
        >
          <CheckCircle2 className="w-7 h-7 shrink-0" aria-hidden="true" />
          <div className="mr-auto min-w-0">
            <p className="font-bold">Turno #{numeroTurno} cerrado con éxito</p>
            <p className="text-sm">Reporte Z emitido de forma inmutable · terminal cerrada.</p>
          </div>
          <EstadoBadge tono="ok" icono={Lock} className="bg-white">
            Terminal bloqueada
          </EstadoBadge>
        </div>
      )}

      {errorDescarga && (
        <div
          role="alert"
          className="rounded-xl bg-estado-error-50 border border-estado-error-200 text-estado-error-800 p-3 text-sm flex flex-wrap items-center justify-between gap-3 print:hidden"
        >
          <span>No se pudo descargar el PDF del Reporte Z. Intenta de nuevo o imprime esta página como respaldo.</span>
          <Button
            variant="danger"
            size="sm"
            onClick={() => window.print()}
            leftIcon={<Printer className="w-4 h-4" aria-hidden="true" />}
          >
            Imprimir página
          </Button>
        </div>
      )}

      {descargadoExito && (
        <div
          role="status"
          className="rounded-xl bg-estado-info-100 text-estado-info-800 p-3 text-sm flex items-center gap-2 animate-in slide-in-from-top-2 print:hidden"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Reporte Z en PDF generado y guardado en tu dispositivo.</span>
        </div>
      )}

      <ReporteZDocumento
        reporte={reporte}
        pie={(
          <footer className="p-4 sm:p-5 bg-aurea-ivory flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                onClick={handleDescargarPdf}
                loading={descargando}
                leftIcon={!descargando ? <FileDown className="w-4 h-4 text-cobre-600" aria-hidden="true" /> : undefined}
              >
                {descargando ? 'Descargando PDF…' : 'Descargar PDF'}
              </Button>
              <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-aurea-navy/70">
                <ShieldCheck className="w-4 h-4 text-estado-ok-700" aria-hidden="true" />
                Archivado y disponible para la administración
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {esConsulta ? (
                <>
                  <Button variant="ghost" onClick={onVolver} leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}>
                    Volver
                  </Button>
                  <Button size="lg" onClick={onIrAperturaNuevoTurno}>
                    Ir al monitor de caja
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={onCerrarSesion} leftIcon={<LogOut className="w-4 h-4" aria-hidden="true" />}>
                    Cerrar sesión
                  </Button>
                  <Button
                    size="lg"
                    onClick={onIrAperturaNuevoTurno}
                    leftIcon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
                  >
                    Ir a apertura de nuevo turno
                  </Button>
                </>
              )}
            </div>
          </footer>
        )}
      />
    </div>
  );
};
