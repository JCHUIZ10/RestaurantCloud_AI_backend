import React, { useState, useEffect, useMemo, useRef } from 'react';
import { codigoDeErrorApi, mensajeDeErrorApi } from '@/shared/utils/errorApi';
import {
  PlanoCompletoMozoDTO,
  MesaCardDTO,
  MesaDetalleMozoDTO,
  ItemDetalleComandaDTO,
  ValidacionSeparacionMesaDTO,
  DividirCuentaResponseDTO,
  AnularItemRequestDTO,
  AnularPedidoCompletoRequestDTO,
  ReservaCardDTO,
  AnularPorQuiebreRequestDTO,
} from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import { SalonHeaderMozo, FiltroMesaTipo } from '../components/SalonHeaderMozo';
import { PlanoMesasGrid } from '../components/PlanoMesasGrid';
import { SidebarDespachoVivo } from '../components/SidebarDespachoVivo';
import { MesaInspeccionDrawer } from '../components/MesaInspeccionDrawer';
import { ModalPrecuentaCompleta } from '../components/precuenta/ModalPrecuentaCompleta';
import { ModalPrecuentaPedida } from '../components/precuenta/pedida/ModalPrecuentaPedida';
import { ModalUnirMesas } from '../components/salon/ModalUnirMesas';
import { ModalSepararMesas } from '../components/salon/ModalSepararMesas';
import { ModalBloqueoSeparacion } from '../components/salon/ModalBloqueoSeparacion';
import { ModalDividirCuenta } from '../components/split/ModalDividirCuenta';
import { ModalAnularItem } from '../components/anulacion/ModalAnularItem';
import { ModalAnularComandaTotal } from '../components/anulacion/ModalAnularComandaTotal';
import { ModalFichaReserva } from '../components/reservas/ModalFichaReserva';
import { ModalCambiarMesaReserva } from '../components/reservas/ModalCambiarMesaReserva';
import { BannerIncidenciaCocina } from '../components/quiebre/BannerIncidenciaCocina';
import { generarEnlaceWhatsApp } from '@/shared/utils/whatsapp';
import { ModalResolucionIncidencia } from '../components/quiebre/ModalResolucionIncidencia';
import { ModalSustitucionCarta } from '../components/quiebre/ModalSustitucionCarta';
import { ModalAnulacionQuiebre } from '../components/quiebre/ModalAnulacionQuiebre';
import { AlertTriangle, Bell, ChevronRight, Check } from 'lucide-react';
import { CajaCerradaBloqueoView } from '@/components/feedback/CajaCerradaBloqueoView';
import { BannerSinConexion } from '@/components/feedback/BannerSinConexion';
import { usePollingSeguro } from '@/shared/hooks/usePollingSeguro';

