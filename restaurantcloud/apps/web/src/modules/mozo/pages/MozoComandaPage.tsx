import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronUp } from 'lucide-react';
import {
  CatalogoProductosMozoDTO,
  HistorialMesaComandaDTO,
  ItemPedidoBorrador,
  ProductoCatalogoMozoDTO,
  ConflictoStockDTO,
  CodigoConflictoStock,
} from '@/types/mozo';
import type { AppError } from '@/types/api';
import { mozoService } from '@/services/serviceAdapter';
import { ComandaHeader } from '../components/comanda/ComandaHeader';
import { CatalogoCartaGrid } from '../components/comanda/CatalogoCartaGrid';
import { TicketComandaPanel, PieTicketComanda } from '../components/comanda/TicketComandaPanel';
import { ModalNotaCocina } from '../components/comanda/ModalNotaCocina';
import { ModalConflictoStock } from '../components/comanda/ModalConflictoStock';
import { ROUTES } from '@/router/routes.constants';
import { Button, Drawer, ModalConfirmacion, Skeleton, useToast } from '@/components/ui';

const CODIGOS_CONFLICTO_STOCK: CodigoConflictoStock[] = [
  'ERR_PRODUCTO_AGOTADO',
  'ERR_STOCK_INSUFICIENTE',
];

/** Error 409 del backend con los campos extra del producto en conflicto. */
type ErrorEnvioPedido = AppError & {
  producto_id?: string;
  producto_nombre?: string;
  insumo_limitante?: string;
  cantidad_solicitada?: number;
  raciones_disponibles?: number;
};

