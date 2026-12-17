import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChefHat,
  Clock,
  Layers,
  Lock,
  ReceiptText,
  RotateCcw,
  Split,
  User,
  Users,
} from 'lucide-react';
import { Button, EstadoError, Modal, Skeleton } from '@/components/ui';
import { mozoService } from '@/services/serviceAdapter';
import { mensajeDeErrorApi } from '@/shared/utils';
import type { PrecuentaMozoResponseDTO } from '../../../../../types/mozo';
import { EmblemaModal } from '../../reservas/piezasModalReserva';
import { VistaCuentaUnica } from './VistaCuentaUnica';
import { VistaCuentaDividida } from './VistaCuentaDividida';

interface ModalPrecuentaPedidaProps {
  isOpen: boolean;
  onClose: () => void;
  mesaId: string;
  /** Solo se pasa cuando la cuenta todavía se puede reabrir (nada cobrado). */
  onReabrirCuenta?: (mesaId: string) => void;
}

const minutosDesde = (fechaIso?: string | null): number | null => {
  if (!fechaIso) return null;
  const marca = new Date(fechaIso).getTime();
  if (Number.isNaN(marca)) return null;
  return Math.max(0, Math.round((Date.now() - marca) / 60000));
};

const DatoMesa: React.FC<{ icono: React.ElementType; children: React.ReactNode }> = ({ icono: Icono, children }) => (
  <span className="inline-flex items-center gap-1.5 rounded-lg border border-aurea-champagne bg-white px-2.5 py-1 text-xs font-semibold text-aurea-navy">
    <Icono className="w-3.5 h-3.5 text-cobre-700" aria-hidden="true" />
    {children}
  </span>
);

const CargandoPrecuenta: React.FC = () => (
  <div role="status" aria-label="Cargando la precuenta" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_19rem] gap-4 items-start">
    <div className="rounded-2xl border border-aurea-champagne/80 bg-white p-4 space-y-3">
      <Skeleton className="h-4 w-40" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-7 w-9" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </div>
    <div className="space-y-3">
      <div className="rounded-2xl border border-aurea-champagne/80 bg-white p-4 space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="rounded-2xl border border-aurea-champagne/80 bg-white p-4 space-y-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-40 ml-auto" />
      </div>
    </div>
  </div>
);

/**
 * Vista de solo lectura de una mesa en CUENTA PEDIDA: muestra lo ya registrado,
 * sea una cuenta única o una cuenta dividida en subcuentas.
 */
export const ModalPrecuentaPedida: React.FC<ModalPrecuentaPedidaProps> = ({
  isOpen,
  onClose,
  mesaId,
  onReabrirCuenta,
}) => {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PrecuentaMozoResponseDTO | null>(null);
  // Cada reintento vuelve a pedir la precuenta aunque la mesa no haya cambiado
  const [intento, setIntento] = useState(0);
  const reintentar = useCallback(() => setIntento((n) => n + 1), []);

  useEffect(() => {
    if (!isOpen) return;

    let montado = true;
    setCargando(true);
    setError(null);

    mozoService
      .obtenerPrecuentaMesa(mesaId)
      .then((res) => {
        if (!montado) return;
        if (res.exito && res.datos) {
          setData(res.datos);
        } else {
          setError(res.errores?.[0]?.mensaje || 'Revisa tu conexión e inténtalo de nuevo.');
        }
      })
      .catch((err: unknown) => {
        if (montado) setError(mensajeDeErrorApi(err, 'Revisa tu conexión e inténtalo de nuevo.'));
      })
      .finally(() => {
        if (montado) setCargando(false);
      });

    return () => {
      montado = false;
    };
  }, [isOpen, mesaId, intento]);

  const subcuentas = data?.subcuentas ?? [];
  const esDividida = subcuentas.length > 0;
  const minutosCuenta = minutosDesde(data?.cuenta_registrada?.registrada_at);
  const hayPlatosPorServir =
    Boolean(data?.cobro_final_bloqueado) || Boolean(data?.tiene_cocina_pendiente);
  const listo = !cargando && !error && data !== null;
  const puedeReabrir = listo && Boolean(onReabrirCuenta);

  const etiqueta = listo
    ? `Mesa ${data.mesa_numero} · Cuenta pedida${minutosCuenta !== null ? ` hace ${minutosCuenta} min` : ''}`
    : 'Cuenta pedida';
  const titulo = !listo ? 'Precuenta de la mesa' : esDividida ? 'Cuenta dividida' : 'Precuenta registrada';

  const pie = (
    <>
      {puedeReabrir ? (
        <Button
          variant="outline"
          className="sm:mr-auto"
          leftIcon={<RotateCcw className="w-4 h-4" aria-hidden="true" />}
          onClick={() => onReabrirCuenta?.(mesaId)}
        >
          Reabrir cuenta para modificar
        </Button>
      ) : listo ? (
        <p className="sm:mr-auto flex items-center justify-center sm:justify-start gap-1.5 text-sm text-tinta-600">
          <Lock className="w-4 h-4 text-cobre-700" aria-hidden="true" />
          Vista de solo lectura
        </p>
      ) : (
        <span className="hidden sm:block sm:mr-auto" />
      )}
      <Button
        variant={error ? 'outline' : 'primary'}
        leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
        onClick={onClose}
      >
        Volver al salón
      </Button>
    </>
  );

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cabeceraMarina
      contraste
      etiqueta={etiqueta}
      titulo={titulo}
      emblema={<EmblemaModal icono={esDividida && listo ? Split : ReceiptText} />}
      tamano="2xl"
      clasePanel="md:max-w-[60rem]"
      barra={
        listo ? (
          <div className="bg-champan-100 px-4 sm:px-6 py-2 flex flex-wrap gap-2">
            <DatoMesa icono={User}>{data.mozo_nombre}</DatoMesa>
            <DatoMesa icono={Users}>{data.comensales} {data.comensales === 1 ? 'persona' : 'personas'}</DatoMesa>
            <DatoMesa icono={Clock}>{data.minutos_en_mesa} min en mesa</DatoMesa>
            {esDividida && <DatoMesa icono={Layers}>{subcuentas.length} comprobantes</DatoMesa>}
          </div>
        ) : undefined
      }
      pie={pie}
    >
      {cargando ? (
        <CargandoPrecuenta />
      ) : error || !data ? (
        <EstadoError
          titulo="No pudimos cargar la precuenta"
          mensaje={`${error || 'Revisa tu conexión e inténtalo de nuevo.'} La cuenta de la mesa no se ha modificado.`}
          onReintentar={reintentar}
        />
      ) : (
        <div className="space-y-3">
          {hayPlatosPorServir && (
            <div className="flex items-start gap-2.5 rounded-xl border border-estado-alerta-200 bg-estado-alerta-50 px-3 py-2.5 text-sm text-estado-alerta-900">
              <ChefHat className="w-5 h-5 mt-px shrink-0" aria-hidden="true" />
              <p>
                <strong className="font-semibold">Hay platos sin servir.</strong>{' '}
                {data.alerta_cocina || 'Caja no podrá cerrar la cuenta hasta que todo esté servido o anulado.'}
              </p>
            </div>
          )}
          {esDividida ? <VistaCuentaDividida data={data} /> : <VistaCuentaUnica data={data} />}
        </div>
      )}
    </Modal>
  );
};
