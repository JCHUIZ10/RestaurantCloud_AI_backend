import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  CookingPot,
  FileText,
  Info,
  Plus,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { Button, EstadoBadge, Modal } from '@/components/ui';
import { PedidoAnulacionItemDTO } from '@/types/admin';

interface ModalDetalleAnulacionProps {
  isOpen: boolean;
  onClose: () => void;
  anulacion: PedidoAnulacionItemDTO | null;
  onMarcarRevisado: (id: string, notas?: string) => Promise<boolean>;
}

const formatearHora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

const getCategoriaLabel = (cat: string) => {
  switch (cat) {
    case 'demora_cliente':
      return 'Demora o el cliente desistió';
    case 'error_registro':
      return 'Error al digitar o comanda repetida';
    case 'queja_calidad':
      return 'Queja por la calidad';
    case 'cambio_plato':
      return 'Cambio de plato';
    case 'retiro_sin_consumo':
      return 'El cliente se retiró sin consumir';
    default:
      return 'Otro motivo';
  }
};

const getEstadoAnteriorLabel = (est: string) => {
  switch (est) {
    case 'en_cola':
      return 'En cola de cocina';
    case 'en_preparacion':
      return 'En preparación';
    case 'listo':
      return 'Listo para servir';
    case 'servido':
      return 'Ya servido en la mesa';
    default:
      return est;
  }
};

const Seccion: React.FC<{ icono: LucideIcon; titulo: string; children: React.ReactNode }> = ({
  icono: Icono,
  titulo,
  children,
}) => (
  <section className="bg-white rounded-xl border border-aurea-champagne/60 p-4 flex flex-col gap-3">
    <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-aurea-navy/70">
      <span className="w-7 h-7 rounded-lg bg-cobre-100 text-cobre-700 grid place-items-center" aria-hidden="true">
        <Icono className="w-4 h-4" />
      </span>
      {titulo}
    </h4>
    {children}
  </section>
);

const Dato: React.FC<{ etiqueta: string; className?: string; children: React.ReactNode }> = ({
  etiqueta,
  className = '',
  children,
}) => (
  <div className="rounded-lg bg-aurea-ivory border border-aurea-champagne/50 px-3 py-2 min-w-0">
    <dt className="text-xs text-aurea-navy/60">{etiqueta}</dt>
    <dd className={`text-sm font-semibold break-words ${className}`}>{children}</dd>
  </div>
);

