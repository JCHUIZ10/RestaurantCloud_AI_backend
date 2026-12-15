import React, { useId, useState } from 'react';
import { FileText, CheckCircle2, AlertTriangle, Download, Printer, ShieldCheck, Eye } from 'lucide-react';
import { Modal, Button, EstadoBadge } from '@/components/ui';
import { cn } from '@/shared/utils';
import { ReporteZDTO } from '@/types/caja';
import { TurnoCajaResumenDTO, VisarTurnoRequestDTO, LevantarObservacionRequestDTO } from '@/types/admin';
import { ReporteZDocumento } from '@/modules/caja/components/cierre/ReporteZDocumento';
import { useDescargaReporteZ } from '@/modules/caja/components/cierre/useDescargaReporteZ';

interface ModalVisorReporteZAdminProps {
  isOpen: boolean;
  turno: TurnoCajaResumenDTO | null;
  reporteZ: ReporteZDTO | null;
  onClose: () => void;
  onVisarTurno: (turnoId: string, req: VisarTurnoRequestDTO) => Promise<void>;
  onLevantarObservacion?: (turnoId: string, req: LevantarObservacionRequestDTO) => Promise<void>;
  isSubmitting?: boolean;
}

const MIN_CARACTERES_OBSERVACION = 10;

const CLASE_CAMPO =
  'w-full rounded-xl border border-aurea-champagne bg-white px-3 py-2.5 text-sm text-aurea-navy placeholder:text-aurea-navy/50 resize-none disabled:opacity-60';

/** Opción grande del resultado de la auditoría (radio nativo dentro de una tarjeta) */
const OpcionResultado: React.FC<{
  activa: boolean;
  tono: 'ok' | 'error';
  onSeleccionar: () => void;
  icono: React.ReactNode;
  texto: string;
}> = ({ activa, tono, onSeleccionar, icono, texto }) => (
  <label
    className={cn(
      'flex-1 min-h-11 flex items-center gap-2 rounded-xl border-2 px-3 text-sm font-semibold cursor-pointer focus-within:ring-2 focus-within:ring-aurea-copper/50',
      activa
        ? tono === 'ok'
          ? 'border-estado-ok-600 bg-estado-ok-50 text-estado-ok-800'
          : 'border-estado-error-600 bg-estado-error-50 text-estado-error-800'
        : 'border-aurea-champagne bg-white text-aurea-navy/70'
    )}
  >
    <input
      type="radio"
      name="resultado-visado"
      checked={activa}
      onChange={onSeleccionar}
      className={tono === 'ok' ? 'accent-emerald-700' : 'accent-rose-700'}
    />
    {icono}
    <span>{texto}</span>
  </label>
);

/**
 * Visor del Reporte Z archivado y visado gerencial. El documento es el mismo que ve el cajero al cerrar;
 * debajo, la administración deja su conformidad o la observación del turno.
 */
