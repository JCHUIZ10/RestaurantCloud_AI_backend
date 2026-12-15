import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Receipt,
  Send,
  Split,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { Button, EstadoError, EstadoVacio, Modal, Skeleton } from '@/components/ui';
import {
  ItemParaDividirDTO,
  SubcuentaConfigDTO,
  PromocionSedeDTO,
  DividirCuentaResponseDTO,
  DetalleBilleteraDigitalDTO,
} from '@/types/mozo';
import { mozoService, cajaService } from '@/services/serviceAdapter';
import { Paso1AsignacionItems } from './Paso1AsignacionItems';
import { Paso2ConfiguracionComprobantes } from './Paso2ConfiguracionComprobantes';

import { CONSUMIDOR_FINAL_DOC, CONSUMIDOR_FINAL_NOMBRE, permiteConsumidorFinal } from './consumidorFinal';
import { DIVISOR_IGV } from '@/shared/constants/tributario';
import { mensajeDeErrorApi } from '@/shared/utils';
import { calcularMontosSubcuenta, subcuentaSinImporte } from './montosSubcuenta';
import { itemsPorRepartir, MENSAJE_SIN_IMPORTE, problemaDeSubcuenta } from './repartoSubcuentas';

interface ModalDividirCuentaProps {
  isOpen: boolean;
  onClose: () => void;
  mesaId: string;
  onDivisionConfirmada: (datos: DividirCuentaResponseDTO) => void;
  actor?: 'mozo' | 'cajero';
}