export const MozoComandaPage: React.FC = () => {
  const { mesaId = 'mesa-04' } = useParams<{ mesaId: string }>();
  const navigate = useNavigate();

  // Estados de carga y datos principales
  const [cargando, setCargando] = useState<boolean>(true);
  const [catalogo, setCatalogo] = useState<CatalogoProductosMozoDTO | null>(null);
  const [historial, setHistorial] = useState<HistorialMesaComandaDTO | null>(null);

  // Estado del borrador de la comanda
  const [itemsBorrador, setItemsBorrador] = useState<ItemPedidoBorrador[]>([]);
  const [rondaActual, setRondaActual] = useState<number>(1);
  const [enviando, setEnviando] = useState<boolean>(false);

  // Estados de Modales
  const [itemParaNota, setItemParaNota] = useState<ItemPedidoBorrador | null>(null);
  const [modalNotaAbierto, setModalNotaAbierto] = useState<boolean>(false);

  const [conflictoStock, setConflictoStock] = useState<ConflictoStockDTO | null>(null);
  const [modalConflictoAbierto, setModalConflictoAbierto] = useState<boolean>(false);

  // Estados interactivos
  const [ticketMovilAbierto, setTicketMovilAbierto] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<boolean>(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState<boolean>(false);
  const toast = useToast();

  const mostrarToastError = (mensaje: string) => toast.mostrar(mensaje, 'error');

  // Cargar datos iniciales
  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setErrorCarga(false);
    // La carta y el historial se piden por separado: si uno falla, el otro igual se muestra
    const [resCat, resHist] = await Promise.allSettled([
      mozoService.obtenerCatalogoCarta(mesaId),
      mozoService.obtenerHistorialMesa(mesaId),
    ]);

    if (resCat.status === 'fulfilled' && resCat.value.exito) setCatalogo(resCat.value.datos);
    else setErrorCarga(true);

    if (resHist.status === 'fulfilled' && resHist.value.exito) {
      setHistorial(resHist.value.datos);
      setRondaActual(resHist.value.datos.ronda_actual);
    }
    setCargando(false);
  }, [mesaId]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const esCuentaPedida = Boolean(
    (historial as any)?.cuenta_pedida || (historial as any)?.estado_mesa === 'cuenta_pedida'
  );

  // 1. Agregar producto al borrador táctil
  const handleAgregarProducto = (producto: ProductoCatalogoMozoDTO) => {
    if (esCuentaPedida) return;
    if (producto.disponibilidad === 'agotado') return;

    setItemsBorrador((prev) => {
      const index = prev.findIndex((it) => it.producto_id === producto.id);
      if (index >= 0) {
        // Incrementa cantidad existente
        const copia = [...prev];
        copia[index] = { ...copia[index], cantidad: copia[index].cantidad + 1 };
        return copia;
      }

      // Nuevo ítem en borrador
      const nuevo: ItemPedidoBorrador = {
        id: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        producto_id: producto.id,
        nombre: producto.nombre,
        precio_unitario: producto.precio,
        cantidad: 1,
        nota_cocina: null,
        requiere_preparacion: producto.requiere_preparacion,
      };
      return [...prev, nuevo];
    });
  };

  // 2. Modificadores de Stepper
  const handleIncrementarCantidad = (itemId: string) => {
    setItemsBorrador((prev) =>
      prev.map((it) =>
        it.id === itemId && it.cantidad < 99 ? { ...it, cantidad: it.cantidad + 1 } : it
      )
    );
  };

  const handleDecrementarCantidad = (itemId: string) => {
    setItemsBorrador((prev) =>
      prev
        .map((it) => (it.id === itemId ? { ...it, cantidad: it.cantidad - 1 } : it))
        .filter((it) => it.cantidad > 0)
    );
  };

  const handleEliminarItem = (itemId: string) => {
    setItemsBorrador((prev) => prev.filter((it) => it.id !== itemId));
  };

  // 3. Gestión de Notas a Cocina
  const handleAbrirModalNota = (item: ItemPedidoBorrador) => {
    setItemParaNota(item);
    setModalNotaAbierto(true);
  };

  const handleGuardarNota = (itemId: string, nota: string | null) => {
    setItemsBorrador((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, nota_cocina: nota } : it))
    );
  };

  // 4. Confirmación y Envío a Cocina KDS
  const enviarBorrador = async (items: ItemPedidoBorrador[], mensajeExito: string) => {
    if (items.length === 0) return;

    setEnviando(true);
    try {
      const res = await mozoService.enviarPedidoCocina({
        mesa_id: mesaId,
        comensales: historial?.comensales || 4,
        numero_ronda: rondaActual,
        items: items.map((it) => ({
          producto_id: it.producto_id,
          cantidad: it.cantidad,
          nota_cocina: it.nota_cocina,
        })),
      });

      if (!res.exito) {
        const error = res.errores?.[0] as ErrorEnvioPedido | undefined;

        if (error?.codigo === 'ERR_CAJA_NO_ABIERTA') {
          navigate(ROUTES.MOZO_MESAS);
          return;
        }

        // Error 409 de stock: el modal se arma con el producto real que reportó el servidor
        if (
          error?.producto_id &&
          CODIGOS_CONFLICTO_STOCK.includes(error.codigo as CodigoConflictoStock)
        ) {
          setConflictoStock({
            codigo: error.codigo as CodigoConflictoStock,
            producto_id: error.producto_id,
            producto_nombre: error.producto_nombre || 'Producto',
            insumo_critico: error.insumo_limitante,
            mensaje: error.mensaje,
            cantidad_solicitada: error.cantidad_solicitada,
            raciones_disponibles: error.raciones_disponibles,
          });
          setModalConflictoAbierto(true);
          return;
        }

        mostrarToastError(error?.mensaje || 'No se pudo enviar la comanda. Intenta nuevamente.');
        return;
      }

      // Éxito: retroalimentación multisensorial y redirección al plano
      toast.mostrar(mensajeExito, 'ok');
      setTimeout(() => {
        navigate(ROUTES.MOZO_MESAS);
      }, 1200);
    } finally {
      setEnviando(false);
    }
  };

  const handleConfirmarEnvio = async () => {
    if (esCuentaPedida) return;
    await enviarBorrador(itemsBorrador, 'Comanda enviada a cocina y salón');
  };

  // 5. Resolución de Conflicto 409
  const handleQuitarYEnviarRestantes = async (productoIdAgotado: string) => {
    setModalConflictoAbierto(false);

    // Quitamos el producto en conflicto del borrador
    const itemsLimpios = itemsBorrador.filter((it) => it.producto_id !== productoIdAgotado);
    setItemsBorrador(itemsLimpios);

    await enviarBorrador(itemsLimpios, 'Platos restantes enviados a cocina');
  };

  const handleAjustarYEnviar = async (productoId: string, cantidadMaxima: number) => {
    setModalConflictoAbierto(false);

    // Limitamos el producto al stock real; si no queda ninguna unidad, sale del borrador
    const itemsAjustados = itemsBorrador
      .map((it) =>
        it.producto_id === productoId
          ? { ...it, cantidad: Math.min(it.cantidad, cantidadMaxima) }
          : it
      )
      .filter((it) => it.cantidad > 0);
    setItemsBorrador(itemsAjustados);

    await enviarBorrador(itemsAjustados, 'Comanda ajustada al stock disponible y enviada.');
  };

  // 6. Descartar borrador
  const handleDescartarBorrador = () => setConfirmarDescarte(true);

  const handleConfirmarDescarte = () => {
    setItemsBorrador([]);
    setConfirmarDescarte(false);
  };

  // Cálculos para la barra móvil inferior
  const totalBorrador = itemsBorrador.reduce(
    (acc, it) => acc + it.precio_unitario * it.cantidad,
    0
  );
  const totalItemsCount = itemsBorrador.reduce((acc, it) => acc + it.cantidad, 0);

  if (cargando) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-aurea-ivory" aria-busy="true">
        <div className="shrink-0 bg-white border-b border-aurea-champagne/70 px-4 md:px-6 py-3 flex items-center gap-3">
          <Button
            variant="outline"
            leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.MOZO_MESAS)}
          >
            Salón
          </Button>
          <Skeleton className="h-8 w-32" />
        </div>
        <div className="flex-1 min-h-0 flex">
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="bg-white border-b border-aurea-champagne/70 p-4 flex flex-col gap-3">
              <Skeleton className="h-11" />
              <div className="flex gap-2">
                <Skeleton className="h-11 w-24" />
                <Skeleton className="h-11 w-36" />
                <Skeleton className="h-11 w-28" />
              </div>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-36" />
              ))}
            </div>
          </div>
          <div className="hidden lg:flex w-[460px] xl:w-[480px] shrink-0 flex-col gap-3 bg-white border-l border-aurea-champagne/70 p-4">
            <Skeleton className="h-14" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </div>
      </div>
    );
  }

  const propsTicket = {
    mesaNumero: historial?.mesa_numero || '04',
    rondaActual,
    itemsBorrador,
    rondaPreviaItems: historial?.ronda_previa_items,
    totalPrevio: historial?.total_previo,
    onIncrementarCantidad: handleIncrementarCantidad,
    onDecrementarCantidad: handleDecrementarCantidad,
    onEliminarItem: handleEliminarItem,
    onAbrirModalNota: handleAbrirModalNota,
    onConfirmarEnvio: handleConfirmarEnvio,
    onDescartarBorrador: handleDescartarBorrador,
    enviando,
    bloqueada: esCuentaPedida,
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-aurea-ivory">
      {/* 1. Header Superior de Comanda */}
      <ComandaHeader
        mesaId={mesaId}
        mesaNumero={historial?.mesa_numero || '04'}
        ambiente={historial?.ambiente || 'Salón Principal'}
        comensales={historial?.comensales || 4}
        minutosEnMesa={historial?.minutos_en_mesa}
        rondaActual={rondaActual}
      />

      {/* Mesa con cuenta pedida: la comanda queda cerrada */}
      {esCuentaPedida && (
        <div
          role="status"
          className="relative overflow-hidden shrink-0 mx-4 md:mx-6 mt-3 rounded-xl border border-estado-alerta-300 bg-estado-alerta-50 p-3 pl-5 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <span className="absolute inset-y-0 left-0 w-1 bg-estado-alerta-500" aria-hidden="true" />
          <div className="mr-auto">
            <p className="text-sm font-semibold text-aurea-navy">Cuenta pedida: la comanda está cerrada</p>
            <p className="text-sm text-aurea-navy/70">
              Caja está cobrando esta mesa, por eso no se pueden agregar platos ni bebidas.
            </p>
          </div>
          <Button
            variant="outline"
            className="self-end sm:self-auto"
            leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.MOZO_MESAS)}
          >
            Volver al salón
          </Button>
        </div>
      )}

      {/* 2. Cuerpo principal: carta + comanda */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <CatalogoCartaGrid
          categorias={catalogo?.categorias || []}
          productos={catalogo?.productos || []}
          onAgregarItem={handleAgregarProducto}
          errorCarga={errorCarga && !catalogo}
          onReintentar={cargarDatos}
          bloqueada={esCuentaPedida}
        />

        {/* Comanda en tablet y escritorio (>= 1024px) */}
        <div className="hidden lg:flex">
          <TicketComandaPanel {...propsTicket} />
        </div>
      </div>

      {/* Barra inferior en móviles (< 1024px) */}
      <div className="lg:hidden shrink-0 bg-white border-t border-aurea-champagne/70 p-3 flex items-center gap-3">
        <div className="mr-auto">
          <p className="text-xs text-aurea-navy/60">
            {totalItemsCount} {totalItemsCount === 1 ? 'plato' : 'platos'} en la comanda
          </p>
          <p className="font-serif font-bold text-xl text-aurea-navy tabular-nums leading-none">S/ {totalBorrador.toFixed(2)}</p>
        </div>
        <Button
          size="lg"
          leftIcon={<ChevronUp className="w-4 h-4" aria-hidden="true" />}
          onClick={() => setTicketMovilAbierto(true)}
        >
          Ver comanda
        </Button>
      </div>

      {/* Comanda en móvil */}
      <div className="lg:hidden">
        <Drawer
          abierto={ticketMovilAbierto}
          onCerrar={() => setTicketMovilAbierto(false)}
          titulo={`Comanda de la mesa ${historial?.mesa_numero || '04'}`}
          descripcion={rondaActual === 1 ? 'Ronda 1 · pedido inicial' : `Ronda ${rondaActual} · consumos adicionales`}
          pie={
            <PieTicketComanda
              rondaActual={rondaActual}
              itemsBorrador={itemsBorrador}
              totalPrevio={historial?.total_previo}
              onConfirmarEnvio={handleConfirmarEnvio}
              enviando={enviando}
              bloqueada={esCuentaPedida}
            />
          }
        >
          <TicketComandaPanel {...propsTicket} incrustado />
        </Drawer>
      </div>

      {/* 3. Modal de Nota para Cocina (Vista 2) */}
      <ModalNotaCocina
        item={itemParaNota}
        abierto={modalNotaAbierto}
        onCerrar={() => setModalNotaAbierto(false)}
        onGuardarNota={handleGuardarNota}
      />

      {/* 4. Modal Asistido de Conflicto de Stock 409 (Vista 4) */}
      <ModalConflictoStock
        abierto={modalConflictoAbierto}
        conflicto={conflictoStock}
        onCerrar={() => setModalConflictoAbierto(false)}
        onQuitarYEnviarRestantes={handleQuitarYEnviarRestantes}
        onAjustarYEnviar={handleAjustarYEnviar}
        onVolverACatalogo={() => setModalConflictoAbierto(false)}
      />

      <ModalConfirmacion
        abierto={confirmarDescarte}
        onCerrar={() => setConfirmarDescarte(false)}
        onConfirmar={handleConfirmarDescarte}
        titulo="¿Vaciar la comanda?"
        mensaje="Se quitarán todos los platos que aún no enviaste. Esta acción no se puede deshacer."
        textoConfirmar="Vaciar comanda"
      />
    </div>
  );
};
