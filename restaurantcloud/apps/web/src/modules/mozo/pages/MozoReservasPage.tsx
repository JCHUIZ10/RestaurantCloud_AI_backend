import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ReservaCardDTO,
  CrearReservaRequestDTO,
  JornadaReservaDTO,
  PoliticasReservaDTO,
  TurnoReserva,
} from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import { ReservasHeader } from '../components/reservas/ReservasHeader';
import { LeyendaReservas } from '../components/reservas/LeyendaReservas';
import { estaPorRecibir } from '../components/reservas/estadosReserva';
import { ReservasFiltrosPills, FiltroReservaEstado } from '../components/reservas/ReservasFiltrosPills';
import { ReservasTable } from '../components/reservas/ReservasTable';
import { ModalNuevaReserva } from '../components/reservas/ModalNuevaReserva';
import { ModalFichaReserva } from '../components/reservas/ModalFichaReserva';
import { ModalCambiarMesaReserva } from '../components/reservas/ModalCambiarMesaReserva';
import { AlertTriangle, ArrowLeft, CalendarDays, CalendarX2, Clock, ListFilter, Lock, PauseCircle, Plus } from 'lucide-react';
import { Button, EstadoError, EstadoVacio, Skeleton, useToast } from '@/components/ui';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/router/routes.constants';
import { generarEnlaceWhatsApp } from '@/shared/utils/whatsapp';
import { codigoDeErrorApi, mensajeDeErrorApi } from '@/shared/utils/errorApi';
import {
  etiquetaRelativaFecha,
  fechaLargaStr,
  hoyLocalStr,
  relativoDeFecha,
  sumarDiasStr,
} from '@/shared/utils/fechaLocal';

const INTERVALO_REFRESCO_MS = 60_000;
const CODIGO_MODULO_NO_CONTRATADO = 'ERR_MODULO_RESERVAS_NO_CONTRATADO';
const ETIQUETA_TURNO: Record<TurnoReserva, string> = { almuerzo: 'Almuerzo', cena: 'Cena' };
const TITULO_SIN_RESULTADOS: Record<Exclude<FiltroReservaEstado, 'todas'>, string> = {
  en_espera: 'No hay reservas en espera',
  atendidas: 'No hay reservas atendidas',
  inasistencias: 'No hay inasistencias ni cancelaciones',
};
const TARJETA = 'rounded-2xl border border-aurea-champagne/70 bg-white shadow-sm';

const Cifra: React.FC<{ valor: number; texto: string }> = ({ valor, texto }) => (
  <div className="text-center md:text-right">
    <p className="font-serif font-bold text-3xl leading-none tabular-nums text-aurea-champagne">{valor}</p>
    <p className="mt-1 text-xs text-aurea-ivory/70">{texto}</p>
  </div>
);