export const ModalDividirCuenta: React.FC<ModalDividirCuentaProps> = ({
  isOpen,
  onClose,
  mesaId,
  onDivisionConfirmada,
  actor = 'mozo',
}) => {
  // El cajero usa los endpoints /caja/*, el mozo los /mozo/*
  const splitService = actor === 'cajero' ? cajaService : mozoService;

  const [paso, setPaso] = useState<1 | 2>(1);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [errorGlobal, setErrorGlobal] = useState<string | null>(null);
  // La comanda no llegó: no hay nada que repartir, solo reintentar
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  // Sin valores de relleno: solo se llena con lo que responde el backend
  const [mesaInfo, setMesaInfo] = useState({
    numero: '',
    comensales: 0,
    pedidoId: '',
    totalBruto: 0,
  });

  const [items, setItems] = useState<ItemParaDividirDTO[]>([]);
  const [subcuentas, setSubcuentas] = useState<SubcuentaConfigDTO[]>([]);
  const [promociones, setPromociones] = useState<PromocionSedeDTO[]>([]);
  // null = aún no se conocen (se muestran todos y el backend valida)
  const [metodosPagoActivos, setMetodosPagoActivos] = useState<string[] | null>(null);
  // Comisión (%) que la sede cobra por tarjeta; viene de metodo_pago_local
  const [comisionPorMedio, setComisionPorMedio] = useState<Record<string, number>>({});
  const [detalleBilletera, setDetalleBilletera] = useState<DetalleBilleteraDigitalDTO | null>(null);

  useEffect(() => {
    if (isOpen && mesaId) {
      cargarDatosIniciales();
    }
  }, [isOpen, mesaId]);

  // Si una subcuenta alcanza el límite, deja de ser consumidor final y debe identificarse con DNI
  useEffect(() => {
    const hayExcedidas = subcuentas.some(
      (s) => s.consumidor_final_sin_doc && !permiteConsumidorFinal(s.total_neto)
    );
    if (!hayExcedidas) return;
    setSubcuentas((prev) =>
      prev.map((s) =>
        s.consumidor_final_sin_doc && !permiteConsumidorFinal(s.total_neto)
          ? {
              ...s,
              consumidor_final_sin_doc: false,
              documento_cliente: '',
              nombre_cliente: '',
              direccion_cliente: '',
            }
          : s
      )
    );
  }, [subcuentas]);

  const cargarDatosIniciales = async () => {
    setCargando(true);
    setErrorGlobal(null);
    setErrorCarga(null);
    setPaso(1);
    let comandaCargada = false;

    try {
      // 1. Cargar ítems disponibles para dividir desde la API real
      const resItems = await splitService.obtenerItemsParaDividir(mesaId);
      // 2. Cargar precuenta para promociones disponibles
      const resPrecuenta = await mozoService.obtenerPrecuentaMesa(mesaId);

      if (!resItems.exito || !resItems.datos) {
        setItems([]);
        setSubcuentas([]);
        setErrorCarga(resItems.errores?.[0]?.mensaje || 'No se pudo cargar la comanda de la mesa.');
      }

      if (resItems.exito && resItems.datos) {
        comandaCargada = true;
        setMesaInfo({
          numero: resItems.datos.mesa_numero,
          comensales: resItems.datos.comensales,
          pedidoId: resItems.datos.pedido_id,
          totalBruto: resItems.datos.total_bruto,
        });
        setItems(resItems.datos.items);

        // Si existen subcuentas previas en la base de datos (ej. pre-guardadas o semillas), re-poblarlas
        const previas = (resItems.datos as any).subcuentas_existentes;
        if (previas && Array.isArray(previas) && previas.length >= 2) {
          const subsCargadas: SubcuentaConfigDTO[] = previas.map((p: any) => {
            const itemsDeEsta = resItems.datos.items.filter(
              (i: any) => i.subcuenta_asignada_id === p.id
            );
            return {
              id: p.id,
              numero_subcuenta: p.numero_subcuenta,
              nombre_referencia: p.nombre_referencia || `Comensal #${p.numero_subcuenta}`,
              items: itemsDeEsta,
              tipo_comprobante: p.tipo_comprobante || 'boleta',
              documento_cliente: p.documento_cliente || '',
              nombre_cliente: p.nombre_cliente || '',
              direccion_cliente: p.direccion_cliente || '',
              consumidor_final_sin_doc: !p.documento_cliente,
              medio_pago: p.medio_pago || 'efectivo',
              promocion_id: p.promocion_id || null,
              subtotal_bruto: Number(p.subtotal_bruto) || 0,
              descuento: Number(p.descuento) || 0,
              monto_recargo: Number(p.monto_recargo) || 0,
              total_neto: Number(p.total_neto) || 0,
              base_imponible: Math.round(((Number(p.total_neto) || 0) / DIVISOR_IGV) * 100) / 100,
              igv: Math.round(((Number(p.total_neto) || 0) - (Number(p.total_neto) || 0) / DIVISOR_IGV) * 100) / 100,
            };
          });
          setSubcuentas(subsCargadas);
        } else {
          // Inicializar 2 subcuentas por defecto
          const sub1: SubcuentaConfigDTO = {
            id: 'sub-1',
            numero_subcuenta: 1,
            nombre_referencia: 'Comensal A',
            items: [],
            tipo_comprobante: 'boleta',
            documento_cliente: CONSUMIDOR_FINAL_DOC,
            nombre_cliente: CONSUMIDOR_FINAL_NOMBRE,
            direccion_cliente: '',
            consumidor_final_sin_doc: true,
            medio_pago: 'efectivo',
            subtotal_bruto: 0,
            descuento: 0,
            monto_recargo: 0,
            total_neto: 0,
            base_imponible: 0,
            igv: 0,
          };

          const sub2: SubcuentaConfigDTO = {
            id: 'sub-2',
            numero_subcuenta: 2,
            nombre_referencia: 'Comensal B',
            items: [],
            tipo_comprobante: 'boleta',
            documento_cliente: CONSUMIDOR_FINAL_DOC,
            nombre_cliente: CONSUMIDOR_FINAL_NOMBRE,
            direccion_cliente: '',
            consumidor_final_sin_doc: true,
            medio_pago: 'efectivo',
            subtotal_bruto: 0,
            descuento: 0,
            monto_recargo: 0,
            total_neto: 0,
            base_imponible: 0,
            igv: 0,
          };

          setSubcuentas([sub1, sub2]);
        }
      }

      if (resPrecuenta.exito && resPrecuenta.datos) {
        setPromociones(resPrecuenta.datos.promociones_disponibles || []);

        // Medios de pago habilitados en la sede: ninguna subcuenta puede usar otro
        const activos = (resPrecuenta.datos.opciones_pago || []).map((o) => o.codigo);
        if (activos.length > 0) {
          setMetodosPagoActivos(activos);
          setComisionPorMedio(
            Object.fromEntries(
              (resPrecuenta.datos.opciones_pago || []).map((o) => [o.codigo, Number(o.comision_porcentaje) || 0])
            )
          );
          const billetera = (resPrecuenta.datos.opciones_pago || []).find((o) => o.codigo === 'billetera_digital');
          setDetalleBilletera(billetera?.detalle_billetera || null);
          setSubcuentas((prev) =>
            prev.map((s) =>
              activos.includes(s.medio_pago)
                ? s
                : {
                    ...s,
                    medio_pago: activos.includes('efectivo') ? 'efectivo' : activos[0],
                    total_neto: Math.round((s.total_neto - s.monto_recargo) * 100) / 100,
                    monto_recargo: 0,
                  }
            )
          );
        }
      }
    } catch {
      if (comandaCargada) setErrorGlobal('No se pudieron cargar las promociones y medios de pago.');
      else setErrorCarga('Revisa la conexión del dispositivo. La mesa no se ha modificado.');
    } finally {
      setCargando(false);
    }
  };

  if (!isOpen) return null;

  // Validación para pasar a Paso 2 (todos los ítems deben estar asignados)
  const itemsPendientes = itemsPorRepartir(items, subcuentas);
  const subcuentasSinImporte = subcuentas.filter(subcuentaSinImporte);
  const puedeAvanzarAPaso2 =
    Boolean(mesaInfo.pedidoId) &&
    itemsPendientes.length === 0 &&
    subcuentas.some((s) => s.items.length > 0) &&
    subcuentasSinImporte.length === 0;
  const subcuentasPendientesDeVerificar = subcuentas.filter(
    (s) => s.items.length > 0 && s.medio_pago === 'billetera_digital' && !s.pago_verificado
  );

  // Validación final antes de enviar a caja
  const validarPaso2 = (): string | null => {
    for (const sub of subcuentas) {
      if (sub.items.length === 0) continue;
      const problema = problemaDeSubcuenta(sub, metodosPagoActivos);
      if (problema) return problema.mensaje;
    }
    return null;
  };

  const handleEnviarSubcuentasACaja = async () => {
    if (!mesaInfo.pedidoId) {
      setErrorGlobal('No se cargó la comanda de la mesa. Cierra el modal e inténtalo de nuevo.');
      return;
    }

    const errorValidacion = validarPaso2();
    if (errorValidacion) {
      setErrorGlobal(errorValidacion);
      return;
    }

    setEnviando(true);
    setErrorGlobal(null);

    // Filtrar subcuentas activas que contengan ítems
    // Las boletas de consumidor final siempre viajan con sus datos genéricos
    const subcuentasActivas = subcuentas
      .filter((s) => s.items.length > 0)
      .map((s) =>
        s.tipo_comprobante === 'boleta' && s.consumidor_final_sin_doc
          ? {
              ...s,
              documento_cliente: CONSUMIDOR_FINAL_DOC,
              nombre_cliente: CONSUMIDOR_FINAL_NOMBRE,
            }
          : s
      );

    try {
      const res = await splitService.dividirCuentaMesa({
        mesa_id: mesaId,
        pedido_id: mesaInfo.pedidoId,
        subcuentas: subcuentasActivas,
      });

      if (res.exito && res.datos) {
        onDivisionConfirmada(res.datos);
        onClose();
      } else {
        setErrorGlobal(res.errores?.[0]?.mensaje || 'Error al enviar las subcuentas.');
      }
    } catch (err) {
      setErrorGlobal(mensajeDeErrorApi(err, 'Error de red al procesar la división de la comanda.'));
    } finally {
      setEnviando(false);
    }
  };

  const totalAsignadoNeto = subcuentas.reduce((sum, s) => sum + s.total_neto, 0);
  const montoPendiente = itemsPendientes.reduce((sum, item) => sum + item.subtotal, 0);
  const porcentaje = items.length > 0 ? Math.round(((items.length - itemsPendientes.length) / items.length) * 100) : 0;
  const sinComanda = !cargando && (Boolean(errorCarga) || items.length === 0);

  const continuarAPaso2 = () => {
    setErrorGlobal(null);
    // Recalcula descuento, recargo, base e IGV de todas las subcuentas
    // Los ítems pudieron cambiar: todo pago por Yape/Plin se verifica de nuevo en el paso 2
    setSubcuentas((prev) =>
      prev.map((s) => ({
        ...calcularMontosSubcuenta(s, promociones, comisionPorMedio),
        numero_operacion: null,
        pago_verificado: false,
      }))
    );
    setPaso(2);
  };

  const volverAPaso1 = () => {
    setErrorGlobal(null);
    setPaso(1);
  };

  let mensajePie = '';
  if (paso === 1) {
    if (subcuentasSinImporte.length > 0) {
      mensajePie = `Cuenta ${subcuentasSinImporte.map((s) => s.numero_subcuenta).join(', ')}: ${MENSAJE_SIN_IMPORTE}`;
    } else if (itemsPendientes.length > 0) {
      mensajePie = 'Reparte todos los platos para continuar.';
    }
  } else if (subcuentasPendientesDeVerificar.length > 0) {
    mensajePie = `Cuenta ${subcuentasPendientesDeVerificar.map((s) => s.numero_subcuenta).join(', ')}: verifica el pago con Yape/Plin para continuar.`;
  }

  const indicador = (numero: 1 | 2, texto: string, corto: string) => {
    const activo = paso === numero;
    const hecho = paso > numero;
    return (
      <li
        aria-current={activo ? 'step' : undefined}
        className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ${activo ? 'font-bold bg-champan-100' : 'text-aurea-navy/70'}`}
      >
        <span
          className={`w-6 h-6 rounded-full grid place-items-center text-xs font-bold ${
            activo ? 'bg-aurea-navy text-aurea-champagne' : hecho ? 'bg-estado-ok-600 text-white' : 'border border-cobre-300'
          }`}
        >
          {hecho ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : numero}
        </span>
        <span className="hidden sm:inline">{texto}</span>
        <span className="sm:hidden">{corto}</span>
      </li>
    );
  };

  const barra = sinComanda ? undefined : (
    <div className="flex items-center gap-3 bg-white px-3 sm:px-4 py-2 text-aurea-navy">
      <ol className="flex items-center gap-1.5">
        {indicador(1, 'Repartir platos', 'Platos')}
        <ChevronRight className="w-4 h-4 text-cobre-400" aria-hidden="true" />
        {indicador(2, 'Comprobantes y pago', 'Comprobantes')}
      </ol>
      {!cargando && paso === 1 && (
        <div className="ml-auto flex items-center gap-3 text-sm">
          <p className="hidden lg:block tabular-nums">
            <strong>
              {items.length - itemsPendientes.length} de {items.length}
            </strong>{' '}
            repartidas ·{' '}
            <span className={itemsPendientes.length ? 'font-semibold text-estado-alerta-700' : 'font-semibold text-estado-ok-700'}>
              {itemsPendientes.length ? `Falta S/ ${montoPendiente.toFixed(2)}` : 'Completo'}
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Platos repartidos"
            aria-valuenow={porcentaje}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-10 sm:w-32 h-2 rounded-full bg-champan-200 overflow-hidden"
          >
            <div
              className={`h-full ${porcentaje === 100 ? 'bg-estado-ok-600' : 'bg-aurea-copper'}`}
              style={{ width: `${porcentaje}%` }}
            />
          </div>
        </div>
      )}
      {!cargando && paso === 2 && (
        <p className="ml-auto hidden sm:block text-sm tabular-nums">
          <strong>{subcuentas.filter((s) => s.items.length > 0).length}</strong> cuentas ·{' '}
          <strong>S/ {totalAsignadoNeto.toFixed(2)}</strong>
        </p>
      )}
    </div>
  );

  const textoEnviar = actor === 'cajero' ? 'Confirmar y habilitar cobro' : 'Enviar a Caja';
  const textoEnviando = actor === 'cajero' ? 'Guardando en Caja…' : 'Enviando a Caja…';
  const IconoEnviar = actor === 'cajero' ? CheckCircle2 : Send;

  // En móvil las dos acciones comparten fila y el aviso va encima
  const pie = sinComanda ? undefined : (
    <div className="flex flex-wrap items-center gap-2 sm:!w-full">
      {paso === 1 ? (
        <Button variant="outline" onClick={onClose} className="sm:mr-auto">
          Cancelar
        </Button>
      ) : (
        <Button
          variant="outline"
          onClick={volverAPaso1}
          disabled={enviando}
          leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
          className="sm:mr-auto"
        >
          <span className="sm:hidden">Platos</span>
          <span className="hidden sm:inline">Volver a los platos</span>
        </Button>
      )}
      {!cargando && mensajePie && (
        <p className="order-first w-full sm:order-none sm:w-auto sm:max-w-sm text-center sm:text-right text-sm font-medium text-estado-alerta-800">{mensajePie}</p>
      )}
      {paso === 1 ? (
        <Button size="lg" className="flex-1 sm:flex-none" disabled={cargando || !puedeAvanzarAPaso2} onClick={continuarAPaso2}>
          Continuar
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Button>
      ) : (
        <Button
          size="lg"
          className="flex-1 sm:flex-none px-3 sm:px-6"
          loading={enviando}
          disabled={subcuentasPendientesDeVerificar.length > 0}
          onClick={handleEnviarSubcuentasACaja}
          leftIcon={<IconoEnviar className="w-4 h-4" aria-hidden="true" />}
        >
          {enviando ? textoEnviando : textoEnviar}
          {!enviando && <span className="hidden sm:inline">· S/ {totalAsignadoNeto.toFixed(2)}</span>}
        </Button>
      )}
    </div>
  );

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!enviando}
      soloCierreExplicito
      tamano="2xl"
      contraste
      cabeceraMarina
      etiqueta={`Dividir cuenta · ${actor === 'cajero' ? 'Caja' : 'Salón'}`}
      titulo={mesaInfo.numero ? `Mesa ${mesaInfo.numero}` : 'Mesa'}
      emblema={
        <span
          className="w-10 h-10 shrink-0 rounded-xl border border-aurea-copper/30 bg-aurea-champagne/15 text-aurea-champagne grid place-items-center"
          aria-hidden="true"
        >
          <Split className="w-5 h-5" />
        </span>
      }
      accesorio={
        mesaInfo.pedidoId && !cargando ? (
          <div className="hidden md:flex self-center items-center gap-3 rounded-full bg-tinta-950/50 px-3.5 py-1.5 text-sm text-aurea-ivory">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
              {mesaInfo.comensales} personas
            </span>
            <span className="w-px h-4 bg-white/20" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Receipt className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
              S/ {mesaInfo.totalBruto.toFixed(2)}
            </span>
          </div>
        ) : undefined
      }
      barra={barra}
      pie={pie}
      clasePanel="h-[92dvh] max-h-[92dvh]"
      claseCuerpo="p-0 sm:px-0 flex flex-col overflow-hidden"
    >
      {errorGlobal && !cargando && (
        <div
          role="alert"
          className="shrink-0 mx-3 sm:mx-4 mt-3 flex items-start gap-2 rounded-xl border border-estado-error-200 bg-estado-error-50 px-3 py-2 text-sm text-estado-error-800"
        >
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          {errorGlobal}
        </div>
      )}

      {cargando ? (
        <div aria-busy="true" aria-label="Cargando la comanda" className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
          <Skeleton className="h-full min-h-40" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        </div>
      ) : errorCarga ? (
        <EstadoError
          className="my-auto"
          titulo="No se pudo cargar la comanda"
          mensaje={errorCarga}
          onReintentar={cargarDatosIniciales}
        />
      ) : items.length === 0 ? (
        <EstadoVacio
          className="my-auto"
          icono={UtensilsCrossed}
          titulo="No hay platos para dividir"
          descripcion="Esta mesa todavía no tiene consumos registrados."
          accion={
            <Button variant="outline" onClick={onClose}>
              Cerrar
            </Button>
          }
        />
      ) : paso === 1 ? (
        <Paso1AsignacionItems
          items={items}
          subcuentas={subcuentas}
          onActualizarItems={setItems}
          onActualizarSubcuentas={setSubcuentas}
        />
      ) : (
        <Paso2ConfiguracionComprobantes
          actor={actor}
          subcuentas={subcuentas.filter((s) => s.items.length > 0)}
          promocionesDisponibles={promociones}
          metodosPagoActivos={metodosPagoActivos}
          comisionPorMedio={comisionPorMedio}
          detalleBilletera={detalleBilletera}
          onActualizarSubcuentas={(actualizadas) => {
            // Mantener subcuentas vacías si las hubiere
            const mapa = new Map(actualizadas.map((s) => [s.id, s]));
            const unificadas = subcuentas.map((s) => mapa.get(s.id) || s);
            setSubcuentas(unificadas);
          }}
        />
      )}
    </Modal>
  );
};
