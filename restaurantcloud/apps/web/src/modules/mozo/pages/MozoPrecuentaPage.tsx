import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Send, AlertTriangle, AlertCircle, RefreshCw } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';
import { mozoService } from '@/services/serviceAdapter';
import type {
  PrecuentaMozoResponseDTO,
  PromocionSedeDTO,
  CodigoMetodoPago,
  DesgloseSUNATMozoDTO,
} from '../../../types/mozo';
import { PrecuentaHeader } from '../components/precuenta/PrecuentaHeader';
import { PrecuentaConsolidadoCard } from '../components/precuenta/PrecuentaConsolidadoCard';
import { PromocionComercialSelector } from '../components/precuenta/PromocionComercialSelector';
import { DesgloseSUNATCard } from '../components/precuenta/DesgloseSUNATCard';
import { MetodosPagoSelector } from '../components/precuenta/MetodosPagoSelector';
import { ModalQRBilletera } from '../components/precuenta/ModalQRBilletera';
import { ROUTES } from '@/router/routes.constants';
import { DIVISOR_IGV, MONTO_MINIMO_COMPROBANTE } from '@/shared/constants/tributario';
import { calcularDescuentoPromocion } from '../utils/descuentoPromocion';
import { construirOpcionesPago } from '../utils/opcionesPago';
import { mensajeDeErrorApi } from '@/shared/utils';