export const MozoReservasPage: React.FC = () => {
  const navigate = useNavigate();

  // Políticas del local y jornada en curso (según el servidor)
  const [politicas, setPoliticas] = useState<PoliticasReservaDTO | null>(null);
  // Jornada (turnos, feriados y excepciones) de la fecha visible
  const [jornada, setJornada] = useState<JornadaReservaDTO | null>(null);

  const [fechaStr, setFechaStr] = useState<string | null>(null);
  const [turnoActivo, setTurnoActivo] = useState<TurnoReserva>('almuerzo');
  const [filtroActivo, setFiltroActivo] = useState<FiltroReservaEstado>('todas');

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  // El plan de la empresa no incluye reservas: mensaje del API (con los planes que sí lo incluyen)
  const [moduloNoContratado, setModuloNoContratado] = useState<string | null>(null);
  const [reservas, setReservas] = useState<ReservaCardDTO[]>([]);

  // Modales
  const [modalNuevaAbierto, setModalNuevaAbierto] = useState(false);
  const [reservaFichaSeleccionada, setReservaFichaSeleccionada] = useState<ReservaCardDTO | null>(null);
  const [reservaCambioMesa, setReservaCambioMesa] = useState<ReservaCardDTO | null>(null);

  const { mostrar: mostrarToast } = useToast();

  // Descarta respuestas de consultas que ya no corresponden a la fecha/turno visibles
  const peticionReservasRef = useRef(0);
  const peticionJornadaRef = useRef(0);

  // 1. Arranque: la fecha y el turno iniciales los decide el servidor (jornada en curso)
  const cargarPoliticas = useCallback(async (esArranque: boolean) => {
    try {
      const res = await mozoService.obtenerPoliticasReserva();
      if (!res.exito || !res.datos) throw new Error('Sin datos de políticas');
      setPoliticas(res.datos);
      if (esArranque) {
        setJornada(res.datos.jornada);
        setFechaStr(res.datos.fecha_operativa);
        setTurnoActivo(res.datos.turno_actual);
      }
    } catch (error) {
      if (codigoDeErrorApi(error) === CODIGO_MODULO_NO_CONTRATADO) {
        setModuloNoContratado(mensajeDeErrorApi(error, 'El plan de tu empresa no incluye el módulo de reservas.'));
        return;
      }
      if (esArranque) {
        setErrorCarga(mensajeDeErrorApi(error, 'No se pudo consultar el horario de atención del local.'));
        setFechaStr(hoyLocalStr());
      }
    }
  }, []);

  useEffect(() => {
    cargarPoliticas(true);
  }, [cargarPoliticas]);

  // 2. Jornada de la fecha visible (si cambia de día)
  useEffect(() => {
    if (!fechaStr || jornada?.fecha === fechaStr) return;
    const peticion = ++peticionJornadaRef.current;
    mozoService
      .obtenerPoliticasReserva(fechaStr)
      .then((res) => {
        if (peticion === peticionJornadaRef.current && res.exito && res.datos) {
          setJornada(res.datos.jornada);
        }
      })
      .catch((error) => {
        if (peticion === peticionJornadaRef.current) {
          setErrorCarga(mensajeDeErrorApi(error, 'No se pudo consultar el horario de la fecha.'));
        }
      });
  }, [fechaStr, jornada?.fecha]);

  // Si la fecha no tiene el turno elegido (ej. domingo solo almuerzo), pasar al turno disponible
  useEffect(() => {
    if (!jornada || jornada.fecha !== fechaStr || jornada.turnos[turnoActivo]) return;
    const alternativo = (Object.keys(ETIQUETA_TURNO) as TurnoReserva[]).find((t) => jornada.turnos[t]);
    if (alternativo) setTurnoActivo(alternativo);
  }, [jornada, fechaStr, turnoActivo]);

  // 3. Reservas del turno visible
  const cargarReservas = useCallback(
    async (silencioso = false) => {
      if (!fechaStr) return;
      const peticion = ++peticionReservasRef.current;
      if (!silencioso) setCargando(true);
      try {
        const res = await mozoService.obtenerReservas(fechaStr, turnoActivo);
        if (peticion !== peticionReservasRef.current) return;
        if (res.exito && res.datos) {
          setReservas(res.datos);
          setErrorCarga(null);
        } else {
          throw new Error('Respuesta sin datos');
        }
      } catch (error) {
        if (peticion !== peticionReservasRef.current) return;
        if (codigoDeErrorApi(error) === CODIGO_MODULO_NO_CONTRATADO) {
          setModuloNoContratado(mensajeDeErrorApi(error, 'El plan de tu empresa no incluye el módulo de reservas.'));
          return;
        }
        if (!silencioso) setReservas([]);
        setErrorCarga(mensajeDeErrorApi(error, 'Sin respuesta del servidor. Se volverá a intentar en un minuto.'));
      } finally {
        if (peticion === peticionReservasRef.current && !silencioso) setCargando(false);
      }
    },
    [fechaStr, turnoActivo]
  );

  useEffect(() => {
    cargarReservas();
  }, [cargarReservas]);

  // Refresco periódico: minutos restantes, KPIs y cambio de jornada pasada la medianoche
  useEffect(() => {
    // Sin el módulo en el plan no hay nada que refrescar
    if (moduloNoContratado) return;
    const intervalo = setInterval(() => {
      cargarReservas(true);
      cargarPoliticas(false);
    }, INTERVALO_REFRESCO_MS);
    return () => clearInterval(intervalo);
  }, [cargarReservas, cargarPoliticas, moduloNoContratado]);

  // La ficha abierta muestra siempre los datos del último refresco (minutos restantes, estado)
  useEffect(() => {
    setReservaFichaSeleccionada((actual) => (actual ? reservas.find((r) => r.id === actual.id) ?? actual : actual));
  }, [reservas]);

  const fechaOperativa = politicas?.fecha_operativa ?? hoyLocalStr();
  // El administrador puede suspender las reservas nuevas; las existentes se siguen atendiendo
  const canalSuspendido = politicas !== null && !politicas.acepta_reservas;
  const esFechaOperativa = fechaStr === fechaOperativa;
  const toleranciaMin = politicas?.tolerancia_no_show_min ?? 15;
  const turnoVisible = jornada?.fecha === fechaStr ? jornada.turnos[turnoActivo] : null;
  const diaCerrado = jornada?.fecha === fechaStr && !jornada.atiende;

  const cambiarFecha = (nueva: string) => {
    setFechaStr(nueva);
    setFiltroActivo('todas');
  };

  // Filtrado reactivo de reservas
  const reservasFiltradas = useMemo(() => {
    if (filtroActivo === 'en_espera') {
      return reservas.filter(estaPorRecibir);
    }
    if (filtroActivo === 'atendidas') {
      return reservas.filter((r) => r.estado === 'atendida');
    }
    if (filtroActivo === 'inasistencias') {
      return reservas.filter((r) => r.estado === 'no_show' || r.estado === 'cancelada');
    }
    return reservas;
  }, [reservas, filtroActivo]);

  // Conteos para KPIs y Píldoras
  const metricas = useMemo(() => {
    const enEspera = reservas.filter(estaPorRecibir);
    return {
      total: reservas.length,
      enEspera: enEspera.length,
      personasPorLlegar: enEspera.reduce((total, r) => total + r.num_personas, 0),
      atendidas: reservas.filter((r) => r.estado === 'atendida').length,
      inasistencias: reservas.filter((r) => r.estado === 'no_show' || r.estado === 'cancelada').length,
      proximasEnHora: enEspera.filter((r) => r.minutos_restantes >= 0 && r.minutos_restantes <= 60).length,
    };
  }, [reservas]);

  // Acciones sobre Reservas: devuelven true si la API las aceptó (los modales solo se cierran entonces)
  const handleSentarReserva = async (reserva: ReservaCardDTO): Promise<boolean> => {
    try {
      const res = await mozoService.sentarReserva(reserva.id);
      if (!res.exito) throw new Error();
      mostrarToast(`${reserva.cliente_nombre} sentados en ${reserva.mesas_etiqueta}. Comanda abierta.`);
      if (reserva.mesa_ids.length > 0) {
        navigate(ROUTES.MOZO_COMANDA(res.datos?.mesa_id ?? reserva.mesa_ids[0]));
      } else {
        cargarReservas(true);
      }
      return true;
    } catch (error) {
      mostrarToast(mensajeDeErrorApi(error, 'No se pudo sentar a los comensales.'), 'error');
      cargarReservas(true);
      return false;
    }
  };

  const handleRegistrarNoShow = async (reservaId: string, motivo: string): Promise<boolean> => {
    try {
      const res = await mozoService.registrarNoShow(reservaId, motivo);
      if (!res.exito) throw new Error();
      mostrarToast('Inasistencia registrada. La mesa quedó libre.');
      await cargarReservas(true);
      return true;
    } catch (error) {
      mostrarToast(mensajeDeErrorApi(error, 'No se pudo registrar la inasistencia.'), 'error');
      cargarReservas(true);
      return false;
    }
  };

  const handleCancelarReserva = async (reservaId: string, motivo: string): Promise<boolean> => {
    try {
      const res = await mozoService.cancelarReserva(reservaId, motivo);
      if (!res.exito) throw new Error();
      mostrarToast('Reserva cancelada correctamente. Mesa liberada.');
      await cargarReservas(true);
      return true;
    } catch (error) {
      mostrarToast(mensajeDeErrorApi(error, 'No se pudo cancelar la reserva.'), 'error');
      cargarReservas(true);
      return false;
    }
  };

  // El modal ya cambió la mesa: se muestra la ficha actualizada y se refresca la bandeja
  const handleMesaReasignada = (reserva: ReservaCardDTO) => {
    mostrarToast(`Mesa cambiada: ${reserva.cliente_nombre} ahora en ${reserva.mesas_etiqueta}.`);
    setReservaFichaSeleccionada((actual) => (actual?.id === reserva.id ? reserva : actual));
    cargarReservas(true);
  };

  const handleCrearNuevaReserva = async (payload: CrearReservaRequestDTO): Promise<boolean> => {
    try {
      const res = await mozoService.crearReserva(payload);
      if (!res.exito || !res.datos) throw new Error();
      mostrarToast(
        `Reserva confirmada para ${res.datos.cliente_nombre} a las ${res.datos.hora_texto} en ${res.datos.mesas_etiqueta}`
      );
      await cargarReservas(true);
      return true;
    } catch (error) {
      mostrarToast(mensajeDeErrorApi(error, 'No se pudo crear la reserva.'), 'error');
      // El administrador suspendió el canal después de la última consulta: reflejarlo de inmediato
      if (codigoDeErrorApi(error) === 'ERR_RESERVAS_DESHABILITADAS') cargarPoliticas(false);
      return false;
    }
  };

  const handleAbrirWhatsApp = (reserva: ReservaCardDTO) => {
    const fechaReserva = new Date(reserva.fecha_hora).toLocaleDateString('en-CA');
    const relativo = relativoDeFecha(fechaReserva);
    const cuando =
      relativo === 'Hoy' ? 'de hoy' : relativo === 'Mañana' ? 'de mañana' : `del ${fechaLargaStr(fechaReserva)}`;
    const mensaje = `Hola ${reserva.cliente_nombre}, le escribimos para confirmar su reserva ${cuando} a las ${reserva.hora_texto} para ${reserva.num_personas} personas en ${reserva.mesas_etiqueta}. ¿Nos confirma su asistencia?`;
    const url = generarEnlaceWhatsApp(reserva.cliente_telefono, mensaje);
    if (url) window.open(url, '_blank');
  };

  const sinDatosPorError = errorCarga !== null && reservas.length === 0;
  const hayDatos = !diaCerrado && !cargando && fechaStr !== null && !sinDatosPorError;

  const relativo = fechaStr ? relativoDeFecha(fechaStr) : null;
  const nombreTurnoActivo = ETIQUETA_TURNO[turnoActivo].toLowerCase();
  const periodo = !fechaStr
    ? undefined
    : relativo
    ? `${nombreTurnoActivo} de ${relativo.toLowerCase()}`
    : `${nombreTurnoActivo}, ${etiquetaRelativaFecha(fechaStr)}`;

  const reintentar = () => {
    cargarPoliticas(false);
    cargarReservas();
  };

  const renderContenido = () => {
    if (diaCerrado && jornada) {
      return (
        <EstadoVacio
          className={TARJETA}
          icono={CalendarX2}
          titulo="El local no atiende esta fecha"
          descripcion={
            jornada.cerrado_por_excepcion
              ? `Cierre registrado: ${jornada.motivo_excepcion}.`
              : 'El horario semanal del local no tiene turnos para este día.'
          }
        />
      );
    }

    if (cargando || !fechaStr) {
      return (
        <div role="status" aria-label="Cargando reservas" className="flex flex-col gap-3">
          <Skeleton className="h-16 md:h-[3.25rem] rounded-2xl" />
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 md:h-[5.5rem] rounded-2xl" />
          ))}
        </div>
      );
    }

    if (sinDatosPorError) {
      return (
        <EstadoError
          className={TARJETA}
          titulo="No se pudieron cargar las reservas"
          mensaje={errorCarga}
          onReintentar={reintentar}
        />
      );
    }

    return (
      <>
        <ReservasFiltrosPills
          filtroActivo={filtroActivo}
          onCambiarFiltro={setFiltroActivo}
          conteos={{
            todas: metricas.total,
            enEspera: metricas.enEspera,
            atendidas: metricas.atendidas,
            inasistencias: metricas.inasistencias,
          }}
        />

        {reservas.length === 0 ? (
          <EstadoVacio
            className={TARJETA}
            icono={CalendarDays}
            titulo={`Sin reservas para ${turnoActivo === 'cena' ? 'la cena' : 'el almuerzo'}`}
            descripcion="Las reservas que registres para este turno aparecerán aquí."
            accion={
              canalSuspendido ? undefined : (
                <Button
                  onClick={() => setModalNuevaAbierto(true)}
                  className="hidden md:inline-flex"
                  leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                >
                  Nueva reserva
                </Button>
              )
            }
          />
        ) : reservasFiltradas.length === 0 && filtroActivo !== 'todas' ? (
          <EstadoVacio
            className={TARJETA}
            icono={ListFilter}
            titulo={TITULO_SIN_RESULTADOS[filtroActivo]}
            descripcion={
              reservas.length === 1
                ? 'En este turno hay 1 reserva con otro estado.'
                : `En este turno hay ${reservas.length} reservas con otro estado.`
            }
            accion={
              <Button variant="outline" onClick={() => setFiltroActivo('todas')}>
                Ver todas
              </Button>
            }
          />
        ) : (
          <ReservasTable
            reservas={reservasFiltradas}
            permiteSentar={esFechaOperativa}
            onSentarReserva={handleSentarReserva}
            onAbrirFicha={setReservaFichaSeleccionada}
            onAbrirWhatsApp={handleAbrirWhatsApp}
            periodo={periodo}
          />
        )}
      </>
    );
  };

  if (moduloNoContratado) {
    return (
      <div className="flex-1 flex items-center justify-center h-full bg-aurea-ivory p-6">
        <EstadoVacio
          className={`${TARJETA} w-full max-w-md`}
          icono={Lock}
          titulo="Reservas no disponibles"
          descripcion={`${moduloNoContratado} Consulta con el administrador o el propietario del local.`}
          accion={
            <Link
              to={ROUTES.MOZO_MESAS}
              className="inline-flex items-center gap-2 min-h-tactil px-4 rounded-xl border border-aurea-copper/50 bg-white text-sm font-semibold text-aurea-navy hover:bg-aurea-champagne/25"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Volver al salón
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-aurea-ivory overflow-hidden">
      <ReservasHeader
        fechaStr={fechaStr ?? fechaOperativa}
        fechaTexto={fechaStr ? etiquetaRelativaFecha(fechaStr) : 'Cargando...'}
        esFechaOperativa={esFechaOperativa}
        turnoActivo={turnoActivo}
        turnos={jornada?.fecha === fechaStr ? jornada.turnos : null}
        onCambiarTurno={setTurnoActivo}
        onFechaAnterior={() => fechaStr && cambiarFecha(sumarDiasStr(fechaStr, -1))}
        onFechaSiguiente={() => fechaStr && cambiarFecha(sumarDiasStr(fechaStr, 1))}
        onFechaHoy={() => cambiarFecha(fechaOperativa)}
        onSeleccionarFecha={cambiarFecha}
        onNuevaReserva={() => setModalNuevaAbierto(true)}
        nuevaReservaDeshabilitada={canalSuspendido}
        resumen={
          hayDatos && (
            <div className="w-full md:w-auto md:ml-auto flex items-center justify-around md:justify-end md:gap-5 pt-1 md:pt-0">
              <Cifra valor={metricas.personasPorLlegar} texto="personas por llegar" />
              <span className="hidden md:block w-px h-10 bg-white/15" aria-hidden="true" />
              <Cifra valor={metricas.proximasEnHora} texto="en 1 hora" />
            </div>
          )
        }
      />

      <main className="flex-1 min-h-0 overflow-y-auto scroll-fino px-3 py-3 md:px-6 md:py-4 flex flex-col gap-3 [&>*]:shrink-0">
        {canalSuspendido && (
          <div className="flex items-start gap-2.5 rounded-xl border border-champan-300 bg-champan-100 px-3 py-2.5 text-sm text-aurea-navy">
            <PauseCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <p>
              El administrador suspendió las <strong>reservas nuevas</strong>. Las ya registradas se atienden con
              normalidad.
            </p>
          </div>
        )}

        {errorCarga && !sinDatosPorError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-estado-error-200 bg-estado-error-50 px-3 py-2.5 text-sm text-estado-error-800"
          >
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <p>{errorCarga}</p>
          </div>
        )}

        {jornada?.fecha === fechaStr && jornada.es_horario_especial && (
          <div className="flex items-center gap-2.5 rounded-xl border border-champan-300 bg-champan-100 px-3 py-2.5 text-sm text-aurea-navy">
            <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
            <p>Horario especial en esta fecha: {jornada.motivo_excepcion}</p>
          </div>
        )}

        {renderContenido()}
      </main>

      <footer className="shrink-0 border-t border-champan-300 bg-white px-3 py-2 md:px-6">
        <LeyendaReservas />
      </footer>
      <div className="md:hidden shrink-0 border-t-2 border-cobre-400 bg-champan-100 p-3">
        <Button
          onClick={() => setModalNuevaAbierto(true)}
          disabled={canalSuspendido}
          className="w-full min-h-12"
          leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
        >
          Nueva reserva
        </Button>
      </div>

      {/* Modal Nueva Reserva con Mini-Mapa */}
      <ModalNuevaReserva
        abierto={modalNuevaAbierto && !canalSuspendido}
        fechaInicial={fechaStr && fechaStr >= fechaOperativa ? fechaStr : fechaOperativa}
        turnoInicial={turnoActivo}
        fechaOperativa={fechaOperativa}
        maxDiasAnticipacion={politicas?.max_dias_anticipacion ?? 30}
        onCerrar={() => setModalNuevaAbierto(false)}
        onConfirmar={handleCrearNuevaReserva}
      />

      {/* Modal Ficha y Recepción */}
      <ModalFichaReserva
        abierto={reservaFichaSeleccionada !== null}
        reserva={reservaFichaSeleccionada}
        toleranciaMin={toleranciaMin}
        nombreTurno={turnoVisible?.nombre ?? ETIQUETA_TURNO[turnoActivo]}
        permiteSentar={esFechaOperativa}
        onCerrar={() => setReservaFichaSeleccionada(null)}
        onSentarComensales={handleSentarReserva}
        onRegistrarNoShow={handleRegistrarNoShow}
        onCancelarReserva={handleCancelarReserva}
        onEnviarWhatsApp={handleAbrirWhatsApp}
        onCambiarMesa={setReservaCambioMesa}
      />

      {/* Cambio de mesa (sobre la ficha) */}
      <ModalCambiarMesaReserva
        abierto={reservaCambioMesa !== null}
        reserva={reservaCambioMesa}
        onCerrar={() => setReservaCambioMesa(null)}
        onReasignada={handleMesaReasignada}
      />
    </div>
  );
};
