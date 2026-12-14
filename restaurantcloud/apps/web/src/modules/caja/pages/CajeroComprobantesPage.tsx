import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Receipt, RefreshCw } from 'lucide-react';
import { Button, EstadoBadge, EstadoError, EstadoVacio, Skeleton, useToast } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';
import { cajaService } from '@/services/serviceAdapter';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';
import { cn } from '@/shared/utils';
import type {
  ComprobanteHistorialItemDTO,
  EmitirNotaCreditoResponseDTO,
  EstadoHistorialComprobantes,
  HistorialComprobantesResponseDTO,
  MedioPagoCodigo,
} from '@/types/caja';
import { ResumenTurnoComprobantes } from '../components/comprobantes/ResumenTurnoComprobantes';
import { FiltrosHistorialComprobantes } from '../components/comprobantes/FiltrosHistorialComprobantes';
import { TablaHistorialComprobantes } from '../components/comprobantes/TablaHistorialComprobantes';
import { DrawerDetalleComprobante } from '../components/comprobantes/DrawerDetalleComprobante';
import { ModalEmisionNotaCredito } from '../components/comprobantes/ModalEmisionNotaCredito';

const FILAS_POR_PAGINA = 10;

type TipoFiltro = 'todos' | 'boleta' | 'factura' | 'nota_venta';
type MedioFiltro = 'todos' | MedioPagoCodigo;

const ESTADOS: EstadoHistorialComprobantes[] = ['vigente', 'anulado', 'nota_credito', 'todos'];
const TIPOS: TipoFiltro[] = ['todos', 'boleta', 'factura', 'nota_venta'];
const MEDIOS: MedioFiltro[] = ['todos', 'efectivo', 'tarjeta', 'billetera_digital'];

const ESTADO_DEFECTO: EstadoHistorialComprobantes = 'vigente';

/** Valor del parámetro de la URL si es uno de los permitidos; si no, el valor por defecto. */
function elegir<T extends string>(valor: string | null, permitidos: readonly T[], defecto: T): T {
  return permitidos.includes(valor as T) ? (valor as T) : defecto;
}

interface ErrorCarga {
  codigo?: string;
  mensaje: string;
}