export const ModalVisorReporteZAdmin: React.FC<ModalVisorReporteZAdminProps> = ({
  isOpen,
  turno,
  reporteZ,
  onClose,
  onVisarTurno,
  onLevantarObservacion,
  isSubmitting = false,
}) => {
  const [conforme, setConforme] = useState<boolean>(true);
  const [notasAuditoria, setNotasAuditoria] = useState<string>('');
  const [notasResolucion, setNotasResolucion] = useState<string>('');
  const idBase = useId();
  // El propietario no entra por /caja (solo cajero y admin_local): el PDF se pide por la ruta de finanzas
  const { descargando, descargadoExito, errorDescarga, descargar } = useDescargaReporteZ(
    reporteZ,
    reporteZ ? `/admin/finanzas/turnos/${reporteZ.caja_id}/reporte-z/pdf` : undefined
  );

  if (!isOpen || !turno) return null;

  const notas = notasAuditoria.trim();
  // Sin Reporte Z archivado la nota es la única constancia: se exige también al dar la conformidad
  const exigeNotas = !conforme || !reporteZ;
  const observacionValida = !exigeNotas || notas.length >= MIN_CARACTERES_OBSERVACION;
  const caracteresFaltantes = Math.max(0, MIN_CARACTERES_OBSERVACION - notas.length);
  const observado = turno.revisado && turno.visado_conforme === false;
  const observacionPendiente = observado && !turno.observacion_resuelta;
  const resolucion = notasResolucion.trim();
  const resolucionValida = resolucion.length >= MIN_CARACTERES_OBSERVACION;

  const handleSubmitResolucion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolucionValida || isSubmitting || !onLevantarObservacion) return;
    await onLevantarObservacion(turno.id, { notas: resolucion });
  };

  const handleSubmitVisado = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!observacionValida || isSubmitting) return;
    await onVisarTurno(turno.id, { conforme, notas_auditoria: notas });
  };

  const etiquetaEstado = !turno.revisado
    ? 'Pendiente de auditoría'
    : observacionPendiente
    ? 'Observado · por resolver'
    : observado
    ? 'Observado y resuelto'
    : 'Conforme y auditado';
  const tonoEstado = !turno.revisado ? 'alerta' : observacionPendiente ? 'error' : 'ok';

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!isSubmitting}
      cabeceraMarina
      tamano="xl"
      icono={FileText}
      etiqueta="Documento fiscal inmutable"
      titulo={`Reporte Z oficial · Turno #${String(turno.correlativo).padStart(3, '0')}`}
      descripcion={`${reporteZ?.local_nombre ?? 'Turno de caja'} · Cajero ${turno.cajero_nombre}`}
      pie={
        <>
          <Button
            variant="outline"
            onClick={() => void descargar()}
            disabled={!reporteZ}
            loading={descargando}
            leftIcon={<Download className="w-4 h-4" aria-hidden="true" />}
          >
            {descargando ? 'Descargando PDF…' : descargadoExito ? '✓ PDF descargado' : 'Descargar Reporte Z en PDF'}
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cerrar visor
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {errorDescarga && (
          <div
            role="alert"
            className="rounded-xl bg-estado-error-50 border border-estado-error-200 text-estado-error-800 p-3 text-sm flex items-center justify-between gap-3 flex-wrap"
          >
            <span>No se pudo descargar el PDF del Reporte Z. Intenta nuevamente o imprime esta página como respaldo.</span>
            <Button variant="danger" size="sm" onClick={() => window.print()} leftIcon={<Printer className="w-4 h-4" aria-hidden="true" />}>
              Imprimir página
            </Button>
          </div>
        )}

        {reporteZ ? (
          <ReporteZDocumento reporte={reporteZ} />
        ) : (
          <div
            role="status"
            className="rounded-xl bg-estado-alerta-50 border border-estado-alerta-200 text-estado-alerta-800 p-4 text-sm flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Este turno no tiene un Reporte Z archivado
              {turno.revisado ? '.' : '. Puedes visarlo dejando una nota que explique en qué se basa tu revisión.'}
            </span>
          </div>
        )}

        {/* Visado gerencial */}
        <section className="rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)] p-4 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-8 h-8 rounded-lg grid place-items-center bg-cobre-100 text-cobre-700">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <h3 className="font-serif font-bold text-xl mr-auto text-aurea-navy">Visado y conformidad gerencial</h3>
            <EstadoBadge
              tono={tonoEstado}
              icono={tonoEstado === 'error' ? AlertTriangle : tonoEstado === 'ok' ? CheckCircle2 : ShieldCheck}
            >
              {etiquetaEstado}
            </EstadoBadge>
          </div>

          {turno.revisado ? (
            <div className="space-y-3 text-sm text-aurea-navy/80">
              <p>
                Visado por <strong className="text-aurea-navy">{turno.revisado_por_nombre ?? 'Administración'}</strong>
                {turno.revisado_at ? ` el ${new Date(turno.revisado_at).toLocaleString('es-PE')}` : ''}
              </p>
              {turno.notas_auditoria && (
                <p className="rounded-xl bg-aurea-ivory border border-aurea-champagne px-3 py-2 italic">
                  &ldquo;{turno.notas_auditoria}&rdquo;
                </p>
              )}
              {turno.observacion_resuelta && (
                <div className="rounded-xl bg-estado-ok-50 border border-estado-ok-200 text-estado-ok-800 p-3 space-y-1">
                  <p>
                    Observación resuelta por <strong>{turno.observacion_resuelta_por_nombre ?? 'Administración'}</strong>
                    {turno.observacion_resuelta_at ? ` el ${new Date(turno.observacion_resuelta_at).toLocaleString('es-PE')}` : ''}
                  </p>
                  {turno.observacion_resolucion && <p className="italic">&ldquo;{turno.observacion_resolucion}&rdquo;</p>}
                </div>
              )}
              {observacionPendiente && onLevantarObservacion && (
                <form
                  onSubmit={handleSubmitResolucion}
                  className="rounded-xl bg-estado-error-50 border border-estado-error-200 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label htmlFor={`${idBase}-resolucion`} className="text-sm font-semibold text-estado-error-800">
                      Cómo se resolvió la observación<span aria-hidden="true"> *</span>
                    </label>
                    <span className={cn('text-xs font-semibold', resolucionValida ? 'text-estado-ok-700' : 'text-estado-error-700')}>
                      {resolucionValida
                        ? '✓ Válido'
                        : `Mínimo ${MIN_CARACTERES_OBSERVACION} caracteres (faltan ${MIN_CARACTERES_OBSERVACION - resolucion.length})`}
                    </span>
                  </div>
                  <textarea
                    id={`${idBase}-resolucion`}
                    rows={2}
                    value={notasResolucion}
                    onChange={(e) => setNotasResolucion(e.target.value)}
                    maxLength={1000}
                    disabled={isSubmitting}
                    placeholder="Ej. El cajero presentó el comprobante faltante y el monto cuadra."
                    className={CLASE_CAMPO}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    loading={isSubmitting}
                    disabled={!resolucionValida}
                    leftIcon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                  >
                    {isSubmitting ? 'Guardando…' : 'Levantar observación'}
                  </Button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmitVisado} className="space-y-3">
              <fieldset className="flex gap-2 flex-col sm:flex-row" disabled={isSubmitting}>
                <legend className="sr-only">Resultado de la auditoría</legend>
                <OpcionResultado
                  activa={conforme}
                  tono="ok"
                  onSeleccionar={() => setConforme(true)}
                  icono={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                  texto="Conforme"
                />
                <OpcionResultado
                  activa={!conforme}
                  tono="error"
                  onSeleccionar={() => setConforme(false)}
                  icono={<Eye className="w-4 h-4" aria-hidden="true" />}
                  texto="Observado"
                />
              </fieldset>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label htmlFor={`${idBase}-notas`} className="text-sm font-semibold text-aurea-navy">
                    {!conforme ? 'Motivo de la observación' : 'Notas de la auditoría'}
                    {conforme && reporteZ && <span className="font-normal text-aurea-navy/70"> (opcional)</span>}
                    {exigeNotas && <span aria-hidden="true"> *</span>}
                  </label>
                  {exigeNotas && (
                    <span className={cn('text-xs font-semibold', observacionValida ? 'text-estado-ok-700' : 'text-estado-error-700')}>
                      {observacionValida
                        ? '✓ Válido'
                        : `Mínimo ${MIN_CARACTERES_OBSERVACION} caracteres (faltan ${caracteresFaltantes})`}
                    </span>
                  )}
                </div>
                <textarea
                  id={`${idBase}-notas`}
                  rows={2}
                  value={notasAuditoria}
                  onChange={(e) => setNotasAuditoria(e.target.value)}
                  maxLength={1000}
                  disabled={isSubmitting}
                  placeholder={
                    conforme
                      ? 'Ej. Arqueo verificado contra el lote POS y los comprobantes emitidos.'
                      : 'Explica por qué el turno queda observado (diferencia sin sustento, comprobantes faltantes, etc.).'
                  }
                  className={CLASE_CAMPO}
                />
              </div>

              <Button
                type="submit"
                variant={conforme ? 'primary' : 'danger'}
                loading={isSubmitting}
                disabled={!observacionValida}
                leftIcon={
                  conforme ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />
                }
              >
                {conforme ? 'Marcar turno auditado y conforme' : 'Registrar observación del turno'}
              </Button>
            </form>
          )}
        </section>
      </div>
    </Modal>
  );
};
