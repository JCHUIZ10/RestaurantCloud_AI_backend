import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { ROUTES } from '@/router/routes.constants';
import {
  EstadoCajaSesionDTO,
  MesaCajaMonitorDTO,
  CajaMetricasPosDTO,
  CajaTurnoDTO,
  PrecuentaResponseDTO,
  SubcuentaComandaDTO,
  ProcesarCobroFiscalResponseDTO,
} from '@/types/caja';
import {
  cajaService,
} from '@/services/serviceAdapter';

import { ModalAperturaTurno } from '../components/apertura/ModalAperturaTurno';
import { ModalBloqueoTurnoPrevio } from '../components/apertura/ModalBloqueoTurnoPrevio';
import { MonitorCajaPosView } from '../components/monitor/MonitorCajaPosView';
import { ModalCobroFiscalPos } from '../components/cobro/ModalCobroFiscalPos';
import { ModalPrecuentaCompleta } from '@/modules/mozo/components/precuenta/ModalPrecuentaCompleta';
import { ModalDividirCuenta } from '@/modules/mozo/components/split/ModalDividirCuenta';
import type { DividirCuentaResponseDTO } from '@/types/mozo';
import { useCerrarSesion } from '@/shared/hooks/useCerrarSesion';
import { usePollingSeguro } from '@/shared/hooks/usePollingSeguro';
import { BannerSinConexion } from '@/components/feedback/BannerSinConexion';