export const MozoMesasPage: React.FC = () => {
  const [cargando, setCargando] = useState(true);
  const [planoData, setPlanoData] = useState<PlanoCompletoMozoDTO | null>(null);
  const [pisoActivoId, setPisoActivoId] = useState('piso-01-salon');
  const [filtroActivo, setFiltroActivo] = useState<FiltroMesaTipo>('todas');

  // Estado para el Quick-Drawer
  const [drawerAbierto, setDrawerAbierto] = useState(false);
  const [mesaSeleccionada, setMesaSeleccionada] = useState<MesaCardDTO | null>(null);
  const [detalleMesa, setDetalleMesa] = useState<MesaDetalleMozoDTO | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  // Estado para el Modal Completo de Precuenta Digital en Salón (CU-MOZO-08)
  const [modalPrecuentaAbierto, setModalPrecuentaAbierto] = useState(false);
  const [mesaPrecuentaId, setMesaPrecuentaId] = useState<string | null>(null);
  // Vista de solo lectura para mesas que ya pidieron la cuenta (única o dividida)
  const [modalPrecuentaPedidaAbierto, setModalPrecuentaPedidaAbierto] = useState(false);

  // Estados para Unión y Desvinculación de Mesas (CU-MOZO-04)
  const [modalUnirAbierto, setModalUnirAbierto] = useState(false);
  const [mesaParaUnirId, setMesaParaUnirId] = useState<string | null>(null);

  const [modalSepararAbierto, setModalSepararAbierto] = useState(false);
  const [modalBloqueoAbierto, setModalBloqueoAbierto] = useState(false);
  const [mesaParaSepararId, setMesaParaSepararId] = useState<string | null>(null);
  const [validacionSeparacion, setValidacionSeparacion] = useState<ValidacionSeparacionMesaDTO | null>(null);

  // Estados para División de Cuenta (CU-MOZO-09)
  const [modalDividirAbierto, setModalDividirAbierto] = useState(false);
  const [mesaParaDividirId, setMesaParaDividirId] = useState<string | null>(null);

  // Estados para Anulación de Ítems y Comanda (CU-MOZO-06)
  const [modalAnularItemAbierto, setModalAnularItemAbierto] = useState(false);
  const [itemParaAnular, setItemParaAnular] = useState<ItemDetalleComandaDTO | null>(null);
  const [modalAnularComandaAbierto, setModalAnularComandaAbierto] = useState(false);
  const [mesaParaAnularComandaId, setMesaParaAnularComandaId] = useState<string | null>(null);

  // Estados para Ficha de Reserva (CU-MOZO-05)
  const [modalFichaReservaAbierto, setModalFichaReservaAbierto] = useState(false);
  const [toleranciaFichaReserva, setToleranciaFichaReserva] = useState(15);
  const [reservaFichaSeleccionada, setReservaFichaSeleccionada] = useState<ReservaCardDTO | null>(null);
  const [reservaCambioMesa, setReservaCambioMesa] = useState<ReservaCardDTO | null>(null);

  // Estado para Drawer de Despacho en Móvil (< 1024px)
  const [sidebarMovilAbierto, setSidebarMovilAbierto] = useState(false);

  // Estados para Incidencia de Plato No Disponible en Cocina (CU-MOZO-07)
  interface IncidenciaQuiebreActiva {
    mesaId: string;
    mesaNumero: string;
    comandaNumero: number | string;
    itemId: string;
    productoNombre: string;
    precioUnitario: number;
    subtotalActual?: number;
    motivoCocina?: string;
  }

  const [incidenciaActiva, setIncidenciaActiva] = useState<IncidenciaQuiebreActiva | null>(null);
  const [bannerQuiebreOculto, setBannerQuiebreOculto] = useState(false);
  const [modalResolucionQuiebreAbierto, setModalResolucionQuiebreAbierto] = useState(false);
  const [modalSustitucionCartaAbierto, setModalSustitucionCartaAbierto] = useState(false);
  const [modalAnulacionQuiebreAbierto, setModalAnulacionQuiebreAbierto] = useState(false);
  const [toastNotificacion, setToastNotificacion] = useState<{
    mensaje: string;
    tipo: 'exito' | 'advertencia';
  } | null>(null);
  const temporizadorToastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 'exito' (verde) confirma una operación; 'advertencia' (ámbar) informa un error o conflicto
  const mostrarToast = (mensaje: string, tipo: 'exito' | 'advertencia' = 'exito') => {
    if (temporizadorToastRef.current) clearTimeout(temporizadorToastRef.current);
    setToastNotificacion({ mensaje, tipo });
    temporizadorToastRef.current = setTimeout(() => setToastNotificacion(null), 3500);
  };

  // Polling del plano cada 3,5 s: sin solapar consultas, pausado con la pestaña oculta y descartando
  // respuestas anteriores a una acción del mozo o a una recarga propia (ver `invalidar`).
  const { sinConexion, refrescar, invalidar } = usePollingSeguro(
    async () => {
      const res = await mozoService.obtenerPlanoCompleto(pisoActivoId);
      if (!res?.exito || !res.datos) throw new Error('Plano no disponible');
      return res.datos;
    },
    setPlanoData,
    { intervaloMs: 3500 }
  );

  // Recarga completa del plano. Descarta lo que el polling tenga en curso: es anterior a esta carga
  // (o de otro piso, si se acaba de cambiar).
  const cargarPlano = async (pisoId: string, silencioso = false) => {
    if (!silencioso) setCargando(true);
    invalidar();
    try {
      const res = await mozoService.obtenerPlanoCompleto(pisoId);
      if (res.exito && res.datos) {
        setPlanoData(res.datos);
        if (
          res.datos.piso_activo?.id &&
          res.datos.piso_activo.id !== pisoId &&
          (pisoId === 'piso-01-salon' || !res.datos.pisos_disponibles.some((p: any) => p.id === pisoId))
        ) {
          setPisoActivoId(res.datos.piso_activo.id);
        }
      }
    } finally {
      if (!silencioso) setCargando(false);
    }
  };

  // Carga inicial y al cambiar de piso
  useEffect(() => {
    cargarPlano(pisoActivoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cargarPlano se recrea en cada render; solo debe correr al cambiar de piso
  }, [pisoActivoId]);

  // Filtrado reactivo de mesas
  const mesasFiltradas = useMemo(() => {
    if (!planoData) return [];
    let lista = planoData.mesas.filter((m) => m.piso_id === pisoActivoId);

    if (filtroActivo === 'mis_mesas') {
      lista = lista.filter((m) => m.es_mi_mesa);
    } else if (filtroActivo === 'libres') {
      lista = lista.filter((m) => m.estado === 'libre');
    } else if (filtroActivo === 'ocupadas') {
      lista = lista.filter((m) => m.estado === 'ocupada' || m.estado === 'cuenta_pedida');
    }

    return lista;
  }, [planoData, pisoActivoId, filtroActivo]);

  // Contadores para las píldoras de filtro
  const conteos = useMemo(() => {
    if (!planoData) return { misMesas: 0, total: 0, libres: 0, ocupadas: 0 };
    const mesasPiso = planoData.mesas.filter((m) => m.piso_id === pisoActivoId);
    return {
      misMesas: mesasPiso.filter((m) => m.es_mi_mesa).length,
      total: mesasPiso.length,
      libres: mesasPiso.filter((m) => m.estado === 'libre').length,
      ocupadas: mesasPiso.filter((m) => m.estado === 'ocupada' || m.estado === 'cuenta_pedida')
        .length,
    };
  }, [planoData, pisoActivoId]);

  // Selección de mesa
  const handleSeleccionarMesa = async (mesa: MesaCardDTO) => {
    setMesaSeleccionada(mesa);

    if (mesa.estado === 'libre') {
      // Sentar comensales y abrir comanda
      handleAbrirMesa(mesa);
      return;
    }

    if (mesa.estado === 'bloqueada') {
      // Abrir Ficha de Reserva (CU-MOZO-05)
      handleAbrirFichaReserva(mesa);
      return;
    }

    // Abrir Quick-Drawer de inspección
    setDrawerAbierto(true);
    setCargandoDetalle(true);
    try {
      const res = await mozoService.obtenerDetalleMesa(mesa.id);
      if (res.exito) {
        setDetalleMesa(res.datos);
      }
    } finally {
      setCargandoDetalle(false);
    }
  };

  // Abrir Ficha de Reserva para mesa bloqueada (CU-MOZO-05)
  const handleAbrirFichaReserva = async (mesa: MesaCardDTO) => {
    try {
      // La jornada en curso la decide el servidor (pasada la medianoche sigue siendo la del turno nocturno)
      const politicas = await mozoService.obtenerPoliticasReserva();
      const fechaJornada = politicas.datos?.fecha_operativa ?? new Date().toLocaleDateString('en-CA');
      setToleranciaFichaReserva(politicas.datos?.tolerancia_no_show_min ?? 15);

      const res = await mozoService.obtenerReservas(fechaJornada, 'todos');
      const encontrada = (res.datos ?? []).find(
        (r) => r.mesa_ids.includes(mesa.id) && (r.estado === 'confirmada' || r.estado === 'bloqueada')
      );

      if (!encontrada) {
        // La mesa quedó bloqueada pero la reserva ya no existe (cancelada, no-show o vencida): resincronizar
        mostrarToast(`La reserva de la Mesa ${mesa.numero} ya no está vigente. Se actualizó el plano.`, 'advertencia');
        await cargarPlano(pisoActivoId, true);
        return;
      }

      setReservaFichaSeleccionada(encontrada);
      setModalFichaReservaAbierto(true);
    } catch (error) {
      mostrarToast(mensajeDeErrorApi(error, 'No se pudo consultar la reserva de la mesa.'), 'advertencia');
    }
  };

  /** Ejecuta una acción de la ficha de reserva; devuelve true si la API la aceptó. */
  const ejecutarAccionReserva = async (
    accion: () => Promise<{ exito: boolean }>,
    mensajeExito: string,
    mensajeError: string
  ): Promise<boolean> => {
    try {
      const res = await accion();
      if (!res.exito) throw new Error();
      await cargarPlano(pisoActivoId, true);
      mostrarToast(mensajeExito);
      return true;
    } catch (error) {
      mostrarToast(mensajeDeErrorApi(error, mensajeError), 'advertencia');
      return false;
    }
  };

  const handleSentarDesdeFicha = (reserva: ReservaCardDTO) =>
    ejecutarAccionReserva(
      () => mozoService.sentarReserva(reserva.id),
      `${reserva.cliente_nombre} sentados. Comanda abierta.`,
      'No se pudo sentar a los comensales.'
    );

  // El modal ya cambió la mesa: la ficha muestra la nueva y el plano refleja bloqueos y liberaciones
  const handleMesaReasignadaDesdeFicha = (reserva: ReservaCardDTO) => {
    setReservaFichaSeleccionada(reserva);
    mostrarToast(`Mesa cambiada: ${reserva.cliente_nombre} ahora en ${reserva.mesas_etiqueta}.`);
    cargarPlano(pisoActivoId, true);
  };

  const handleNoShowDesdeFicha =(reservaId: string, motivo: string) =>
    ejecutarAccionReserva(
      () => mozoService.registrarNoShow(reservaId, motivo),
      'Inasistencia registrada. La mesa quedó libre.',
      'No se pudo registrar la inasistencia.'
    );

  const handleCancelarReservaDesdeFicha = (reservaId: string, motivo: string) =>
    ejecutarAccionReserva(
      () => mozoService.cancelarReserva(reservaId, motivo),
      'Reserva cancelada correctamente. Mesa liberada.',
      'No se pudo cancelar la reserva.'
    );

  // Sentar comensales y abrir comanda
  const handleAbrirMesa = async (mesa: MesaCardDTO) => {
    const comensales = mesa.capacidad || 2;
    const res = await mozoService.abrirMesa(mesa.id, comensales);
    if (res.exito) {
      await cargarPlano(pisoActivoId);
      setMesaSeleccionada({ ...mesa, estado: 'ocupada' });
      setDrawerAbierto(true);
      setCargandoDetalle(true);
      try {
        const detRes = await mozoService.obtenerDetalleMesa(mesa.id);
        if (detRes.exito) {
          setDetalleMesa(detRes.datos);
        }
      } finally {
        setCargandoDetalle(false);
      }
    }
  };

  // Marcar ítem servido
  const handleMarcarServido = async (itemId: string) => {
    const res = await mozoService.marcarItemServido(itemId);

    if (!res.exito) {
      const error = res.errores?.[0];
      if (error?.codigo === 'ITEM_NO_DISPONIBLE_EN_PASE') {
        // Cocina deshizo el "Listo": el plato ya no está en el pase
        mostrarToast('Cocina regresó este plato al fuego; aún no está listo para servir.', 'advertencia');
      } else {
        mostrarToast(`${error?.mensaje || 'No se pudo marcar el producto como servido.'}`, 'advertencia');
      }
      await cargarPlano(pisoActivoId, true);
      if (detalleMesa) {
        const detRes = await mozoService.obtenerDetalleMesa(detalleMesa.mesa_id);
        if (detRes.exito) setDetalleMesa(detRes.datos);
      }
      return;
    }

    // Actualizamos lista de despacho en vivo
    invalidar();
    setPlanoData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items_despacho: prev.items_despacho.filter((i) => i.item_id !== itemId),
      };
    });

    // Si el drawer está abierto y contiene este ítem, actualizar su estado
    if (detalleMesa) {
      setDetalleMesa((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map((i) =>
            i.id === itemId ? { ...i, estado: 'entregado' as const } : i
          ),
        };
      });
    }
  };

  // Solicitar o Ver Cuenta: mesa con cuenta ya pedida -> vista de lo registrado; si no, formulario para registrarla
  const handleSolicitarOVerCuenta = (mesaId: string) => {
    const estadoMesa =
      planoData?.mesas.find((m) => m.id === mesaId)?.estado ??
      (detalleMesa?.mesa_id === mesaId ? detalleMesa.estado : undefined);

    setMesaPrecuentaId(mesaId);
    if (estadoMesa === 'cuenta_pedida') {
      setModalPrecuentaPedidaAbierto(true);
    } else {
      setModalPrecuentaAbierto(true);
    }
  };

  // Se ejecuta ÚNICAMENTE cuando el mozo pulsa "Confirmar y Notificar a Caja" dentro del modal
  const handleCuentaNotificadaDesdeModal = (mesaId: string, totalNeto: number) => {
    invalidar();
    setPlanoData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        mesas: prev.mesas.map((m) =>
          m.id === mesaId
            ? { ...m, estado: 'cuenta_pedida' as const, total_consumo: totalNeto }
            : m
        ),
      };
    });

    if (detalleMesa && detalleMesa.mesa_id === mesaId) {
      setDetalleMesa((prev) =>
        prev ? { ...prev, estado: 'cuenta_pedida', total_subtotal: totalNeto } : null
      );
    }
  };

  // Handlers para CU-MOZO-04: Unir o Dividir Mesas en Salón
  const handleAbrirModalUnir = (mesaId: string) => {
    setMesaParaUnirId(mesaId);
    setModalUnirAbierto(true);
  };

  const handleConfirmarUnion = async (titularId: string, secundariasIds: string[]) => {
    const res = await mozoService.unirMesas({
      mesa_titular_id: titularId,
      mesas_secundarias_ids: secundariasIds,
    });

    if (res.exito) {
      await cargarPlano(pisoActivoId, true);
      // Actualizar detalle de la mesa titular
      const detRes = await mozoService.obtenerDetalleMesa(titularId);
      if (detRes.exito) {
        setDetalleMesa(detRes.datos);
      }
      // Actualizar mesaSeleccionada reactivamente para mantener coherencia en drawer y selección
      setMesaSeleccionada((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          etiqueta_union: res.datos?.label_unificado || prev.etiqueta_union,
          capacidad: res.datos?.capacidad_total || prev.capacidad,
        };
      });
      mostrarToast(`Mesas unidas exitosamente: ${res.datos?.label_unificado || 'Grupo unificado'}`);
    } else {
      mostrarToast(`Error al unir mesas: ${res.errores?.[0]?.mensaje || 'No se pudo completar la unión'}`, 'advertencia');
    }
  };

  const handleAbrirModalSeparar = async (mesaId: string) => {
    setMesaParaSepararId(mesaId);
    const res = await mozoService.validarSeparacionMesa(mesaId);
    if (res.exito && res.datos) {
      setValidacionSeparacion(res.datos);
      if (res.datos.puede_separar) {
        setModalSepararAbierto(true);
      } else {
        setModalBloqueoAbierto(true);
      }
    }
  };

  const handleConfirmarSeparacion = async (mesaId: string, secundariasIds?: string[]) => {
    const res = await mozoService.dividirMesas(mesaId, secundariasIds);
    if (res.exito) {
      await cargarPlano(pisoActivoId, true);
      // Si la mesa abierta en el drawer era una secundaria que fue desvinculada, cerrar drawer
      if (secundariasIds && mesaSeleccionada && secundariasIds.includes(mesaSeleccionada.id)) {
        setDrawerAbierto(false);
        setMesaSeleccionada(null);
        setDetalleMesa(null);
      } else if (mesaSeleccionada) {
        // Refrescar comanda de la mesa titular que continúa ocupada
        const titularId = res.datos?.mesa_principal_id || mesaId;
        const detRes = await mozoService.obtenerDetalleMesa(titularId);
        if (detRes.exito) {
          setDetalleMesa(detRes.datos);
        }
      }
      mostrarToast(res.datos?.mensaje || 'Mesas desvinculadas exitosamente.');
    } else {
      mostrarToast(`Error al separar mesas: ${res.errores?.[0]?.mensaje || 'No se pudo separar'}`, 'advertencia');
    }
  };

  const handleSolicitarCuentaDesdeBloqueo = (mesaId: string) => {
    setModalBloqueoAbierto(false);
    handleSolicitarOVerCuenta(mesaId);
  };

  // Handlers para CU-MOZO-09: Dividir Cuenta en Mesa (Split de Comprobantes)
  const handleAbrirModalDividir = (mesaId: string) => {
    setMesaParaDividirId(mesaId);
    setModalDividirAbierto(true);
  };

  const handleDivisionConfirmada = async (resultado: DividirCuentaResponseDTO) => {
    // 1. Recargar datos del plano para reflejar estado cuenta_pedida dividida
    await cargarPlano(pisoActivoId, true);

    // 2. Si el drawer está abierto para esta mesa, refrescar su detalle
    if (detalleMesa && detalleMesa.mesa_id === resultado.mesa_id) {
      const resDetalle = await mozoService.obtenerDetalleMesa(resultado.mesa_id);
      if (resDetalle.exito) {
        setDetalleMesa(resDetalle.datos);
      }
    }
  };

  // Handlers para CU-MOZO-06: Anular ítem o comanda completa con motivo y merma
  const handleAbrirModalAnularItem = (item: ItemDetalleComandaDTO) => {
    setItemParaAnular(item);
    setModalAnularItemAbierto(true);
  };

  const handleConfirmarAnulacionItem = async (request: AnularItemRequestDTO) => {
    if (!itemParaAnular || !detalleMesa) return;

    let res;
    try {
      res = await mozoService.anularItemComanda(
        detalleMesa.mesa_id,
        itemParaAnular.id,
        request
      );
    } catch (err) {
      // El API responde 4xx (p. ej. plato ya cobrado) y axios lanza: se avisa y se mantiene el modal abierto
      // El saldo bajo el mínimo no es un fallo: el modal pide confirmación y reenvía
      if (codigoDeErrorApi(err) === 'SALDO_BAJO_MINIMO') {
        throw err;
      }
      mostrarToast(`No se pudo anular el plato: ${mensajeDeErrorApi(err, 'Error desconocido')}`, 'advertencia');
      // El drawer pudo quedar desactualizado (p. ej. la cuenta ya fue pedida): se recarga
      await cargarPlano(pisoActivoId, true);
      const detActual = await mozoService.obtenerDetalleMesa(detalleMesa.mesa_id);
      if (detActual.exito) {
        setDetalleMesa(detActual.datos);
      }
      throw err;
    }

    if (res.exito) {
      await cargarPlano(pisoActivoId, true);
      if (res.datos?.mesa_liberada) {
        setDrawerAbierto(false);
        setMesaSeleccionada(null);
        setDetalleMesa(null);
        mostrarToast('Plato anulado. La mesa quedó sin consumos activos y ha sido liberada.');
      } else {
        const detRes = await mozoService.obtenerDetalleMesa(detalleMesa.mesa_id);
        if (detRes.exito) {
          setDetalleMesa(detRes.datos);
        }
        mostrarToast(res.datos?.mensaje || 'Plato anulado exitosamente.');
      }
    } else {
      mostrarToast(`No se pudo anular el plato: ${res.errores?.[0]?.mensaje || 'Error desconocido'}`, 'advertencia');
    }
  };

  const handleAbrirModalAnularComanda = (mesaId: string) => {
    setMesaParaAnularComandaId(mesaId);
    setModalAnularComandaAbierto(true);
  };

  const handleConfirmarAnulacionComanda = async (request: AnularPedidoCompletoRequestDTO) => {
    if (!mesaParaAnularComandaId) return;

    let res;
    try {
      res = await mozoService.anularComandaCompleta(
        mesaParaAnularComandaId,
        request
      );
    } catch (err) {
      mostrarToast(`No se pudo anular la comanda: ${mensajeDeErrorApi(err, 'Error desconocido')}`, 'advertencia');
      throw err;
    }

    if (res.exito) {
      await cargarPlano(pisoActivoId, true);
      setDrawerAbierto(false);
      setMesaSeleccionada(null);
      setDetalleMesa(null);
      mostrarToast(res.datos?.mensaje || 'Comanda completa anulada y mesa liberada con éxito.');
    } else {
      mostrarToast(`No se pudo anular la comanda: ${res.errores?.[0]?.mensaje || 'Error desconocido'}`, 'advertencia');
    }
  };

  const handleReabrirCuenta = async (mesaId: string): Promise<boolean> => {
    try {
      const res = await mozoService.reabrirCuenta(mesaId);
      if (!res.exito) {
        mostrarToast(`No se pudo reabrir la cuenta: ${res.errores?.[0]?.mensaje || 'Error desconocido'}`, 'advertencia');
        return false;
      }
      await cargarPlano(pisoActivoId, true);
      const detRes = await mozoService.obtenerDetalleMesa(mesaId);
      if (detRes.exito) {
        setDetalleMesa(detRes.datos);
      }
      mostrarToast(res.datos?.mensaje || 'Cuenta reabierta. La mesa vuelve a estar en servicio.');
      return true;
    } catch (err) {
      mostrarToast(`No se pudo reabrir la cuenta: ${mensajeDeErrorApi(err, 'Error desconocido')}`, 'advertencia');
      return false;
    }
  };

  // Reabrir desde la vista de cuenta pedida: el modal se cierra solo si el servidor aceptó
  const handleReabrirDesdePrecuentaPedida = async (mesaId: string) => {
    if (await handleReabrirCuenta(mesaId)) {
      setModalPrecuentaPedidaAbierto(false);
    }
  };

  const handleLiberarMesaSinConsumo = async (mesaId: string) => {
    const res = await mozoService.liberarMesaSinConsumo(mesaId);
    if (res.exito) {
      await cargarPlano(pisoActivoId, true);
      setDrawerAbierto(false);
      setMesaSeleccionada(null);
      setDetalleMesa(null);
      mostrarToast(res.datos?.mensaje || 'Mesa(s) liberada(s) con éxito (cliente se retiró sin consumo).');
    } else {
      mostrarToast(`No se pudo liberar la mesa: ${res.errores?.[0]?.mensaje || 'Error desconocido'}`, 'advertencia');
    }
  };

  // Detección reactiva de Mesa con Quiebre en Cocina (CU-MOZO-07)
  const mesaConQuiebre = useMemo(() => {
    return planoData?.mesas.find((m) => m.tiene_quiebre_cocina) || null;
  }, [planoData]);

  // Handlers para CU-MOZO-07: Quiebre de Plato en Cocina
  const handleAtenderQuiebreDesdeBanner = () => {
    if (!mesaConQuiebre || !mesaConQuiebre.quiebre_item_id) return;
    setIncidenciaActiva({
      mesaId: mesaConQuiebre.id,
      mesaNumero: mesaConQuiebre.numero,
      comandaNumero: mesaConQuiebre.numero,
      itemId: mesaConQuiebre.quiebre_item_id,
      productoNombre: mesaConQuiebre.quiebre_producto_nombre || 'Plato en Quiebre',
      precioUnitario: 38.0,
      subtotalActual: mesaConQuiebre.total_consumo || 0,
      motivoCocina: 'Agotamiento imprevisto de insumo en estación caliente.',
    });
    setModalResolucionQuiebreAbierto(true);
  };

  const handleAtenderQuiebreMesaCard = (mesa: MesaCardDTO) => {
    if (!mesa.quiebre_item_id) return;
    setIncidenciaActiva({
      mesaId: mesa.id,
      mesaNumero: mesa.numero,
      comandaNumero: mesa.numero,
      itemId: mesa.quiebre_item_id,
      productoNombre: mesa.quiebre_producto_nombre || 'Plato en Quiebre',
      precioUnitario: 38.0,
      subtotalActual: mesa.total_consumo || 0,
      motivoCocina: 'Agotamiento imprevisto de insumo en cocina.',
    });
    setModalResolucionQuiebreAbierto(true);
  };

  const handleSustituirPlatoDesdeDrawer = (item: ItemDetalleComandaDTO) => {
    if (!detalleMesa) return;
    setIncidenciaActiva({
      mesaId: detalleMesa.mesa_id,
      mesaNumero: detalleMesa.numero,
      comandaNumero: detalleMesa.numero_comanda || '149',
      itemId: item.id,
      productoNombre: item.producto_nombre,
      precioUnitario: item.precio_unitario,
      subtotalActual: detalleMesa.total_subtotal,
      motivoCocina: 'Agotamiento imprevisto de insumo en cocina.',
    });
    setDrawerAbierto(false);
    setModalSustitucionCartaAbierto(true);
  };

  const handleAnularQuiebreDesdeDrawer = (item: ItemDetalleComandaDTO) => {
    if (!detalleMesa) return;
    setIncidenciaActiva({
      mesaId: detalleMesa.mesa_id,
      mesaNumero: detalleMesa.numero,
      comandaNumero: detalleMesa.numero_comanda || '149',
      itemId: item.id,
      productoNombre: item.producto_nombre,
      precioUnitario: item.precio_unitario,
      subtotalActual: detalleMesa.total_subtotal,
      motivoCocina: 'Agotamiento imprevisto de insumo en cocina.',
    });
    setDrawerAbierto(false);
    setModalAnulacionQuiebreAbierto(true);
  };

  const handleAtenderQuiebreDesdeDrawer = (item: ItemDetalleComandaDTO) => {
    if (!detalleMesa) return;
    setIncidenciaActiva({
      mesaId: detalleMesa.mesa_id,
      mesaNumero: detalleMesa.numero,
      comandaNumero: detalleMesa.numero_comanda || '149',
      itemId: item.id,
      productoNombre: item.producto_nombre,
      precioUnitario: item.precio_unitario,
      subtotalActual: detalleMesa.total_subtotal,
      motivoCocina: 'Agotamiento imprevisto de insumo informado por cocina.',
    });
    setModalResolucionQuiebreAbierto(true);
  };

  const handleElegirSustitucionQuiebre = () => {
    setModalResolucionQuiebreAbierto(false);
    setModalSustitucionCartaAbierto(true);
  };

  const handleElegirAnulacionQuiebre = () => {
    setModalResolucionQuiebreAbierto(false);
    setModalAnulacionQuiebreAbierto(true);
  };

  const handleConfirmarSustitucionPlato = async (nuevoProductoId: string, notasCocina: string) => {
    if (!incidenciaActiva) {
      throw new Error('No hay una incidencia activa para sustitución.');
    }
    const { mesaId, itemId } = incidenciaActiva;

    const res = await mozoService.sustituirPlato(mesaId, itemId, {
      item_anulado_id: itemId,
      nuevo_producto_id: nuevoProductoId,
      cantidad: 1,
      notas_cocina: notasCocina,
    });

    if (!res.exito) {
      const errorMsg = res.errores?.[0]?.mensaje || 'No se pudo sustituir el plato en cocina.';
      mostrarToast(`Error: ${errorMsg}`, 'advertencia');
      throw new Error(errorMsg);
    }

    setModalSustitucionCartaAbierto(false);
    setIncidenciaActiva(null);

    // Sincronizar plano con backend de inmediato
    await cargarPlano(pisoActivoId, true);

    if (drawerAbierto && detalleMesa?.mesa_id === mesaId) {
      const detRes = await mozoService.obtenerDetalleMesa(mesaId);
      if (detRes.exito) setDetalleMesa(detRes.datos);
    }

    mostrarToast(`Sustituido por "${res.datos.nuevo_producto}". Enviado a Cocina con prioridad.`);
  };

  const handleConfirmarAnulacionQuiebre = async (payload: AnularPorQuiebreRequestDTO) => {
    if (!incidenciaActiva) {
      throw new Error('No hay una incidencia activa para anulación.');
    }
    const { mesaId, itemId } = incidenciaActiva;

    let res;
    try {
      res = await mozoService.anularPorQuiebreCocina(mesaId, itemId, payload);
    } catch (err) {
      mostrarToast(`Error: ${mensajeDeErrorApi(err, 'No se pudo anular el plato por quiebre.')}`, 'advertencia');
      throw err;
    }

    if (!res.exito) {
      const errorMsg = res.errores?.[0]?.mensaje || 'No se pudo anular el plato por quiebre.';
      mostrarToast(`Error: ${errorMsg}`, 'advertencia');
      throw new Error(errorMsg);
    }

    setModalAnulacionQuiebreAbierto(false);
    setIncidenciaActiva(null);

    // Sincronizar plano con backend de inmediato
    await cargarPlano(pisoActivoId, true);

    if (drawerAbierto && detalleMesa?.mesa_id === mesaId) {
      if (res.datos?.mesa_liberada) {
        setDrawerAbierto(false);
        setMesaSeleccionada(null);
        setDetalleMesa(null);
      } else {
        const detRes = await mozoService.obtenerDetalleMesa(mesaId);
        if (detRes.exito) setDetalleMesa(detRes.datos);
      }
    }

    mostrarToast(`Plato anulado (S/ ${res.datos.monto_anulado.toFixed(2)} descontados). Sin merma imputada.`);
  };

  if (planoData && planoData.caja_abierta === false) {
    return (
      <CajaCerradaBloqueoView
        rol="mozo"
        onReintentar={async () => {
          await cargarPlano(pisoActivoId, true);
        }}
        mensajePersonalizado="Actualmente no hay caja abierta. Vuelve a intentarlo más tarde o solicita la apertura de turno al cajero o administrador."
      />
    );
  }

  const totalListos = planoData?.items_despacho.length || 0;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-100">
      {/* 1. Header con Ambientes, Disponibilidad de Mesas y Filtros */}
      <SalonHeaderMozo
        pisos={planoData?.pisos_disponibles || []}
        pisoActivoId={pisoActivoId}
        onSeleccionarPiso={setPisoActivoId}
        filtroActivo={filtroActivo}
        onCambiarFiltro={setFiltroActivo}
        misMesasCount={conteos.misMesas}
        totalMesasCount={conteos.total}
        libresCount={conteos.libres}
        ocupadasCount={conteos.ocupadas}
        reservasCount={planoData?.reservas_activas_count}
        moduloReservas={planoData?.modulo_reservas === true}
        mozoNombre={planoData?.mozo_actual.nombre || 'Carlos Mendoza'}
      />

      {sinConexion && <BannerSinConexion onReintentar={refrescar} />}

      {/* Toast reactivo flotante de confirmación */}
      {toastNotificacion && (
        <div
          role="status"
          className={`fixed top-4 right-4 z-50 rounded-xl bg-slate-900 border p-3 shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-top-3 duration-300 ${
            toastNotificacion.tipo === 'advertencia'
              ? 'border-amber-500/60 text-amber-300'
              : 'border-emerald-500/50 text-emerald-300'
          }`}
        >
          {toastNotificacion.tipo === 'advertencia' ? (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <Check className="h-4 w-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastNotificacion.mensaje}</span>
        </div>
      )}

      {/* Banner Superior de Incidencia en Cocina (CU-MOZO-07 Vista 1) */}
      {mesaConQuiebre && !bannerQuiebreOculto && (
        <div className="pt-3">
          <BannerIncidenciaCocina
            mesaNumero={mesaConQuiebre.numero}
            productoNombre={mesaConQuiebre.quiebre_producto_nombre || 'Lomo Saltado Criollo'}
            minutosDesdeAlerta={2}
            onAtender={handleAtenderQuiebreDesdeBanner}
            onCerrar={() => setBannerQuiebreOculto(true)}
          />
        </div>
      )}

      {/* Botón flotante móvil para acceder al despacho (< 1024px) */}
      <div className="lg:hidden p-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 text-xs">
        <span className="text-slate-300 font-medium flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-aurea-copper" />
          Despacho en Sala:
        </span>
        <button
          onClick={() => setSidebarMovilAbierto(true)}
          className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-slate-950 flex items-center gap-1.5 active:scale-95 transition-all"
        >
          <span>{totalListos} Listos</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 2. Cuerpo Principal: Layout 70% Plano + 30% Sidebar de Despacho */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Skeleton o Grilla de Mesas (Área 70%) */}
        {cargando ? (
          <div className="flex-1 p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 animate-pulse">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-36 rounded-xl bg-slate-200" />
            ))}
          </div>
        ) : (
          <PlanoMesasGrid
            mesas={mesasFiltradas}
            onSeleccionarMesa={handleSeleccionarMesa}
            onAbrirMesaRapido={handleAbrirMesa}
            onAtenderQuiebre={handleAtenderQuiebreMesaCard}
            mesaSeleccionadaId={mesaSeleccionada?.id}
          />
        )}

        {/* Sidebar persistente en Desktop (Área 30%, ~390px) */}
        <div className="hidden lg:flex">
          <SidebarDespachoVivo
            itemsDespacho={planoData?.items_despacho || []}
            comandasPreparacion={planoData?.comandas_preparacion || []}
            alertas={planoData?.alertas_operativas || []}
            onMarcarServido={handleMarcarServido}
            misMesasActivas={planoData?.mis_mesas_activas || conteos.misMesas}
            totalVentaTurno={planoData?.total_venta_turno || 0}
          />
        </div>
      </div>

      {/* Drawer Móvil de Despacho en Vivo (< 1024px) */}
      {sidebarMovilAbierto && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setSidebarMovilAbierto(false)}
          />
          <div className="relative w-full max-w-sm bg-slate-900 h-full shadow-2xl flex flex-col z-10">
            <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-sm text-white">Despacho en Vivo</span>
              <button
                onClick={() => setSidebarMovilAbierto(false)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 bg-slate-800 rounded"
              >
                Cerrar ✕
              </button>
            </div>
            <SidebarDespachoVivo
              itemsDespacho={planoData?.items_despacho || []}
              comandasPreparacion={planoData?.comandas_preparacion || []}
              alertas={planoData?.alertas_operativas || []}
              onMarcarServido={handleMarcarServido}
              misMesasActivas={planoData?.mis_mesas_activas || conteos.misMesas}
              totalVentaTurno={planoData?.total_venta_turno || 0}
            />
          </div>
        </div>
      )}

      {/* 3. Quick-Drawer de Inspección Lateral (440px) */}
      <MesaInspeccionDrawer
        abierto={drawerAbierto}
        onCerrar={() => setDrawerAbierto(false)}
        detalle={detalleMesa}
        cargando={cargandoDetalle}
        onSolicitarOVerCuenta={handleSolicitarOVerCuenta}
        onMarcarItemServido={handleMarcarServido}
        onLiberarMesaSinConsumo={handleLiberarMesaSinConsumo}
        onAbrirModalUnir={handleAbrirModalUnir}
        onAbrirModalSeparar={handleAbrirModalSeparar}
        onAbrirModalDividir={handleAbrirModalDividir}
        onAbrirModalAnular={handleAbrirModalAnularItem}
        onAbrirModalAnularComanda={handleAbrirModalAnularComanda}
        onAtenderQuiebre={handleAtenderQuiebreDesdeDrawer}
        onSustituirPlato={handleSustituirPlatoDesdeDrawer}
        onAnularPorQuiebre={handleAnularQuiebreDesdeDrawer}
        onReabrirCuenta={handleReabrirCuenta}
      />

      {/* 4. Modal Completo de Precuenta Digital en Salón (CU-MOZO-08) */}
      {modalPrecuentaAbierto && mesaPrecuentaId && (
        <ModalPrecuentaCompleta
          isOpen={modalPrecuentaAbierto}
          onClose={() => setModalPrecuentaAbierto(false)}
          mesaId={mesaPrecuentaId}
          mesaEstadoActual={
            planoData?.mesas.find((m) => m.id === mesaPrecuentaId)?.estado || detalleMesa?.estado
          }
          onCuentaNotificada={handleCuentaNotificadaDesdeModal}
          actor="mozo"
        />
      )}

      {/* 4b. Vista de solo lectura de la precuenta ya pedida (cuenta única o dividida) */}
      {modalPrecuentaPedidaAbierto && mesaPrecuentaId && (
        <ModalPrecuentaPedida
          isOpen={modalPrecuentaPedidaAbierto}
          onClose={() => setModalPrecuentaPedidaAbierto(false)}
          mesaId={mesaPrecuentaId}
          onReabrirCuenta={
            detalleMesa?.mesa_id === mesaPrecuentaId &&
            !detalleMesa.items.some((i) => i.estado_pago === 'cobrado')
              ? handleReabrirDesdePrecuentaPedida
              : undefined
          }
        />
      )}

      {/* 5. Modal de Unión de Mesas con Mini-Mapa Espacial 5x2 (CU-MOZO-04) */}
      {modalUnirAbierto && mesaParaUnirId && (
        <ModalUnirMesas
          isOpen={modalUnirAbierto}
          onClose={() => setModalUnirAbierto(false)}
          mesaTitularId={mesaParaUnirId}
          onConfirmarUnion={handleConfirmarUnion}
        />
      )}

      {/* 6. Modal de Separación / Desvinculación de Mesas (CU-MOZO-04) */}
      {modalSepararAbierto && mesaParaSepararId && (
        <ModalSepararMesas
          isOpen={modalSepararAbierto}
          onClose={() => setModalSepararAbierto(false)}
          mesaId={mesaParaSepararId}
          validacion={validacionSeparacion}
          onConfirmarSeparacion={handleConfirmarSeparacion}
        />
      )}

      {/* 7. Modal de Bloqueo Asistido 409 Conflict por Consumo Activo (CU-MOZO-04) */}
      {modalBloqueoAbierto && mesaParaSepararId && (
        <ModalBloqueoSeparacion
          isOpen={modalBloqueoAbierto}
          onClose={() => setModalBloqueoAbierto(false)}
          mesaId={mesaParaSepararId}
          validacion={validacionSeparacion}
          onSolicitarCuenta={handleSolicitarCuentaDesdeBloqueo}
        />
      )}

      {/* 8. Modal Wizard de División de Cuenta CU-MOZO-09 (Split Comprobantes) */}
      {modalDividirAbierto && mesaParaDividirId && (
        <ModalDividirCuenta
          isOpen={modalDividirAbierto}
          onClose={() => setModalDividirAbierto(false)}
          mesaId={mesaParaDividirId}
          onDivisionConfirmada={handleDivisionConfirmada}
        />
      )}

      {/* 9. Modal Anular Ítem con Control de Merma (CU-MOZO-06 Vistas 2 y 4) */}
      {modalAnularItemAbierto && itemParaAnular && (
        <ModalAnularItem
          isOpen={modalAnularItemAbierto}
          onClose={() => {
            setModalAnularItemAbierto(false);
            setItemParaAnular(null);
          }}
          item={itemParaAnular}
          mesaNumero={detalleMesa?.numero || '04'}
          onConfirmarAnulacion={handleConfirmarAnulacionItem}
        />
      )}

      {/* 10. Modal Anular Comanda Completa y Liberar Mesa (CU-MOZO-06 Vista 3) */}
      {modalAnularComandaAbierto && (
        <ModalAnularComandaTotal
          isOpen={modalAnularComandaAbierto}
          onClose={() => {
            setModalAnularComandaAbierto(false);
            setMesaParaAnularComandaId(null);
          }}
          mesaId={mesaParaAnularComandaId || detalleMesa?.mesa_id || 'mesa-04'}
          mesaNumero={detalleMesa?.numero || '04'}
          totalConsumo={detalleMesa?.total_subtotal || 140.0}
          totalItems={detalleMesa?.items.length || 4}
          onConfirmarAnulacionTotal={handleConfirmarAnulacionComanda}
        />
      )}

      {/* 11. Modal Ficha de Reserva y Recepción en Salón (CU-MOZO-05 Vista 3) */}
      <ModalFichaReserva
        abierto={modalFichaReservaAbierto}
        reserva={reservaFichaSeleccionada}
        toleranciaMin={toleranciaFichaReserva}
        onCerrar={() => {
          setModalFichaReservaAbierto(false);
          setReservaFichaSeleccionada(null);
        }}
        onSentarComensales={handleSentarDesdeFicha}
        onRegistrarNoShow={handleNoShowDesdeFicha}
        onCancelarReserva={handleCancelarReservaDesdeFicha}
        onCambiarMesa={setReservaCambioMesa}
        onEnviarWhatsApp={(res) => {
          const mensaje = `Hola ${res.cliente_nombre}, le escribimos para confirmar su reserva de hoy a las ${res.hora_texto} para ${res.num_personas} personas en ${res.mesas_etiqueta}. ¿Nos confirma su asistencia?`;
          const url = generarEnlaceWhatsApp(res.cliente_telefono, mensaje);
          if (url) window.open(url, '_blank');
        }}
      />

      {/* Cambio de mesa de la reserva (sobre la ficha) */}
      <ModalCambiarMesaReserva
        abierto={reservaCambioMesa !== null}
        reserva={reservaCambioMesa}
        onCerrar={() => setReservaCambioMesa(null)}
        onReasignada={handleMesaReasignadaDesdeFicha}
      />

      {/* 14. Modal de Decisión Asistida en Mesa (CU-MOZO-07 Vista 2 - 620px) */}
      {incidenciaActiva && (
        <ModalResolucionIncidencia
          abierto={modalResolucionQuiebreAbierto}
          mesaNumero={incidenciaActiva.mesaNumero}
          comandaNumero={incidenciaActiva.comandaNumero}
          productoNombre={incidenciaActiva.productoNombre}
          precioUnitario={incidenciaActiva.precioUnitario}
          motivoCocina={incidenciaActiva.motivoCocina}
          onCerrar={() => setModalResolucionQuiebreAbierto(false)}
          onElegirSustitucion={handleElegirSustitucionQuiebre}
          onElegirAnulacion={handleElegirAnulacionQuiebre}
        />
      )}

      {/* 15. Modal de Sustitución Universal en Carta (CU-MOZO-07 Vista 3 - 760px) */}
      {incidenciaActiva && (
        <ModalSustitucionCarta
          abierto={modalSustitucionCartaAbierto}
          mesaId={incidenciaActiva.mesaId}
          mesaNumero={incidenciaActiva.mesaNumero}
          itemId={incidenciaActiva.itemId}
          onVolverAOpciones={() => {
            setModalSustitucionCartaAbierto(false);
            setModalResolucionQuiebreAbierto(true);
          }}
          onCerrar={() => {
            setModalSustitucionCartaAbierto(false);
            setIncidenciaActiva(null);
          }}
          onConfirmarSustitucion={handleConfirmarSustitucionPlato}
          onIrAnulacion={() => {
            setModalSustitucionCartaAbierto(false);
            setModalAnulacionQuiebreAbierto(true);
          }}
        />
      )}

      {/* 16. Modal de Confirmación de Anulación por Quiebre (CU-MOZO-07 Vista 4 - 580px) */}
      {incidenciaActiva && (
        <ModalAnulacionQuiebre
          abierto={modalAnulacionQuiebreAbierto}
          mesaNumero={incidenciaActiva.mesaNumero}
          comandaNumero={incidenciaActiva.comandaNumero}
          productoNombre={incidenciaActiva.productoNombre}
          precioUnitario={incidenciaActiva.precioUnitario}
          subtotalActual={incidenciaActiva.subtotalActual || 0}
          onVolver={() => {
            setModalAnulacionQuiebreAbierto(false);
            setModalResolucionQuiebreAbierto(true);
          }}
          onCerrar={() => {
            setModalAnulacionQuiebreAbierto(false);
            setIncidenciaActiva(null);
          }}
          onConfirmarAnulacion={handleConfirmarAnulacionQuiebre}
        />
      )}
    </div>
  );
};