export const CajeroComprobantesPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Los filtros viven en la URL: sobreviven a un refresco y funcionan con el botón Atrás.
  const estado = elegir(searchParams.get('estado'), ESTADOS, ESTADO_DEFECTO);
  const tipo = elegir(searchParams.get('tipo'), TIPOS, 'todos');
  const medio = elegir(searchParams.get('medio'), MEDIOS, 'todos');
  const busqueda = searchParams.get('q') ?? '';
  const pagina = Math.max(1, Number(searchParams.get('pagina')) || 1);

  const [recarga, setRecarga] = useState(0);
  const claveSolicitud = `${searchParams.toString()}#${recarga}`;

  const [datos, setDatos] = useState<HistorialComprobantesResponseDTO | null>(null);
  const [errorCarga, setErrorCarga] = useState<ErrorCarga | null>(null);
  const [claveCargada, setClaveCargada] = useState<string | null>(null);
  const cargando = claveCargada !== claveSolicitud;

  const [seleccionado, setSeleccionado] = useState<ComprobanteHistorialItemDTO | null>(null);
  const [comprobanteParaAnular, setComprobanteParaAnular] = useState<ComprobanteHistorialItemDTO | null>(null);

  const { mostrar } = useToast();
  const notificar = useCallback(
    (tipoToast: 'success' | 'error', mensaje: string) => mostrar(mensaje, tipoToast === 'success' ? 'ok' : 'error'),
    [mostrar]
  );

  // Carga del historial. Una respuesta de una consulta anterior se descarta si los filtros ya cambiaron.
  useEffect(() => {
    let vigente = true;

    cajaService
      .getHistorialComprobantes({ estado, tipo, medio_pago: medio, q: busqueda, pagina, limite: FILAS_POR_PAGINA })
      .then((res) => {
        if (!vigente) return;
        if (res.exito && res.datos) {
          setDatos(res.datos);
          setErrorCarga(null);
        } else {
          setErrorCarga({
            codigo: res.errores?.[0]?.codigo,
            mensaje: res.errores?.[0]?.mensaje || 'No se pudo cargar el historial de comprobantes.',
          });
        }
        setClaveCargada(claveSolicitud);
      })
      .catch((err) => {
        if (!vigente) return;
        setErrorCarga({ mensaje: mensajeDeErrorApi(err, 'No se pudo cargar el historial de comprobantes.') });
        setClaveCargada(claveSolicitud);
      });

    return () => {
      vigente = false;
    };
  }, [claveSolicitud, estado, tipo, medio, busqueda, pagina]);

  const actualizarFiltros = useCallback(
    (cambios: Partial<{ estado: EstadoHistorialComprobantes; tipo: TipoFiltro; medio: MedioFiltro; q: string; pagina: number }>) => {
      const siguiente = {
        estado,
        tipo,
        medio,
        q: busqueda,
        // Cambiar cualquier filtro vuelve a la primera página
        pagina: cambios.pagina ?? 1,
        ...cambios,
      };

      const params = new URLSearchParams();
      if (siguiente.estado !== ESTADO_DEFECTO) params.set('estado', siguiente.estado);
      if (siguiente.tipo !== 'todos') params.set('tipo', siguiente.tipo);
      if (siguiente.medio !== 'todos') params.set('medio', siguiente.medio);
      if (siguiente.q) params.set('q', siguiente.q);
      if (siguiente.pagina > 1) params.set('pagina', String(siguiente.pagina));
      setSearchParams(params);
    },
    [estado, tipo, medio, busqueda, setSearchParams]
  );

  // F4 vuelve al POS (la misma tecla que lo abre); no actúa mientras se emite una nota de crédito.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key !== 'F4' || comprobanteParaAnular) return;
      e.preventDefault();
      navigate(ROUTES.CAJERO_POS);
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [navigate, comprobanteParaAnular]);

  const verDocumento = (token?: string | null) => {
    if (!token) {
      notificar('error', 'Este documento todavía no tiene un enlace digital disponible.');
      return;
    }
    window.open(ROUTES.COMPROBANTE_DIRECTO(token), '_blank', 'noopener,noreferrer');
  };

  const iniciarAnulacion = (comprobante: ComprobanteHistorialItemDTO) => {
    // El detalle se cierra: la emisión de la NC se hace sobre una sola capa
    setSeleccionado(null);
    setComprobanteParaAnular(comprobante);
  };

  const alEmitirNotaCredito = (nc: EmitirNotaCreditoResponseDTO) => {
    notificar('success', `Nota de Crédito ${nc.serie_numero} emitida. Comprobante ${nc.documento_modificado} anulado.`);
    setRecarga((n) => n + 1);
  };

  const recargar = () => setRecarga((n) => n + 1);

  // La fila abierta se mantiene al día con la lista recargada
  const filaSeleccionada = seleccionado
    ? datos?.comprobantes.find((c) => c.id === seleccionado.id) ?? seleccionado
    : null;

  const turno = datos?.turno;
  const cajaCerrada = errorCarga?.codigo === 'ERR_CAJA_CERRADA';

  return (
    <div className="relative -m-3 sm:-m-4 p-3 sm:p-4 pb-20 min-h-[calc(100%+1.5rem)] sm:min-h-[calc(100%+2rem)] space-y-4 bg-aurea-ivory text-aurea-navy">
      <header className="p-4 flex flex-wrap items-center gap-3 rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
        <span className="w-11 h-11 rounded-xl bg-aurea-navy text-aurea-champagne grid place-items-center shrink-0">
          <Receipt className="w-6 h-6" aria-hidden="true" />
        </span>
        <div className="mr-auto min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif font-bold text-2xl leading-none">Comprobantes</h1>
            {turno && (
              <EstadoBadge tono="ok">Turno #{String(turno.correlativo).padStart(3, '0')} abierto</EstadoBadge>
            )}
          </div>
          <p className="text-xs text-aurea-navy/70 mt-1">
            {turno ? turno.cajero_nombre : 'Ventas del turno y notas de crédito'}
          </p>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Button
            variant="outline"
            onClick={recargar}
            disabled={cargando}
            aria-label="Actualizar listado"
            leftIcon={<RefreshCw className={cn('w-4 h-4', cargando && 'motion-safe:animate-spin')} aria-hidden="true" />}
          >
            <span className="hidden sm:inline">Actualizar</span>
          </Button>
          <Button
            onClick={() => navigate(ROUTES.CAJERO_POS)}
            title="Volver al punto de venta (F4)"
            leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
          >
            Volver a caja
          </Button>
        </div>
      </header>

      {/* Sin turno abierto */}
      {cajaCerrada && (
        <div className="rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
          <EstadoVacio
            icono={Receipt}
            titulo="No hay un turno de caja abierto"
            descripcion="Abre un turno desde el punto de venta para registrar y consultar comprobantes."
            accion={<Button onClick={() => navigate(ROUTES.CAJERO_POS)}>Ir al punto de venta</Button>}
          />
        </div>
      )}

      {/* Error de carga con datos previos o sin ellos */}
      {errorCarga && !cajaCerrada && (
        <div className="rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
          <EstadoError mensaje={errorCarga.mensaje} onReintentar={recargar} />
        </div>
      )}

      {/* Primera carga */}
      {!datos && !errorCarga && (
        <div className="space-y-3" aria-busy="true" aria-label="Cargando comprobantes">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40" />
            ))}
          </div>
          <Skeleton className="h-28" />
          <Skeleton className="h-72" />
        </div>
      )}

      {datos && !cajaCerrada && (
        <>
          <ResumenTurnoComprobantes
            resumen={datos.resumen}
            medioActivo={medio}
            onSeleccionarMedio={(m) => actualizarFiltros({ medio: m })}
          />

          <FiltrosHistorialComprobantes
            estado={estado}
            tipo={tipo}
            medio={medio}
            medios={datos.resumen.por_medio.filter((m) => m.mostrar)}
            busqueda={busqueda}
            conteos={{
              vigentes: datos.resumen.vigentes_count,
              anulados: datos.resumen.anulados_count,
              notasCredito: datos.resumen.notas_credito.count,
            }}
            onCambiarEstado={(e) => actualizarFiltros({ estado: e })}
            onCambiarTipo={(t) => actualizarFiltros({ tipo: t })}
            onCambiarMedio={(m) => actualizarFiltros({ medio: m })}
            onBuscar={(q) => actualizarFiltros({ q })}
          />

          <TablaHistorialComprobantes
            comprobantes={datos.comprobantes}
            paginacion={datos.paginacion}
            seleccionadoId={filaSeleccionada?.id ?? null}
            cargando={cargando}
            onSeleccionar={setSeleccionado}
            onVerDocumento={verDocumento}
            onAnular={iniciarAnulacion}
            onCambiarPagina={(p) => actualizarFiltros({ pagina: p })}
          />

          <p className="text-sm text-aurea-navy/70 text-center">
            <span className="font-semibold text-aurea-navy">Normativa SUNAT:</span> los comprobantes emitidos son
            inmutables; las rectificaciones requieren una Nota de Crédito.
          </p>
        </>
      )}

      <DrawerDetalleComprobante
        comprobante={filaSeleccionada}
        onCerrar={() => setSeleccionado(null)}
        onVerDocumento={verDocumento}
        onAnular={iniciarAnulacion}
        onContactoActualizado={recargar}
      />

      {comprobanteParaAnular && (
        <ModalEmisionNotaCredito
          isOpen
          comprobanteId={comprobanteParaAnular.id}
          onClose={() => setComprobanteParaAnular(null)}
          onNotaCreditoEmitida={alEmitirNotaCredito}
        />
      )}
    </div>
  );
};