export const ModalDetalleAnulacion: React.FC<ModalDetalleAnulacionProps> = ({
  isOpen,
  onClose,
  anulacion,
  onMarcarRevisado,
}) => {
  const [notasSupervision, setNotasSupervision] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [mostrarCampoNotas, setMostrarCampoNotas] = useState(false);

  useEffect(() => {
    if (anulacion) {
      setNotasSupervision(anulacion.notas_supervision || '');
      setMostrarCampoNotas(false);
    }
  }, [anulacion]);

  if (!anulacion) return null;

  const handleRevisarSubmit = async () => {
    setProcesando(true);
    try {
      const ok = await onMarcarRevisado(anulacion.id, notasSupervision.trim() || undefined);
      if (ok) {
        onClose();
      }
    } finally {
      setProcesando(false);
    }
  };

  const demora = anulacion.minutos_espera >= 20;
  const temprana = anulacion.minutos_espera <= 3;

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!procesando}
      tamano="lg"
      cabeceraMarina
      etiqueta={anulacion.codigo}
      titulo={`Anulación de ${anulacion.producto_nombre.replace(/^\d+x\s+/, '')}`}
      descripcion={`${anulacion.mesa_numero} · ${anulacion.mozo_nombre}`}
      accesorio={
        <EstadoBadge tema="oscuro" tono={anulacion.revisado ? 'ok' : 'alerta'} icono={anulacion.revisado ? CheckCircle2 : Clock}>
          {anulacion.revisado ? 'Revisada' : 'Por revisar'}
        </EstadoBadge>
      }
      claseCuerpo="bg-aurea-ivory"
      pie={
        <>
          <Button variant="outline" onClick={onClose} disabled={procesando}>
            Cerrar
          </Button>
          {!anulacion.revisado && (
            <Button
              onClick={handleRevisarSubmit}
              loading={procesando}
              leftIcon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
            >
              {procesando ? 'Guardando…' : 'Marcar como revisada'}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Seccion icono={Building2} titulo="Dónde y quién">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Dato etiqueta="Mesa">{anulacion.mesa_numero}</Dato>
            <Dato etiqueta="Qué se anuló">
              {anulacion.tipo_anulacion === 'item_individual' ? 'Un plato' : 'Toda la comanda'}
            </Dato>
            <Dato etiqueta="Mozo">{anulacion.mozo_nombre}</Dato>
            <Dato etiqueta="Anulado por">{anulacion.anulado_por_nombre}</Dato>
          </dl>
        </Seccion>

        <Seccion icono={Clock} titulo="Cronología">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Dato etiqueta="Pedido a las" className="tabular-nums">{formatearHora(anulacion.pedido_created_at)}</Dato>
            <Dato etiqueta="Anulado a las" className="tabular-nums">{formatearHora(anulacion.anulado_at)}</Dato>
            <Dato etiqueta="Espera" className={`tabular-nums ${demora ? 'text-estado-error-700' : ''}`}>
              {anulacion.minutos_espera} min
            </Dato>
            <Dato etiqueta="Estaba">{getEstadoAnteriorLabel(anulacion.estado_anterior)}</Dato>
          </dl>
          <p
            role="status"
            className={`rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-sm ${
              demora
                ? 'bg-estado-alerta-50 border-estado-alerta-200 text-estado-alerta-900'
                : 'bg-aurea-navy/5 border-aurea-navy/25 text-aurea-navy'
            }`}
          >
            {demora ? (
              <AlertTriangle className="w-5 h-5 mt-px shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5 mt-px shrink-0" aria-hidden="true" />
            )}
            <span>
              {demora
                ? 'La espera superó los 20 minutos. Lo que explicó el mozo coincide con la demora registrada.'
                : temprana
                ? `Se anuló a los ${anulacion.minutos_espera} minutos. Suele ser una corrección rápida de la comanda.`
                : `El pedido llevaba ${anulacion.minutos_espera} minutos en curso cuando se anuló.`}
            </span>
          </p>
        </Seccion>

        <Seccion icono={FileText} titulo="Motivo de la anulación">
          <div>
            <span className="inline-flex items-center rounded-md bg-cobre-100 text-cobre-800 px-2.5 py-1 text-xs font-semibold">
              {getCategoriaLabel(anulacion.motivo_categoria)}
            </span>
          </div>
          <div className="rounded-xl bg-aurea-ivory border border-aurea-champagne/60 p-3.5">
            <p className="text-xs font-semibold text-aurea-navy/60 mb-1">Lo que explicó el mozo</p>
            <p className="font-serif italic text-sm leading-relaxed text-aurea-navy whitespace-pre-wrap">
              &ldquo;{anulacion.motivo_detalle}&rdquo;
            </p>
          </div>
        </Seccion>

        <Seccion icono={CookingPot} titulo="Qué se perdió">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-aurea-champagne/60 bg-aurea-ivory p-3 text-sm">
              <p className="text-xs text-aurea-navy/60">Plato o comanda</p>
              <p className="font-bold">
                {anulacion.producto_nombre}
              </p>
              <p className="text-xs text-aurea-navy/70 mt-0.5 tabular-nums">
                Valor en carta: S/ {anulacion.monto_total.toFixed(2)}
                {anulacion.partida_cocina && ` · Cocina: ${anulacion.partida_cocina}`}
              </p>
            </div>

            {anulacion.es_merma ? (
              <div className="rounded-xl border border-estado-alerta-200 bg-estado-alerta-50 p-3 text-sm text-estado-alerta-900">
                <p className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  Con pérdida de insumos
                </p>
                <p className="mt-1">
                  El plato ya estaba preparado y no se pudo aprovechar. Costo de los insumos:{' '}
                  <strong className="tabular-nums">S/ {(anulacion.costo_merma || 0).toFixed(2)}</strong>.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-estado-ok-200 bg-estado-ok-50 p-3 text-sm text-estado-ok-900">
                <p className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Sin pérdida de insumos
                </p>
                <p className="mt-1">Se canceló a tiempo: no se llegó a cocinar o aún se pudo detener en cocina.</p>
              </div>
            )}
          </div>
        </Seccion>

        <Seccion icono={ShieldCheck} titulo="Revisión del administrador">
          {anulacion.revisado ? (
            <div className="rounded-xl bg-estado-ok-50 border border-estado-ok-200 p-3 text-sm flex flex-col gap-1">
              <p className="flex items-center gap-2 font-semibold text-estado-ok-800">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Revisada por {anulacion.revisado_por_nombre || 'Administración'}
              </p>
              {anulacion.revisado_at && (
                <p className="text-xs text-estado-ok-800/80 tabular-nums">
                  {new Date(anulacion.revisado_at).toLocaleString('es-PE')}
                </p>
              )}
              {anulacion.notas_supervision ? (
                <p className="pt-1 font-serif italic text-aurea-navy">&ldquo;{anulacion.notas_supervision}&rdquo;</p>
              ) : (
                <p className="pt-1 text-aurea-navy/60">Sin observaciones.</p>
              )}
            </div>
          ) : mostrarCampoNotas ? (
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold">
                Nota para el registro <span className="font-normal text-aurea-navy/60">(opcional)</span>
              </span>
              <textarea
                value={notasSupervision}
                onChange={(e) => setNotasSupervision(e.target.value)}
                rows={3}
                placeholder="Ej. Lo hablé con el mozo y con el jefe de cocina…"
                className="w-full p-3 rounded-xl border border-aurea-champagne/70 bg-white text-base md:text-sm text-aurea-navy placeholder:text-aurea-navy/40 focus:outline-none focus:border-aurea-copper"
              />
            </label>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-aurea-navy/70">Un administrador aún no la ha revisado.</p>
              <Button
                variant="ghost"
                onClick={() => setMostrarCampoNotas(true)}
                leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                className="underline"
              >
                Agregar una nota
              </Button>
            </div>
          )}
        </Seccion>
      </div>
    </Modal>
  );
};