export const CajeroPosPage: React.FC = () => {
  const navigate = useNavigate();
  const cerrarSesion = useCerrarSesion();
  const usuario = useAuthStore((s) => s.usuario);

  // Estados de datos
  const [session, setSession] = useState<EstadoCajaSesionDTO | null>(null);
  const [mesas, setMesas] = useState<MesaCajaMonitorDTO[]>([]);
  const [metricas, setMetricas] = useState<CajaMetricasPosDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isSubmittingApertura, setIsSubmittingApertura] = useState<boolean>(false);

  // Modales Canónicos Unificados
  const [mesaPrecuentaActiva, setMesaPrecuentaActiva] = useState<MesaCajaMonitorDTO | null>(null);
  const [mesaDividirActiva, setMesaDividirActiva] = useState<MesaCajaMonitorDTO | null>(null);
  const [mesaCobroFiscalActiva, setMesaCobroFiscalActiva] = useState<MesaCajaMonitorDTO | null>(null);
  const [subcuentaCobroFiscalActiva, setSubcuentaCobroFiscalActiva] = useState<SubcuentaComandaDTO | null>(null);
  const [precuentaFiscalActiva, setPrecuentaFiscalActiva] = useState<PrecuentaResponseDTO | null>(null);

  // Toast de feedback
  const [toast, setToast] = useState<{ tipo: 'success' | 'error' | 'info'; mensaje: string } | null>(null);

  const showToast = (tipo: 'success' | 'error' | 'info', mensaje: string) => {
    setToast({ tipo, mensaje });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Polling de mesas y métricas cada 3,5 s: sin solapar consultas, pausado con la pestaña oculta y
  // descartando respuestas anteriores a una recarga propia (ver `cargarDatos`).
  const pollingMesas = usePollingSeguro(
    async () => {
      const [resMesas, resMetricas] = await Promise.all([
        cajaService.getMesasMonitor(),
        cajaService.getMetricasPos(),
      ]);
      if (!resMesas?.exito || !resMesas.datos) throw new Error('Mesas no disponibles');
      return { mesas: resMesas.datos, metricas: resMetricas?.exito ? resMetricas.datos : null };
    },
    ({ mesas: nuevasMesas, metricas: nuevasMetricas }) => {
      setMesas(nuevasMesas);
      if (nuevasMetricas) setMetricas(nuevasMetricas);
    },
    { intervaloMs: 3500 }
  );

  // Estado de sesión/turno cada 10 s; solo reemplaza la sesión si cambió algo relevante
  const pollingSesion = usePollingSeguro(
    async () => {
      const resSession = await cajaService.getEstadoSesion();
      if (!resSession?.exito || !resSession.datos) throw new Error('Sesión no disponible');
      return resSession.datos;
    },
    (nuevaSesion) => {
      setSession((prev) => {
        if (!prev) return nuevaSesion;
        if (
          prev.estado_caja !== nuevaSesion.estado_caja ||
          prev.turno_activo?.id !== nuevaSesion.turno_activo?.id ||
          (prev.turno_activo &&
            nuevaSesion.turno_activo &&
            (prev.turno_activo.total_ventas !== nuevaSesion.turno_activo.total_ventas ||
              prev.turno_activo.efectivo_actual !== nuevaSesion.turno_activo.efectivo_actual))
        ) {
          return nuevaSesion;
        }
        return prev;
      });
    },
    { intervaloMs: 10000 }
  );

  const sinConexion = pollingMesas.sinConexion;
  const { invalidar: invalidarMesas } = pollingMesas;
  const { invalidar: invalidarSesion } = pollingSesion;

  // Carga completa de caja (inicial y tras cada acción). Lo que el polling tenga en curso es anterior: se descarta.
  const cargarDatos = useCallback(async () => {
    invalidarMesas();
    invalidarSesion();
    try {
      const [resSession, resMesas, resMetricas] = await Promise.all([
        cajaService.getEstadoSesion(),
        cajaService.getMesasMonitor(),
        cajaService.getMetricasPos(),
      ]);

      if (resSession.exito && resSession.datos) {
        setSession(resSession.datos);
      }
      if (resMesas.exito && resMesas.datos) {
        setMesas(resMesas.datos);
      }
      if (resMetricas.exito && resMetricas.datos) {
        setMetricas(resMetricas.datos);
      }
    } catch (err) {
      console.error('Error al cargar datos de caja:', err);
      showToast('error', 'Error al sincronizar el estado de la terminal de caja.');
    } finally {
      setLoading(false);
    }
  }, [invalidarMesas, invalidarSesion]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Atajo de teclado global F4: abre la página de comprobantes del turno (CU-CAJA-04)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F4') {
        e.preventDefault();
        navigate(ROUTES.CAJERO_COMPROBANTES);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  // Manejador de Apertura de Turno (Vista 1)
  const handleConfirmarApertura = async (monto: number, notas?: string) => {
    setIsSubmittingApertura(true);
    try {
      const resp = await cajaService.abrirTurno({
        monto_apertura: monto,
        notas,
      });

      if (resp.exito && resp.datos) {
        showToast(
          'success',
          `¡Turno #${String(resp.datos.correlativo).padStart(3, '0')} aperturado con éxito! Fondo registrado: S/ ${monto.toFixed(2)}.`
        );
        await cargarDatos();
      } else {
        const errorMsg = resp.errores?.[0]?.mensaje || 'No se pudo aperturar el turno.';
        showToast('error', errorMsg);
        await cargarDatos();
      }
    } catch {
      showToast('error', 'Fallo de comunicación al registrar la apertura.');
    } finally {
      setIsSubmittingApertura(false);
    }
  };

  // 1. Abrir Modal Canónico de Precuenta (CU-MOZO-08 / CU-CAJA-02)
  const handleAbrirPrecuenta = (mesa: MesaCajaMonitorDTO) => {
    setMesaPrecuentaActiva(mesa);
  };

  // 2. Abrir Modal Canónico de Dividir Cuenta (CU-MOZO-09 / CU-CAJA-04)
  const handleAbrirDividir = (mesa: MesaCajaMonitorDTO) => {
    setMesaDividirActiva(mesa);
  };

  // 3. Abrir Emisión de Comprobante Fiscal (CU-CAJA-03)
  const handleAbrirEmitirComprobante = async (mesa: MesaCajaMonitorDTO, subcuenta?: SubcuentaComandaDTO) => {
    let precuentaData: PrecuentaResponseDTO | null = null;
    try {
      const res = await cajaService.getPrecuentaMesa(mesa.id);
      if (res.exito && res.datos) {
        precuentaData = res.datos;
        setPrecuentaFiscalActiva(res.datos);
      } else {
        setPrecuentaFiscalActiva(null);
      }
    } catch {
      setPrecuentaFiscalActiva(null);
    }
    const mesaConPedido: MesaCajaMonitorDTO = {
      ...mesa,
      pedido_id: mesa.pedido_id || precuentaData?.pedido_id,
    };
    setMesaCobroFiscalActiva(mesaConPedido);
    setSubcuentaCobroFiscalActiva(subcuenta || null);
  };

  // Manejador tras notificar precuenta en mesa (Conmuta a CUENTA PEDIDA)
  const handlePrecuentaNotificada = async (mesaId: string, totalNeto: number) => {
    try {
      const resp = await cajaService.conmutarACuentaPedida(mesaId);
      if (resp.exito && resp.datos) {
        showToast(
          'success',
          `Mesa ${resp.datos.numero} conmutada a CUENTA PEDIDA (Esperando Comprobante). Total fijado: S/ ${totalNeto.toFixed(2)}.`
        );
      }
    } catch {
      showToast('error', 'Error al actualizar el estado de la mesa a Cuenta Pedida.');
    } finally {
      setMesaPrecuentaActiva(null);
      await cargarDatos();
    }
  };

  // Manejador tras confirmar división de cuenta en mesa (Conmuta a CUENTA PEDIDA con subcuentas)
  const handleDivisionConfirmada = async (datos: DividirCuentaResponseDTO) => {
    try {
      showToast(
        'success',
        `Mesa ${datos.mesa_numero} subdividida en ${datos.partes} cuentas. Estado conmutado a CUENTA PEDIDA (Esperando Comprobante).`
      );
    } catch {
      showToast('error', 'Error al registrar la subdivisión de cuenta en la comanda.');
    } finally {
      setMesaDividirActiva(null);
      await cargarDatos();
    }
  };

  // Manejador tras emitir comprobante fiscal (CU-CAJA-03)
  const handleComprobanteEmitido = async (response: ProcesarCobroFiscalResponseDTO) => {
    await cargarDatos();
    if (response.mesa_liberada) {
      showToast(
        'success',
        `Comprobante ${response.serie_numero} emitido exitosamente por S/ ${response.total_cobrado.toFixed(2)}. ¡Mesa ${response.mesa_numero} liberada!`
      );
      setMesaCobroFiscalActiva(null);
      setSubcuentaCobroFiscalActiva(null);
      setPrecuentaFiscalActiva(null);
    } else {
      showToast(
        'info',
        `Comprobante ${response.serie_numero} emitido por S/ ${response.total_cobrado.toFixed(2)}. Quedan ${response.subcuentas_pendientes} subcuentas pendientes en Mesa ${response.mesa_numero}.`
      );
      if (mesaCobroFiscalActiva) {
        const res = await cajaService.getPrecuentaMesa(mesaCobroFiscalActiva.id);
        if (res.exito && res.datos) {
          setPrecuentaFiscalActiva(res.datos);
        }
      }
      setSubcuentaCobroFiscalActiva(null);
    }
  };

  // Manejador de Notificar a Administración (Vista 2)
  const handleNotificarAdmin = async (): Promise<boolean> => {
    try {
      const resp = await cajaService.notificarTurnoPrevioPendiente();
      if (resp.exito) {
        showToast(
          'info',
          resp.datos?.ya_notificado
            ? 'La administración ya fue avisada de este turno pendiente y aún no lo atiende.'
            : 'Aviso registrado: la administración ha sido notificada para resolver el cierre del turno pendiente.'
        );
        return true;
      }
      showToast('error', resp.errores?.[0]?.mensaje || 'No se pudo avisar a la administración.');
    } catch {
      showToast('error', 'No se pudo avisar a la administración. Inténtalo nuevamente.');
    }
    return false;
  };

  if (loading || !session || !metricas) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-aurea-copper mb-3" />
        <p className="text-sm font-medium">Verificando estado de la terminal de caja...</p>
      </div>
    );
  }

  // Determinación de la Vista Canónica
  const turnoActivo: CajaTurnoDTO | null = session.turno_activo || null;
  const currentUserId = usuario?.id || '';
  const isTurnoPrevioDeOtroCajero =
    turnoActivo !== null && turnoActivo.cajero_id !== currentUserId;
  const isCajaCerrada = session.estado_caja === 'cerrada' && !turnoActivo;
  const isPosDesbloqueado = turnoActivo !== null && !isTurnoPrevioDeOtroCajero;


  return (
    <div className="relative min-h-full pb-20">
      {/* Toast Flotante */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-medium flex items-center gap-2.5 animate-in slide-in-from-top-3 max-w-md ${
            toast.tipo === 'success'
              ? 'bg-emerald-900/90 text-emerald-100 border-emerald-600'
              : toast.tipo === 'error'
              ? 'bg-rose-900/90 text-rose-100 border-rose-600'
              : 'bg-slate-900/90 text-slate-100 border-slate-700'
          }`}
        >
          {toast.tipo === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.mensaje}</span>
        </div>
      )}

      {sinConexion && <BannerSinConexion onReintentar={pollingMesas.refrescar} />}

      {/* Contenido Base del Monitor POS (Atenuado si está bloqueado, plenamente interactivo si está desbloqueado) */}
      <div className={!isPosDesbloqueado ? 'opacity-30 pointer-events-none filter blur-[1px]' : ''}>
        {turnoActivo ? (
        <MonitorCajaPosView
          turnoActivo={turnoActivo}
          mesas={mesas}
          metricas={metricas}
          onAbrirPrecuenta={handleAbrirPrecuenta}
          onAbrirDividir={handleAbrirDividir}
          onEmitirComprobante={handleAbrirEmitirComprobante}
          onAbrirHistorialComprobantes={() => navigate(ROUTES.CAJERO_COMPROBANTES)}
          onProcederCierre={() => {
            showToast('info', 'Redirigiendo a Arqueo y Cierre Z (CU-CAJA-05)...');
            navigate(ROUTES.CAJERO_TURNO);
          }}
        />
        ) : (
          // Sin turno abierto no hay monitor que mostrar: solo se ve el modal de apertura
          <div className="min-h-[60vh]" />
        )}
      </div>

      {/* VISTA 1: Modal de Apertura de Turno (Gating Central con Backdrop Oscuro 75%) */}
      {isCajaCerrada && (
        <ModalAperturaTurno
          isOpen={true}
          correlativoProyectado={session.correlativo_proyectado}
          sedeNombre={session.sede_nombre}
          onConfirmarApertura={handleConfirmarApertura}
          onCerrarSesion={cerrarSesion}
          isSubmitting={isSubmittingApertura}
        />
      )}

      {/* VISTA 2: Bloqueo de Pantalla por Conflicto 409 (Turno Previo Pendiente de Cierre) */}
      {isTurnoPrevioDeOtroCajero && (
        <ModalBloqueoTurnoPrevio
          isOpen={true}
          turnoActivo={turnoActivo}
          onNotificarAdmin={handleNotificarAdmin}
          contactoAdministracion={session.contacto_administracion}
          onCerrarSesion={cerrarSesion}
        />
      )}

      {/* MODAL 1: Precuenta Completa en Mesa (Reutilización Canónica de CU-MOZO-08) */}
      {mesaPrecuentaActiva && (
        <ModalPrecuentaCompleta
          isOpen={Boolean(mesaPrecuentaActiva)}
          onClose={() => setMesaPrecuentaActiva(null)}
          mesaId={mesaPrecuentaActiva.id}
          mesaEstadoActual={mesaPrecuentaActiva.estado}
          onCuentaNotificada={handlePrecuentaNotificada}
          actor="cajero"
        />
      )}

      {/* MODAL 2: Dividir Cuenta en Mesa (Reutilización Canónica de CU-MOZO-09) */}
      {mesaDividirActiva && (
        <ModalDividirCuenta
          isOpen={Boolean(mesaDividirActiva)}
          onClose={() => setMesaDividirActiva(null)}
          mesaId={mesaDividirActiva.id}
          onDivisionConfirmada={handleDivisionConfirmada}
          actor="cajero"
        />
      )}

      {/* MODAL 3: Emisión de Comprobante Fiscal SUNAT (CU-CAJA-03 Oficial) */}
      {mesaCobroFiscalActiva && (
        <ModalCobroFiscalPos
          isOpen={Boolean(mesaCobroFiscalActiva)}
          mesa={mesaCobroFiscalActiva}
          subcuenta={subcuentaCobroFiscalActiva}
          precuenta={precuentaFiscalActiva}
          onClose={() => {
            setMesaCobroFiscalActiva(null);
            setSubcuentaCobroFiscalActiva(null);
            setPrecuentaFiscalActiva(null);
          }}
          onComprobanteEmitido={handleComprobanteEmitido}
        />
      )}

    </div>
  );
};
