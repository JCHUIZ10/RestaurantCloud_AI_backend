import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, FileText, Lock } from 'lucide-react';
import { Button, EstadoError, EstadoVacio, Skeleton, useToast } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';
import { BalancePreArqueoDTO, CerrarCajaRequest, ReporteZDTO } from '@/types/caja';
import { cajaService } from '@/services/serviceAdapter';
import { BalancePreArqueoView } from '../components/cierre/BalancePreArqueoView';
import { ModalArqueoConteo } from '../components/cierre/ModalArqueoConteo';
import { ReporteZCerradoView } from '../components/cierre/ReporteZCerradoView';
import { useCerrarSesion } from '@/shared/hooks/useCerrarSesion';
import { CLASE_TARJETA } from '../components/cierre/estilosCierre';

// Códigos del backend que indican que el estado de la caja cambió mientras el cajero trabajaba
const ERR_CAJA_NO_ABIERTA = 'ERR_CAJA_NO_ABIERTA';
const ERR_DISCREPANCIA_SIN_JUSTIFICAR = 'ERR_DISCREPANCIA_SIN_JUSTIFICAR';
const ERR_SALON_CON_MESAS_ACTIVAS = 'ERR_SALON_CON_MESAS_ACTIVAS';

export const CajeroTurnoCierrePage: React.FC = () => {
  const navigate = useNavigate();
  const cerrarSesion = useCerrarSesion();

  // Estados de datos
  const [balance, setBalance] = useState<BalancePreArqueoDTO | null>(null);
  const [reporteEmitido, setReporteEmitido] = useState<ReporteZDTO | null>(null);
  // 'cierre': el Z que acaba de generar el cajero; 'consulta': el último Z pedido de forma explícita
  const [modoReporte, setModoReporte] = useState<'cierre' | 'consulta'>('cierre');
  const [cargandoUltimoZ, setCargandoUltimoZ] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [isSubmittingCierre, setIsSubmittingCierre] = useState<boolean>(false);

  // Control de modal de arqueo (Vista 2)
  const [isModalArqueoOpen, setIsModalArqueoOpen] = useState<boolean>(false);
  const abriendoArqueoRef = useRef<boolean>(false);

  // Avisos globales: la página los pide con los tonos de siempre y se traducen a los del sistema de avisos
  const { mostrar } = useToast();
  const showToast = useCallback(
    (tipo: 'success' | 'error' | 'info', mensaje: string) => mostrar(mensaje, tipo === 'success' ? 'ok' : tipo),
    [mostrar]
  );

  // Vuelve a consultar el balance y lo deja en el estado. Devuelve el balance vigente
  // o null si la consulta falló (el estado previo se conserva).
  const refrescarBalance = useCallback(async (): Promise<BalancePreArqueoDTO | null> => {
    try {
      const res = await cajaService.getBalancePreArqueo();
      if (res?.exito && res.datos) {
        setBalance(res.datos);
        return res.datos;
      }
    } catch {
      // Silencioso: el llamador decide qué hacer con null
    }
    return null;
  }, []);

  // Carga de datos:
  // 1. Si hay caja abierta -> cargar Balance Pre-Arqueo (Vista 1).
  // 2. Solo si el backend confirma ERR_CAJA_NO_ABIERTA -> vista "No hay un turno abierto".
  // 3. Cualquier otro fallo (red, 500, 401) NO equivale a "caja cerrada": se muestra error con reintento.
  const cargarDatos = useCallback(async () => {
    setLoading(true);
    setErrorCarga(null);
    try {
      const resBalance = await cajaService.getBalancePreArqueo();

      if (resBalance.exito && resBalance.datos) {
        setBalance(resBalance.datos);
        setReporteEmitido(null);
        return;
      }

      if (resBalance.errores?.[0]?.codigo !== ERR_CAJA_NO_ABIERTA) {
        setErrorCarga(
          resBalance.errores?.[0]?.mensaje || 'No se pudo consultar el balance de caja con el servidor.'
        );
        return;
      }

      // Sin caja abierta no se muestra ningún Reporte Z de forma automática: el último Z de la sede puede
      // ser de otro día u otro cajero. El Z "recién cerrado" llega solo desde la respuesta de cerrarTurno;
      // el resto de las veces se consulta de forma explícita (consultarUltimoZ).
      setBalance(null);
      setReporteEmitido(null);
    } catch (err) {
      console.error('Error al sincronizar datos de caja:', err);
      setErrorCarga('Error al sincronizar el balance de caja con el servidor.');
      showToast('error', 'Error al sincronizar el balance de caja con el servidor.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Short Polling del balance (cada 4.0s) mientras la caja esté abierta. Sigue activo con el modal
  // de arqueo abierto para que el esperado no quede congelado; se pausa solo mientras se envía el cierre.
  const hayBalance = balance !== null;
  useEffect(() => {
    if (reporteEmitido || isSubmittingCierre || !hayBalance) return;

    // Con la pestaña oculta no se consulta; al volver a verla se actualiza de inmediato
    const pollingCierreInterval = setInterval(() => {
      if (document.visibilityState === 'visible') void refrescarBalance();
    }, 4000);
    const alVolverAVer = () => {
      if (document.visibilityState === 'visible') void refrescarBalance();
    };
    document.addEventListener('visibilitychange', alVolverAVer);

    return () => {
      clearInterval(pollingCierreInterval);
      document.removeEventListener('visibilitychange', alVolverAVer);
    };
  }, [reporteEmitido, isSubmittingCierre, hayBalance, refrescarBalance]);

  // Abre el modal de arqueo con el balance recién consultado, para que el esperado
  // autorrellenado sea el vigente y no el de la carga inicial de la página.
  const abrirArqueo = useCallback(async () => {
    if (abriendoArqueoRef.current) return;
    abriendoArqueoRef.current = true;
    try {
      const vigente = await refrescarBalance();
      if (!vigente) {
        showToast('error', 'No se pudo actualizar el balance de caja. Verifique la conexión e intente nuevamente.');
        return;
      }
      if (!vigente.salon_al_dia) {
        showToast(
          'error',
          `No es posible iniciar el arqueo: hay ${vigente.mesas_activas_pendientes} mesas activas en el salón.`
        );
        return;
      }
      setIsModalArqueoOpen(true);
    } finally {
      abriendoArqueoRef.current = false;
    }
  }, [refrescarBalance, showToast]);

  // Atajos de teclado: F8 inicia el arqueo; Esc cierra el modal o, desde el balance, vuelve al POS.
  // (F9 para confirmar el cierre vive en el modal)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F8') {
        e.preventDefault();
        if (!reporteEmitido && !isModalArqueoOpen && hayBalance) {
          void abrirArqueo();
        }
      } else if (e.key === 'Escape') {
        if (isModalArqueoOpen) {
          if (!isSubmittingCierre) {
            e.preventDefault();
            setIsModalArqueoOpen(false);
          }
        } else if (hayBalance && !reporteEmitido) {
          e.preventDefault();
          navigate(ROUTES.CAJERO_POS);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reporteEmitido, isModalArqueoOpen, hayBalance, isSubmittingCierre, abrirArqueo, navigate]);

  // Manejador: Iniciar Arqueo (Abre ModalArqueoConteo)
  const handleIniciarArqueo = () => {
    void abrirArqueo();
  };

  // Manejador: Confirmar y Cerrar Turno (Cierre Formal Z)
  // Al completarse exitosamente, muestra la vista oficial del Reporte Z cerrado (Vista 3)
  const handleConfirmarCierre = async (req: CerrarCajaRequest) => {
    setIsSubmittingCierre(true);
    try {
      const resp = await cajaService.cerrarTurno(req);

      if (resp.exito && resp.datos) {
        setIsModalArqueoOpen(false);
        setBalance(null);
        setModoReporte('cierre');
        setReporteEmitido(resp.datos);
        showToast(
          'success',
          `¡Turno #${String(resp.datos.turno_correlativo).padStart(3, '0')} cerrado con éxito!`
        );
        return;
      }

      const error = resp.errores?.[0];
      const errorMsg = error?.mensaje || 'No se pudo completar el cierre de caja.';

      if (error?.codigo === ERR_CAJA_NO_ABIERTA) {
        // Otro terminal o pestaña ya cerró el turno: se sincroniza para mostrar el Reporte Z real
        setIsModalArqueoOpen(false);
        showToast('info', 'Este turno ya fue cerrado desde otro terminal.');
        void cargarDatos();
      } else if (error?.codigo === ERR_SALON_CON_MESAS_ACTIVAS) {
        setIsModalArqueoOpen(false);
        await refrescarBalance();
        showToast('error', errorMsg);
      } else if (error?.codigo === ERR_DISCREPANCIA_SIN_JUSTIFICAR) {
        // El esperado cambió mientras el cajero contaba: el modal se recalcula con el balance nuevo
        await refrescarBalance();
        showToast('error', 'El efectivo esperado cambió; revise el monto contado y la justificación.');
      } else {
        showToast('error', errorMsg);
      }
    } catch {
      showToast('error', 'Fallo de comunicación al registrar el cierre Z.');
    } finally {
      setIsSubmittingCierre(false);
    }
  };

  // Manejador: Acciones posteriores al Reporte Z (Vista 3)
  const handleIrAperturaNuevoTurno = () => {
    navigate(ROUTES.CAJERO_POS);
  };

  const handleCerrarSesion = cerrarSesion;

  const handleVolverPos = () => {
    navigate(ROUTES.CAJERO_POS);
  };

  // Consulta explícita del último Reporte Z de la sede (no es el "recién cerrado")
  const consultarUltimoZ = async () => {
    if (cargandoUltimoZ) return;
    setCargandoUltimoZ(true);
    try {
      const res = await cajaService.getUltimoReporteZ();
      if (res.exito && res.datos) {
        setModoReporte('consulta');
        setReporteEmitido(res.datos);
      } else if (res.exito) {
        showToast('info', 'Aún no hay reportes Z registrados en esta sede.');
      } else {
        showToast('error', res.errores?.[0]?.mensaje || 'No se pudo consultar el último Reporte Z.');
      }
    } catch {
      showToast('error', 'No se pudo consultar el último Reporte Z.');
    } finally {
      setCargandoUltimoZ(false);
    }
  };

  const handleVolverDeConsulta = () => {
    setReporteEmitido(null);
    setModoReporte('cierre');
  };

  // Todas las pantallas comparten el fondo marfil y el margen de las demás páginas de caja
  const contenedor = 'relative -m-3 sm:-m-4 p-3 sm:p-4 pb-20 min-h-[calc(100%+1.5rem)] sm:min-h-[calc(100%+2rem)] bg-aurea-ivory text-aurea-navy';

  if (loading) {
    return (
      <div className={contenedor} role="status" aria-label="Calculando el balance del turno">
        <div className="space-y-4">
          <Skeleton className="h-20" />
          <div className="grid grid-cols-2 xl:grid-cols-[1.5fr_1fr_1.1fr_1fr] gap-3">
            <Skeleton className="h-40 col-span-2 md:col-span-1" />
            <Skeleton className="h-40 col-span-2 md:col-span-1" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
          <Skeleton className="h-16" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      </div>
    );
  }

  // Fallo de comunicación: no se asume nada sobre el estado de la caja
  if (errorCarga && !reporteEmitido && !balance) {
    return (
      <div className={contenedor}>
        <div className={`${CLASE_TARJETA} max-w-xl mx-auto mt-6`}>
          <EstadoError
            titulo="No se pudo consultar el estado de la caja"
            mensaje={errorCarga}
            onReintentar={() => void cargarDatos()}
          />
        </div>
      </div>
    );
  }

  // Si no hay reporte emitido ni balance de caja abierta (caja no aperturada)
  if (!reporteEmitido && !balance) {
    return (
      <div className={contenedor}>
        <div className={`${CLASE_TARJETA} max-w-xl mx-auto mt-6`}>
          <EstadoVacio
            icono={Lock}
            titulo="No hay un turno de caja abierto"
            descripcion="Para hacer el arqueo y el cierre, primero abre el turno desde el monitor de caja."
            accion={
              <div className="flex flex-col sm:flex-row items-stretch gap-2">
                <Button size="lg" onClick={() => navigate(ROUTES.CAJERO_POS)}>
                  Ir al monitor de caja
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => void consultarUltimoZ()}
                  loading={cargandoUltimoZ}
                  leftIcon={!cargandoUltimoZ ? <FileText className="w-4 h-4" aria-hidden="true" /> : undefined}
                >
                  {cargandoUltimoZ ? 'Consultando…' : 'Consultar el último Reporte Z'}
                </Button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className={contenedor}>

      {/* VISTA 3: Si el turno ya fue cerrado formalmente, se renderiza el Reporte Z Oficial Digital */}
      {reporteEmitido ? (
        <ReporteZCerradoView
          reporte={reporteEmitido}
          modo={modoReporte}
          onVolver={handleVolverDeConsulta}
          onIrAperturaNuevoTurno={handleIrAperturaNuevoTurno}
          onCerrarSesion={handleCerrarSesion}
        />
      ) : balance ? (
        /* VISTA 1: Pre-Arqueo y Balance Operativo del Turno */
        <BalancePreArqueoView
          balance={balance}
          onIniciarArqueo={handleIniciarArqueo}
          onVolverPos={handleVolverPos}
        />
      ) : null}

      {/* VISTA 2: Modal de Arqueo y Conciliación (1040px). Se monta solo al abrirse para que cada
          apertura nazca con el esperado vigente y con monto, notas y justificación reiniciados. */}
      {!reporteEmitido && balance && isModalArqueoOpen && (
        <ModalArqueoConteo
          isOpen={isModalArqueoOpen}
          balance={balance}
          onClose={() => setIsModalArqueoOpen(false)}
          onConfirmarCierre={handleConfirmarCierre}
          isSubmitting={isSubmittingCierre}
        />
      )}
    </div>
  );
};
