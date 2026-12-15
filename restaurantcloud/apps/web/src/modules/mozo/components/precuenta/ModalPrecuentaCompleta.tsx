import React, { useEffect, useState, useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Receipt,
  Send,
  Split,
  Timer,
  User,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { Button, EstadoBadge, EstadoError, EstadoVacio, Modal, Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';
import { SelectorComprobante } from './SelectorComprobante';
import { mozoService, cajaService } from '@/services/serviceAdapter';
import { useAuthStore } from '@/stores/authStore';
import type {
  PrecuentaMozoResponseDTO,
  PromocionSedeDTO,
  CodigoMetodoPago,
  DesgloseSUNATMozoDTO,
  EstadoMesaOperativo,
} from '../../../../types/mozo';
import { PrecuentaConsolidadoCard } from './PrecuentaConsolidadoCard';
import { PromocionComercialSelector } from './PromocionComercialSelector';
import { DesgloseSUNATCard } from './DesgloseSUNATCard';
import { MetodosPagoSelector } from './MetodosPagoSelector';
import { ModalQRBilletera } from './ModalQRBilletera';
import { DIVISOR_IGV, MONTO_MINIMO_COMPROBANTE } from '@/shared/constants/tributario';
import { calcularDescuentoPromocion } from '../../utils/descuentoPromocion';
import { construirOpcionesPago } from '../../utils/opcionesPago';
import { mensajeDeErrorApi } from '@/shared/utils';

interface ModalPrecuentaCompletaProps {
  isOpen: boolean;
  onClose: () => void;
  mesaId: string;
  mesaEstadoActual?: EstadoMesaOperativo;
  onCuentaNotificada?: (mesaId: string, totalNeto: number) => void;
  actor?: 'mozo' | 'cajero';
}

export const ModalPrecuentaCompleta: React.FC<ModalPrecuentaCompletaProps> = ({
  isOpen,
  onClose,
  mesaId,
  mesaEstadoActual,
  onCuentaNotificada,
  actor,
}) => {
  const usuario = useAuthStore((s) => s.usuario);
  const actorFinal = actor || (usuario?.rol === 'cajero' ? 'cajero' : 'mozo');

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dataOriginal, setDataOriginal] = useState<PrecuentaMozoResponseDTO | null>(null);

  // Estados interactivos
  const [promocionSeleccionada, setPromocionSeleccionada] = useState<PromocionSedeDTO | null>(null);
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<CodigoMetodoPago>('efectivo');
  const [modalQRAbierto, setModalQRAbierto] = useState(false);
  const [errorPagoBilletera, setErrorPagoBilletera] = useState<string | null>(null);
  const [enviandoNotificacion, setEnviandoNotificacion] = useState(false);
  const [tipoComprobante, setTipoComprobante] = useState<'boleta' | 'factura' | 'nota_venta'>('boleta');
  const [documentoCliente, setDocumentoCliente] = useState<string>('');
  const [nombreCliente, setNombreCliente] = useState<string>('');
  const [direccionCliente, setDireccionCliente] = useState<string>('');
  const [consumidorFinal, setConsumidorFinal] = useState<boolean>(false);
  const [buscandoDoc, setBuscandoDoc] = useState<boolean>(false);
  const [docOrigen, setDocOrigen] = useState<'bd_local' | 'api_peru' | 'sunat' | 'reniec' | null>(null);
  const [errorDoc, setErrorDoc] = useState<string | null>(null);
  const [nombreEnEdicion, setNombreEnEdicion] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [cuentaPedidaExitosa, setCuentaPedidaExitosa] = useState(
    mesaEstadoActual === 'cuenta_pedida'
  );

  useEffect(() => {
    if (mesaEstadoActual) {
      setCuentaPedidaExitosa(mesaEstadoActual === 'cuenta_pedida');
    }
  }, [mesaEstadoActual]);

  // Carga de datos de la precuenta
  useEffect(() => {
    if (!isOpen) return;

    let montado = true;
    setCargando(true);
    setError(null);

    const precuentaPromise = actorFinal === 'cajero' && (cajaService as any).obtenerPrecuentaMesa
      ? (cajaService as any).obtenerPrecuentaMesa(mesaId)
      : mozoService.obtenerPrecuentaMesa(mesaId);

    precuentaPromise
      .then((res: any) => {
        if (!montado) return;
        if (res.exito && res.datos) {
          setDataOriginal(res.datos);
          setPromocionSeleccionada(res.datos.promocion_activa || null);
          const raw = res.datos.opciones_pago || res.datos.opciones_cobro || [];
          if (raw.length > 0) {
            setMetodoSeleccionado(raw[0].codigo);
          }
        } else {
          setError(res.errores?.[0]?.mensaje || 'No se pudo cargar la precuenta de la mesa.');
        }
      })
      .catch((err: any) => {
        if (montado) {
          const mensaje = mensajeDeErrorApi(err, 'Error de conexión');
          setError(mensaje);
        }
      })
      .finally(() => {
        if (montado) setCargando(false);
      });

    return () => {
      montado = false;
    };
  }, [isOpen, mesaId, actorFinal, intento]);

  // Recálculo determinista en vivo de impuestos, descuentos y métodos de pago de BD
  const calculos = useMemo(() => {
    if (!dataOriginal) return null;

    const consumoBruto = dataOriginal.items.reduce((acc, it) => acc + it.subtotal, 0);
    const descuentoComercial = calcularDescuentoPromocion(promocionSeleccionada, consumoBruto);
    const totalNeto = Math.round((consumoBruto - descuentoComercial) * 100) / 100;
    const baseImponible = Math.round((totalNeto / DIVISOR_IGV) * 100) / 100;
    const igv = Math.round((totalNeto - baseImponible) * 100) / 100;

    const desgloseSUNAT: DesgloseSUNATMozoDTO = {
      consumo_bruto: consumoBruto,
      descuento_comercial: descuentoComercial,
      total_neto: totalNeto,
      base_imponible: baseImponible,
      igv: igv,
      tasa_igv: 0.18,
    };

    // Medios de pago habilitados en la sede (tabla metodo_pago_local), sin opciones de reserva
    const opcionesPago = construirOpcionesPago(
      (dataOriginal as any).opciones_pago || (dataOriginal as any).opciones_cobro,
      totalNeto
    );

    return {
      desgloseSUNAT,
      opcionesPago,
      consumoBruto,
      totalNeto,
    };
  }, [dataOriginal, promocionSeleccionada]);

  // Si el método elegido ya no está entre los habilitados de la sede, se pasa al primero disponible
  useEffect(() => {
    if (!calculos || calculos.opcionesPago.length === 0) return;
    if (!calculos.opcionesPago.some((o) => o.codigo === metodoSeleccionado)) {
      setMetodoSeleccionado(calculos.opcionesPago[0].codigo);
    }
  }, [calculos, metodoSeleccionado]);

  // Validación Poka-Yoke de datos de comprobante para habilitar emisión de cuenta
  const validacionComprobante = useMemo(() => {
    if (!calculos) return { valido: false, motivo: 'Calculando precuenta...' };

    if (calculos.totalNeto < MONTO_MINIMO_COMPROBANTE) {
      return {
        valido: false,
        motivo:
          `El total a pagar debe ser como mínimo S/ ${MONTO_MINIMO_COMPROBANTE.toFixed(2)}. Los productos de S/ 0.00 deben acompañar a un producto con precio.` +
          (calculos.consumoBruto === 0
            ? ' Si la mesa consumió solo cortesías, usa "Anular Comanda Completa" en el detalle de la mesa para liberarla.'
            : ''),
      };
    }

    if (tipoComprobante === 'factura') {
      const docClean = documentoCliente.trim().replace(/\D/g, '');
      if (docClean.length !== 11) {
        return { valido: false, motivo: 'Factura requiere ingresar un RUC de 11 dígitos válido.' };
      }
      if (!nombreCliente.trim()) {
        return { valido: false, motivo: 'Presiona «Buscar» para reconocer la razón social de la empresa.' };
      }
      return { valido: true, motivo: '' };
    }

    if (tipoComprobante === 'boleta') {
      const esMayorIgual700 = calculos.totalNeto >= 700;
      if (esMayorIgual700 && consumidorFinal) {
        return { valido: false, motivo: 'SUNAT exige DNI obligatorio para consumos mayores o iguales a S/ 700.00.' };
      }

      if (consumidorFinal) {
        return { valido: true, motivo: '' };
      }

      const docClean = documentoCliente.trim().replace(/\D/g, '');
      if (docClean.length !== 8) {
        return { valido: false, motivo: 'Boleta requiere DNI de 8 dígitos o marcar Consumidor Final.' };
      }
      if (!nombreCliente.trim()) {
        return { valido: false, motivo: 'Presiona «Buscar» para reconocer el DNI del cliente.' };
      }
      return { valido: true, motivo: '' };
    }

    if (tipoComprobante === 'nota_venta') {
      if (!nombreCliente.trim()) {
        return { valido: false, motivo: 'Ingresa el nombre o la referencia del cliente para la nota de venta.' };
      }
      return { valido: true, motivo: '' };
    }

    return { valido: true, motivo: '' };
  }, [calculos, tipoComprobante, documentoCliente, nombreCliente, consumidorFinal]);

  // Si el total neto supera S/ 700.00, desmarcar consumidor final automáticamente
  useEffect(() => {
    if (calculos && calculos.totalNeto >= 700 && consumidorFinal) {
      setConsumidorFinal(false);
    }
  }, [calculos?.totalNeto, consumidorFinal]);

  // Búsqueda en dos niveles: 1) BD Local de Clientes, 2) Padrón SUNAT/RENIEC
  const handleBuscarDocumento = async () => {
    if (tipoComprobante === 'nota_venta' || consumidorFinal) return;

    const docLimpio = documentoCliente.trim().replace(/\D/g, '');
    if (tipoComprobante === 'boleta' && docLimpio.length !== 8) {
      setErrorDoc('El DNI debe tener exactamente 8 dígitos.');
      return;
    }
    if (tipoComprobante === 'factura' && docLimpio.length !== 11) {
      setErrorDoc('El RUC debe tener exactamente 11 dígitos.');
      return;
    }

    setBuscandoDoc(true);
    setErrorDoc(null);

    try {
      const tipo = tipoComprobante === 'factura' ? 'RUC' : 'DNI';
      const servicioFiscal = actorFinal === 'mozo' ? mozoService : cajaService;
      const res = await servicioFiscal.consultarClienteFiscal(tipo, docLimpio);
      if (res.exito && res.datos) {
        setNombreCliente(res.datos.nombre_identificativo);
        setDocOrigen(res.datos.origen);
        if (res.datos.direccion) {
          setDireccionCliente(res.datos.direccion);
        }
      } else {
        setErrorDoc(res.errores?.[0]?.mensaje || 'No se encontró el documento en el padrón.');
      }
    } catch (err: any) {
      const msg = mensajeDeErrorApi(err, 'Error de conexión al consultar documento.');
      setErrorDoc(msg);
    } finally {
      setBuscandoDoc(false);
    }
  };

  // Transmitir detalles de pago o N° de operación a Caja
  // Devuelve true si la cuenta quedó registrada
  const handleNotificarCaja = async (numOp?: string): Promise<boolean> => {
    if (!calculos || enviandoNotificacion) return false;

    const esBilletera = ['yape', 'plin', 'billetera_digital'].includes(metodoSeleccionado);

    // Yape/Plin solo se registra desde el modal del QR, que exige el N° de operación y
    // la validación del pago: el botón principal no puede saltarse esa verificación.
    if (esBilletera && !numOp) {
      setErrorPagoBilletera(null);
      setModalQRAbierto(true);
      return false;
    }

    setEnviandoNotificacion(true);
    setErrorPagoBilletera(null);
    setErrorEnvio(null);
    try {
      const res = await mozoService.solicitarCuentaMesaConDetalle({
        mesa_id: mesaId,
        metodo_pago: metodoSeleccionado,
        numero_operacion: esBilletera ? numOp : null,
        pago_verificado: esBilletera ? true : undefined,
        promocion_id: promocionSeleccionada?.id || null,
        tipo_comprobante: tipoComprobante,
        documento_cliente: consumidorFinal ? '00000000' : documentoCliente,
        nombre_cliente: consumidorFinal ? 'CONSUMIDOR FINAL' : nombreCliente,
        consumidor_final: consumidorFinal,
      });

      if (res.exito) {
        setCuentaPedidaExitosa(true);
        onCuentaNotificada?.(mesaId, calculos.totalNeto);
        return true;
      }

      if (esBilletera) {
        setErrorPagoBilletera(res.errores?.[0]?.mensaje || 'No se pudo registrar el pago con Yape/Plin.');
      } else {
        setErrorEnvio(res.errores?.[0]?.mensaje || 'Inténtalo de nuevo.');
      }
      return false;
    } catch (err) {
      if (!esBilletera) {
        setErrorEnvio(mensajeDeErrorApi(err, 'Revisa la conexión e inténtalo de nuevo.'));
        return false;
      }
      setErrorPagoBilletera(mensajeDeErrorApi(err, 'No se pudo registrar el pago con Yape/Plin.'));
      return false;
    } finally {
      setEnviandoNotificacion(false);
    }
  };

  const handleConfirmarQRPago = async (numOp: string) => {
    // El modal solo se cierra si el servidor aceptó el número (por ejemplo, no estaba ya usado)
    if (await handleNotificarCaja(numOp)) {
      setModalQRAbierto(false);
    }
  };

  if (!isOpen) return null;

  const listo = !cargando && !error && !!dataOriginal && !!calculos;
  const esCajero = actorFinal === 'cajero';
  const textoVolver = esCajero ? 'Volver a caja' : 'Volver al salón';
  const hayMedios = !!calculos && calculos.opcionesPago.length > 0;
  const accionBloqueada = cuentaPedidaExitosa || !validacionComprobante.valido || !hayMedios;
  const minutos =
    (dataOriginal as any)?.minutos_en_mesa ?? (dataOriginal as any)?.minutos_espera_cuenta;

  const cerrarQR = () => {
    setModalQRAbierto(false);
    setErrorPagoBilletera(null);
  };

  // Escape, el fondo y la X cierran primero lo que esté encima: el QR o la edición del nombre
  const handleCerrar = () => {
    if (modalQRAbierto) cerrarQR();
    else if (nombreEnEdicion !== null) setNombreEnEdicion(null);
    else onClose();
  };

  const datos = listo && (
    <span className="inline-flex items-center gap-3 rounded-full bg-tinta-950/50 px-3.5 py-1.5 text-sm text-tinta-100 whitespace-nowrap">
      {dataOriginal.mozo_nombre && (
        <span className="inline-flex items-center gap-1.5">
          <User className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
          {dataOriginal.mozo_nombre}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 tabular-nums">
        <Users className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        {dataOriginal.comensales} {dataOriginal.comensales === 1 ? 'persona' : 'personas'}
      </span>
      {minutos !== undefined && (
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Timer className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
          {minutos} min
        </span>
      )}
    </span>
  );

  const estadoCuenta = cuentaPedidaExitosa ? (
    <EstadoBadge tema="oscuro" tono="alerta" icono={Clock}>Cuenta pedida</EstadoBadge>
  ) : (
    <EstadoBadge tema="oscuro" tono="info" icono={Receipt}>En revisión</EstadoBadge>
  );

  const botonNotificar = (className: string) => (
    <Button
      tema="oscuro"
      size="lg"
      loading={enviandoNotificacion}
      disabled={accionBloqueada}
      onClick={() => handleNotificarCaja()}
      leftIcon={
        enviandoNotificacion ? undefined : cuentaPedidaExitosa ? (
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Send className="w-4 h-4" aria-hidden="true" />
        )
      }
      className={cn(
        className,
        cuentaPedidaExitosa && 'bg-estado-ok-950/60 text-estado-ok-300 disabled:opacity-100',
        !cuentaPedidaExitosa && accionBloqueada && 'bg-tinta-800 text-tinta-400'
      )}
    >
      {enviandoNotificacion
        ? esCajero
          ? 'Generando cuenta…'
          : 'Enviando a Caja…'
        : cuentaPedidaExitosa
          ? esCajero
            ? 'Cuenta generada'
            : 'Cuenta enviada a Caja'
          : esCajero
            ? 'Generar cuenta'
            : 'Notificar a Caja'}
    </Button>
  );

  return (
    <Modal
      abierto={isOpen}
      onCerrar={handleCerrar}
      tema="oscuro"
      tamano="2xl"
      etiqueta={esCajero ? 'Precuenta · Caja' : 'Precuenta'}
      titulo={
        <span className="font-serif font-bold text-2xl leading-none">
          {dataOriginal ? `Mesa ${dataOriginal.mesa_numero}` : 'Mesa'}
        </span>
      }
      descripcion={listo ? <span className="flex flex-wrap items-center gap-2 pt-1 md:hidden">{datos}{estadoCuenta}</span> : undefined}
      emblema={
        <span className="w-11 h-11 shrink-0 rounded-xl bg-aurea-copper/20 text-aurea-copper grid place-items-center" aria-hidden="true">
          <UtensilsCrossed className="w-5 h-5" />
        </span>
      }
      accesorio={
        listo && (
          <div className="hidden md:flex items-center gap-2 self-center">
            {datos}
            {estadoCuenta}
          </div>
        )
      }
      clasePanel={cn(
        'bg-tinta-950 border-aurea-copper/50 [&>header]:bg-aurea-navy [&>header]:border-aurea-copper/20 [&>header]:py-3',
        listo && 'lg:h-[94dvh] lg:max-h-[94dvh]'
      )}
      claseCuerpo="p-0 sm:px-0 flex flex-col lg:overflow-hidden text-white"
    >
      {cargando ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 p-4" aria-busy="true">
          <div className="flex flex-col gap-3">
            <Skeleton tema="oscuro" className="h-52" />
            <Skeleton tema="oscuro" className="h-36" />
            <Skeleton tema="oscuro" className="h-32" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton tema="oscuro" className="h-52" />
            <Skeleton tema="oscuro" className="h-64" />
          </div>
        </div>
      ) : !listo ? (
        <EstadoError
          tema="oscuro"
          titulo="No se pudo cargar la precuenta"
          mensaje={`${error || 'No se pudo obtener la precuenta.'} La mesa no se ha modificado.`}
          onReintentar={() => setIntento((n) => n + 1)}
        />
      ) : (
        <>
          {(dataOriginal.cobro_final_bloqueado || dataOriginal.tiene_cocina_pendiente) && (
            <div role="status" className="relative overflow-hidden shrink-0 mx-4 mt-3 rounded-xl border border-estado-alerta-800 bg-estado-alerta-950/50 p-2.5 pl-5 flex items-center gap-3 text-sm">
              <span className="absolute inset-y-0 left-0 w-1 bg-estado-alerta-400" aria-hidden="true" />
              <AlertTriangle className="w-5 h-5 shrink-0 text-estado-alerta-300" aria-hidden="true" />
              <p className="text-tinta-100">
                <strong className="text-estado-alerta-300">Cobro final bloqueado:</strong>{' '}
                {dataOriginal.alerta_cocina || 'Hay platos sin servir.'} Puedes presentar la precuenta, pero Caja no
                podrá cerrar el cobro hasta que se sirvan o anulen.
              </p>
            </div>
          )}

          {errorEnvio && (
            <div role="alert" className="relative overflow-hidden shrink-0 mx-4 mt-3 rounded-xl border border-estado-error-800 bg-estado-error-950/50 p-2.5 pl-5 flex items-center gap-3 text-sm">
              <span className="absolute inset-y-0 left-0 w-1 bg-estado-error-400" aria-hidden="true" />
              <AlertCircle className="w-5 h-5 shrink-0 text-estado-error-300" aria-hidden="true" />
              <p className="text-tinta-100">
                <strong className="text-estado-error-300">
                  {esCajero ? 'No se pudo generar la cuenta.' : 'No se pudo avisar a Caja.'}
                </strong>{' '}
                {errorEnvio}
              </p>
            </div>
          )}

          {cuentaPedidaExitosa && (
            <div role="status" className="relative overflow-hidden shrink-0 mx-4 mt-3 rounded-xl border border-estado-ok-800 bg-estado-ok-950/50 p-2.5 pl-5 flex flex-col sm:flex-row sm:items-center gap-3 text-sm">
              <span className="absolute inset-y-0 left-0 w-1 bg-estado-ok-500" aria-hidden="true" />
              <CheckCircle2 className="hidden sm:block w-5 h-5 shrink-0 text-estado-ok-300" aria-hidden="true" />
              <p className="mr-auto text-tinta-100">
                <strong className="text-estado-ok-300">
                  {esCajero ? 'Cuenta generada.' : 'Precuenta enviada a Caja.'}
                </strong>{' '}
                La mesa {dataOriginal.mesa_numero} quedó en Cuenta pedida.
              </p>
              <Button tema="oscuro" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} onClick={onClose} className="self-end sm:self-auto">
                {textoVolver}
              </Button>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col gap-3 p-4 [&>*]:shrink-0 lg:grid lg:grid-cols-[1fr_360px] lg:grid-rows-[minmax(0,1fr)] lg:gap-4">
            {/* Lo que se revisa: consumo, comprobante y promociones */}
            <div className="min-w-0 flex flex-col gap-3 [&>*]:shrink-0 lg:min-h-0 lg:overflow-y-auto scroll-fino">
              {dataOriginal.subcuentas && dataOriginal.subcuentas.length > 0 && (
                <section className="rounded-xl border border-aurea-copper/25 bg-aurea-navy">
                  <div className="flex flex-wrap items-center gap-2 px-4 pt-4 pb-3">
                    <Split className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-white">Cuenta dividida en {dataOriginal.subcuentas.length}</h2>
                    <span className="ml-auto text-xs text-tinta-300">Se cobra por separado en Caja</span>
                  </div>
                  <ul className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {dataOriginal.subcuentas.map((sub) => (
                      <li key={sub.id} className="rounded-xl border border-white/15 bg-white/5 p-2.5 flex flex-col gap-1.5">
                        <div className="flex justify-between gap-2 text-sm font-semibold text-white">
                          <span className="truncate">{sub.nombre_titular || sub.nombre_referencia}</span>
                          <span className="tabular-nums whitespace-nowrap">S/ {Number(sub.total_neto).toFixed(2)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-tinta-300 first-letter:uppercase">
                            {[sub.tipo_comprobante?.replace('_', ' de '), sub.medio_pago_tentativo?.replace('_', ' ')]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {sub.estado === 'cobrado' ? (
                            <EstadoBadge tema="oscuro" tono="ok" icono={CheckCircle2}>Cobrado</EstadoBadge>
                          ) : (
                            <EstadoBadge tema="oscuro" tono="alerta" icono={Clock}>Pendiente</EstadoBadge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {dataOriginal.items.length === 0 ? (
                <section className="rounded-xl border border-aurea-copper/25 bg-aurea-navy">
                  <EstadoVacio tema="oscuro" icono={UtensilsCrossed} titulo="Sin consumos" descripcion="Esta mesa todavía no tiene platos registrados." />
                </section>
              ) : (
                <PrecuentaConsolidadoCard
                  items={dataOriginal.items}
                  className="lg:!shrink lg:grow lg:basis-0 lg:min-h-[230px] lg:flex lg:flex-col"
                  claseLista="lg:max-h-none lg:flex-1 lg:min-h-0"
                />
              )}

              <SelectorComprobante
                tipo={tipoComprobante}
                onTipo={(tipo) => {
                  setTipoComprobante(tipo);
                  setErrorDoc(null);
                  setNombreEnEdicion(null);
                  if (tipo !== 'boleta') setConsumidorFinal(false);
                }}
                documento={documentoCliente}
                onDocumento={(valor) => {
                  setDocumentoCliente(valor);
                  setErrorDoc(null);
                }}
                onBuscar={handleBuscarDocumento}
                buscando={buscandoDoc}
                error={errorDoc}
                nombre={nombreCliente}
                onNombre={setNombreCliente}
                direccion={direccionCliente}
                origen={docOrigen}
                nombreEnEdicion={nombreEnEdicion}
                onNombreEnEdicion={setNombreEnEdicion}
                consumidorFinal={consumidorFinal}
                onConsumidorFinal={setConsumidorFinal}
                exigeDni={calculos.totalNeto >= 700}
              />

              <PromocionComercialSelector
                promocionesDisponibles={dataOriginal.promociones_disponibles}
                promocionSeleccionada={promocionSeleccionada}
                onSeleccionarPromocion={setPromocionSeleccionada}
                consumoBruto={calculos.consumoBruto}
              />
            </div>

            {/* Lo que se cobra: resumen, método de pago y el botón siempre a la vista */}
            <div className="flex flex-col gap-3 lg:min-h-0">
              <div className="flex flex-col gap-3 [&>*]:shrink-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scroll-fino">
                <DesgloseSUNATCard desglose={calculos.desgloseSUNAT} />

                {!hayMedios ? (
                  <div role="status" className="rounded-xl border border-estado-alerta-800 bg-estado-alerta-950/50 p-3 text-sm text-tinta-100 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-estado-alerta-300 mt-0.5 shrink-0" aria-hidden="true" />
                    La sede no tiene medios de pago habilitados. Pide a un administrador que los configure en Formas de pago.
                  </div>
                ) : (
                  <MetodosPagoSelector
                    opcionesPago={calculos.opcionesPago}
                    metodoSeleccionado={metodoSeleccionado}
                    onSeleccionarMetodo={setMetodoSeleccionado}
                    onAbrirModalQR={() => setModalQRAbierto(true)}
                    onNotificarCaja={() => handleNotificarCaja()}
                    enviandoNotificacion={enviandoNotificacion}
                    cuentaPedidaExitosa={cuentaPedidaExitosa}
                    actor={actorFinal}
                    isComprobanteValido={validacionComprobante.valido}
                    motivoBloqueoComprobante={validacionComprobante.motivo}
                    sinAccion
                  />
                )}
              </div>

              <div className="hidden lg:flex shrink-0 flex-col gap-2 pt-3 border-t border-white/10">
                {botonNotificar('w-full')}
                <p className="text-xs text-tinta-300 text-center">
                  {cuentaPedidaExitosa
                    ? 'La mesa ya está en Cuenta pedida.'
                    : esCajero
                      ? 'La mesa quedará en Cuenta pedida hasta que se cobre.'
                      : 'La mesa pasará a Cuenta pedida y Caja recibirá el aviso.'}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:hidden shrink-0 bg-aurea-navy border-t border-aurea-copper/30 p-3 flex items-center gap-3">
            <div className="mr-auto">
              <p className="text-xs text-tinta-300">Total a pagar</p>
              <p className="font-serif font-bold text-2xl text-aurea-copper tabular-nums leading-none">
                S/ {calculos.totalNeto.toFixed(2)}
              </p>
            </div>
            {botonNotificar('')}
          </div>
        </>
      )}

      {/* Sub-modal del QR de Yape o Plin; va dentro del panel para que el foco quede atrapado con él */}
      {calculos && (
        <ModalQRBilletera
          isOpen={modalQRAbierto}
          onClose={cerrarQR}
          detalle={calculos.opcionesPago.find((o) => ['yape', 'plin', 'billetera_digital'].includes(o.codigo))?.detalle_billetera}
          monto={calculos.totalNeto}
          onConfirmarPago={handleConfirmarQRPago}
          actor={actorFinal}
          errorExterno={errorPagoBilletera}
          enviando={enviandoNotificacion}
        />
      )}
    </Modal>
  );
};