export const MozoPrecuentaPage: React.FC = () => {
  const { mesaId = 'mesa-04' } = useParams<{ mesaId: string }>();
  const navigate = useNavigate();

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dataOriginal, setDataOriginal] = useState<PrecuentaMozoResponseDTO | null>(null);

  // Estados interactivos
  const [promocionSeleccionada, setPromocionSeleccionada] = useState<PromocionSedeDTO | null>(null);
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<CodigoMetodoPago>('efectivo');
  const [modalQRAbierto, setModalQRAbierto] = useState(false);
  const [errorPagoBilletera, setErrorPagoBilletera] = useState<string | null>(null);
  const [enviandoNotificacion, setEnviandoNotificacion] = useState(false);
  const [cuentaPedidaExitosa, setCuentaPedidaExitosa] = useState(false);
  const [intento, setIntento] = useState(0);

  // Carga inicial
  useEffect(() => {
    let montado = true;
    setCargando(true);
    setError(null);

    mozoService
      .obtenerPrecuentaMesa(mesaId)
      .then((res: any) => {
        if (!montado) return;
        if (res.exito && res.datos) {
          setDataOriginal(res.datos);
          setPromocionSeleccionada(res.datos.promocion_activa || null);
        } else {
          setError(res.errores?.[0]?.mensaje || 'No se pudo cargar la precuenta de la mesa.');
        }
      })
      .catch((err: any) => {
        if (montado) setError(mensajeDeErrorApi(err, 'Revisa la conexión del dispositivo e inténtalo de nuevo.'));
      })
      .finally(() => {
        if (montado) setCargando(false);
      });

    return () => {
      montado = false;
    };
  }, [mesaId, intento]);

  // Recálculo determinista instantáneo según la promoción seleccionada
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

  // Manejador para notificar a caja
  // Devuelve true si la cuenta quedó registrada
  const handleNotificarCaja = async (numOp?: string): Promise<boolean> => {
    if (!calculos || enviandoNotificacion) return false;

    const esBilletera = metodoSeleccionado === 'billetera_digital';

    // Yape/Plin solo se registra desde el modal del QR, que exige el N° de operación y
    // la validación del pago: el botón principal no puede saltarse esa verificación.
    if (esBilletera && !numOp) {
      setErrorPagoBilletera(null);
      setModalQRAbierto(true);
      return false;
    }

    setEnviandoNotificacion(true);
    setErrorPagoBilletera(null);
    try {
      const res = await mozoService.solicitarCuentaMesaConDetalle({
        mesa_id: mesaId,
        metodo_pago: metodoSeleccionado,
        numero_operacion: esBilletera ? numOp : null,
        pago_verificado: esBilletera ? true : undefined,
        promocion_id: promocionSeleccionada?.id || null,
      });

      if (res.exito) {
        setCuentaPedidaExitosa(true);
        return true;
      }

      if (esBilletera) {
        setErrorPagoBilletera(res.errores?.[0]?.mensaje || 'No se pudo registrar el pago con Yape/Plin.');
      }
      return false;
    } catch (err) {
      if (!esBilletera) throw err;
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

  if (cargando) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-tinta-950 text-white" aria-busy="true">
        <header className="shrink-0 bg-aurea-navy border-b border-aurea-copper/20 px-4 md:px-6 py-3 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-white/5" aria-hidden="true" />
          <div>
            <p className="text-xs uppercase tracking-wide font-semibold text-aurea-copper">Precuenta</p>
            <h1 className="font-serif font-bold text-2xl leading-none text-white">Mesa</h1>
          </div>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 px-4 md:px-6 py-5 content-start">
          <div className="flex flex-col gap-4">
            <Skeleton tema="oscuro" className="h-64" />
            <Skeleton tema="oscuro" className="h-32" />
          </div>
          <div className="flex flex-col gap-4">
            <Skeleton tema="oscuro" className="h-52" />
            <Skeleton tema="oscuro" className="h-60" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !dataOriginal || !calculos) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-tinta-950 text-white">
        <header className="shrink-0 bg-aurea-navy border-b border-aurea-copper/20 px-4 md:px-6 py-3 flex items-center gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide font-semibold text-aurea-copper">Precuenta</p>
            <h1 className="font-serif font-bold text-2xl leading-none text-white">Mesa</h1>
          </div>
        </header>
        <div className="flex-1 grid place-items-center p-4 md:p-6">
          <div
            role="alert"
            className="max-w-md w-full rounded-xl border border-aurea-copper/25 bg-aurea-navy flex flex-col items-center text-center gap-3 px-6 py-10"
          >
            <span className="w-14 h-14 rounded-2xl border bg-estado-error-950/60 text-estado-error-300 border-estado-error-800 grid place-items-center">
              <AlertCircle className="w-7 h-7" aria-hidden="true" />
            </span>
            <h2 className="font-serif font-bold text-xl text-white">No se pudo cargar la precuenta</h2>
            <p className="text-sm text-tinta-300 max-w-xs">
              {error || 'No encontramos esta mesa.'} La mesa no se ha modificado.
            </p>
            <div className="w-full flex flex-col-reverse sm:flex-row gap-2 pt-2">
              <Button
                tema="oscuro"
                variant="outline"
                leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
                onClick={() => navigate(ROUTES.MOZO_MESAS)}
                className="flex-1 border-aurea-champagne/30 bg-aurea-champagne/15 text-aurea-champagne hover:bg-aurea-champagne/25"
              >
                Volver al salón
              </Button>
              <Button
                tema="oscuro"
                leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
                onClick={() => setIntento((n) => n + 1)}
                className="flex-1"
              >
                Reintentar
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const hayMedios = calculos.opcionesPago.length > 0;
  const comprobanteValido = calculos.totalNeto >= MONTO_MINIMO_COMPROBANTE;
  const accionBloqueada = cuentaPedidaExitosa || !comprobanteValido || !hayMedios;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-tinta-950 text-white antialiased">
      <PrecuentaHeader
        mesaId={mesaId}
        mesaNumero={dataOriginal.mesa_numero}
        esMesaUnida={dataOriginal.es_mesa_unida}
        mozoNombre={dataOriginal.mozo_nombre}
        comensales={dataOriginal.comensales}
        minutosEnMesa={dataOriginal.minutos_en_mesa}
        tieneCocinaPendiente={Boolean(dataOriginal.cobro_final_bloqueado || dataOriginal.tiene_cocina_pendiente)}
        alertaCocina={dataOriginal.alerta_cocina}
      />

      {cuentaPedidaExitosa && (
        <div
          role="status"
          className="relative overflow-hidden shrink-0 mx-4 md:mx-6 mt-4 rounded-xl border border-estado-ok-800 bg-estado-ok-950/50 p-3 pl-5 flex flex-col sm:flex-row sm:items-center gap-3 text-sm"
        >
          <span className="absolute inset-y-0 left-0 w-1 bg-estado-ok-500" aria-hidden="true" />
          <span className="flex items-start gap-3 mr-auto">
            <CheckCircle2 className="w-5 h-5 text-estado-ok-300 mt-0.5 shrink-0" aria-hidden="true" />
            <span className="text-tinta-100">
              <strong className="text-estado-ok-300">Precuenta enviada a Caja.</strong> La mesa{' '}
              {dataOriginal.mesa_numero} quedó en Cuenta pedida y Caja recibió S/ {calculos.totalNeto.toFixed(2)}.
            </span>
          </span>
          <Button
            tema="oscuro"
            leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.MOZO_MESAS)}
            className="self-end sm:self-auto"
          >
            Volver al salón
          </Button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 lg:gap-5 p-4 md:px-6 md:py-5 content-start">
        <div className="lg:min-h-0 lg:overflow-y-auto scroll-fino flex flex-col gap-4 lg:pr-1 [&>*]:shrink-0">
          <PrecuentaConsolidadoCard items={dataOriginal.items} />
          <PromocionComercialSelector
            promocionesDisponibles={dataOriginal.promociones_disponibles}
            promocionSeleccionada={promocionSeleccionada}
            onSeleccionarPromocion={setPromocionSeleccionada}
            consumoBruto={calculos.consumoBruto}
          />
        </div>

        <div className="lg:min-h-0 lg:overflow-y-auto scroll-fino flex flex-col gap-4 [&>*]:shrink-0">
          <DesgloseSUNATCard desglose={calculos.desgloseSUNAT} />

          {!hayMedios ? (
            <div
              role="status"
              className="rounded-xl border border-estado-alerta-800 bg-estado-alerta-950/50 p-3 text-sm text-tinta-100 flex items-start gap-2"
            >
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
              isComprobanteValido={comprobanteValido}
              accionEnBarraFija
              motivoBloqueoComprobante={
                `El total a pagar debe ser de al menos S/ ${MONTO_MINIMO_COMPROBANTE.toFixed(2)}. Los productos de S/ 0.00 deben ir con un producto que tenga precio.` +
                (calculos.consumoBruto === 0
                  ? ' Si la mesa consumió solo cortesías, usa "Anular Comanda Completa" en el detalle de la mesa para liberarla.'
                  : '')
              }
            />
          )}
        </div>
      </div>

      {hayMedios && (
        <div className="lg:hidden shrink-0 bg-aurea-navy border-t border-aurea-copper/30 p-3 flex items-center gap-3">
          <div className="mr-auto">
            <p className="text-xs text-tinta-300">Total a pagar</p>
            <p className="font-serif font-bold text-2xl text-aurea-copper tabular-nums leading-none">
              S/ {calculos.totalNeto.toFixed(2)}
            </p>
          </div>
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
              cuentaPedidaExitosa && 'bg-estado-ok-950/60 text-estado-ok-300 disabled:opacity-100',
              !cuentaPedidaExitosa && !comprobanteValido && 'bg-tinta-800 text-tinta-400'
            )}
          >
            {enviandoNotificacion ? 'Enviando…' : cuentaPedidaExitosa ? 'Enviada a Caja' : 'Notificar a Caja'}
          </Button>
        </div>
      )}

      {/* 3. Modal de Código QR para Billetera Digital (Yape / Plin) */}
      <ModalQRBilletera
        isOpen={modalQRAbierto}
        onClose={() => {
          setModalQRAbierto(false);
          setErrorPagoBilletera(null);
        }}
        detalle={calculos.opcionesPago.find((o) => o.codigo === 'billetera_digital')?.detalle_billetera}
        monto={calculos.totalNeto}
        onConfirmarPago={handleConfirmarQRPago}
        errorExterno={errorPagoBilletera}
        enviando={enviandoNotificacion}
      />
    </div>
  );
};

export default MozoPrecuentaPage;
