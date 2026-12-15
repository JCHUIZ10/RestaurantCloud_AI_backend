import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Flame,
  NotebookPen,
  PackageCheck,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { ItemDespachoListoDTO, ComandaEnPreparacionDTO, AlertaOperativaDTO } from '@/types/mozo';
import { Button } from '@/components/ui';
import { cn } from '@/shared/utils';

interface SidebarDespachoVivoProps {
  itemsDespacho: ItemDespachoListoDTO[];
  comandasPreparacion: ComandaEnPreparacionDTO[];
  alertas: AlertaOperativaDTO[];
  onMarcarServido: (itemId: string) => void;
  misMesasActivas: number;
  totalVentaTurno: number;
  /** Dentro de un panel que ya trae título y desplazamiento propios (móvil): sin cabecera ni fondo. */
  incrustado?: boolean;
}

const hace = (segundos: number) => (segundos < 60 ? `${segundos} s` : `${Math.floor(segundos / 60)} min`);

type Seccion = 'directo' | 'cocina' | 'preparacion' | 'alertas';

interface GrupoProps {
  icono: LucideIcon;
  titulo: string;
  cantidad: number;
  abierto: boolean;
  onAlternar: () => void;
  colorTitulo: string;
  colorCuenta: string;
  borde?: string;
  children: React.ReactNode;
}

const Grupo: React.FC<GrupoProps> = ({
  icono: Icono,
  titulo,
  cantidad,
  abierto,
  onAlternar,
  colorTitulo,
  colorCuenta,
  borde = 'border-tinta-700 bg-tinta-950/50',
  children,
}) => (
  <section className={cn('rounded-xl border', borde)}>
    <button
      type="button"
      aria-expanded={abierto}
      onClick={onAlternar}
      className="w-full min-h-tactil px-3 flex items-center gap-2.5 text-left rounded-xl"
    >
      <Icono className={cn('w-5 h-5 shrink-0', colorTitulo)} aria-hidden="true" />
      <h3 className={cn('text-sm font-semibold mr-auto', colorTitulo)}>{titulo}</h3>
      <span
        className={cn(
          'rounded-full px-2 text-xs font-semibold tabular-nums',
          cantidad > 0 ? colorCuenta : 'bg-tinta-800 text-tinta-300'
        )}
      >
        {cantidad}
      </span>
      {abierto ? (
        <ChevronUp className="w-4 h-4 text-tinta-300" aria-hidden="true" />
      ) : (
        <ChevronDown className="w-4 h-4 text-tinta-300" aria-hidden="true" />
      )}
    </button>
    {abierto && <div className="p-3 pt-0 flex flex-col gap-2.5">{children}</div>}
  </section>
);

const Vacio: React.FC<{ texto: string }> = ({ texto }) => (
  <p className="text-sm text-tinta-300 text-center py-2">{texto}</p>
);

export const SidebarDespachoVivo: React.FC<SidebarDespachoVivoProps> = ({
  itemsDespacho,
  comandasPreparacion,
  alertas,
  onMarcarServido,
  misMesasActivas,
  totalVentaTurno,
  incrustado = false,
}) => {
  const [abiertas, setAbiertas] = useState<Record<Seccion, boolean>>({
    directo: true,
    cocina: true,
    preparacion: false, // colapsada por defecto para ahorrar espacio
    alertas: true,
  });
  const alternar = (clave: Seccion) => setAbiertas((prev) => ({ ...prev, [clave]: !prev[clave] }));

  const productosDirectos = itemsDespacho.filter((i) => !i.requiere_preparacion);
  const platosCocina = itemsDespacho.filter((i) => i.requiere_preparacion);
  const totalListos = itemsDespacho.length;

  const tarjetaItem = (item: ItemDespachoListoDTO, pase: boolean) => (
    <div
      key={item.item_id}
      className={cn(
        'relative overflow-hidden rounded-xl bg-tinta-800/90 border p-3 flex flex-col gap-2',
        pase ? 'border-estado-alerta-500/50' : 'border-tinta-700'
      )}
    >
      {pase && <span className="absolute inset-x-0 top-0 h-1 bg-estado-alerta-500" aria-hidden="true" />}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span
          className={cn(
            'font-serif font-bold text-lg px-2 py-0.5 rounded-lg border bg-tinta-950',
            pase ? 'text-estado-alerta-300 border-estado-alerta-500/40' : 'text-white border-tinta-700'
          )}
        >
          Mesa {item.mesa_numero}
        </span>
        <span
          className={cn(
            'text-xs flex items-center gap-1 tabular-nums',
            pase ? 'text-estado-alerta-300 font-semibold' : 'text-estado-ok-300'
          )}
        >
          <Timer className="w-3.5 h-3.5" aria-hidden="true" />
          Hace {hace(item.segundos_listo)}
        </span>
      </div>
      <p className="text-sm font-semibold text-white">
        <span className={cn('tabular-nums', pase ? 'text-estado-alerta-400' : 'text-aurea-copper')}>
          {item.cantidad}×
        </span>{' '}
        {item.producto_nombre}
      </p>
      {item.nota_especial && (
        <p className="text-xs text-tinta-200 flex items-start gap-1.5">
          <NotebookPen className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
          {item.nota_especial}
        </p>
      )}
      <Button
        onClick={() => onMarcarServido(item.item_id)}
        leftIcon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
        className={cn(
          pase
            ? 'bg-estado-alerta-400 text-estado-alerta-950 hover:bg-estado-alerta-300'
            : 'bg-estado-ok-600 text-white hover:bg-estado-ok-500'
        )}
      >
        {pase ? 'Retirar y servir' : 'Marcar como servido'}
      </Button>
    </div>
  );

  const grupos = (
    <>
      <Grupo
        icono={PackageCheck}
        titulo="Entrega directa"
        cantidad={productosDirectos.length}
        abierto={abiertas.directo}
        onAlternar={() => alternar('directo')}
        colorTitulo="text-estado-ok-300"
        colorCuenta="bg-estado-ok-600 text-white"
      >
        {productosDirectos.length === 0 ? (
          <Vacio texto="Nada pendiente de entrega." />
        ) : (
          productosDirectos.map((i) => tarjetaItem(i, false))
        )}
      </Grupo>

      <Grupo
        icono={ChefHat}
        titulo="Listos en el pase de cocina"
        cantidad={platosCocina.length}
        abierto={abiertas.cocina}
        onAlternar={() => alternar('cocina')}
        colorTitulo="text-estado-alerta-300"
        colorCuenta="bg-estado-alerta-400 text-estado-alerta-950"
      >
        {platosCocina.length === 0 ? (
          <Vacio texto="Cocina no tiene platos esperando." />
        ) : (
          platosCocina.map((i) => tarjetaItem(i, true))
        )}
      </Grupo>

      <Grupo
        icono={Flame}
        titulo="En preparación"
        cantidad={comandasPreparacion.length}
        abierto={abiertas.preparacion}
        onAlternar={() => alternar('preparacion')}
        colorTitulo="text-tinta-100"
        colorCuenta="bg-tinta-700 text-white"
      >
        {comandasPreparacion.length === 0 ? (
          <Vacio texto="No hay órdenes en preparación." />
        ) : (
          comandasPreparacion.map((c) => (
            <div
              key={c.pedido_id}
              className="px-3 py-2 rounded-lg bg-tinta-800/60 border border-tinta-700 flex items-center justify-between gap-2 text-sm"
            >
              <span className="font-serif font-bold text-white">Mesa {c.mesa_numero}</span>
              <span className="text-xs text-tinta-200 flex items-center gap-2 tabular-nums">
                <span className="flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                  {c.minutos_transcurridos} min
                </span>
                <span>{c.items_en_fuego} platos</span>
              </span>
            </div>
          ))
        )}
      </Grupo>

      {alertas.length > 0 && (
        <Grupo
          icono={AlertTriangle}
          titulo="Avisos"
          cantidad={alertas.length}
          abierto={abiertas.alertas}
          onAlternar={() => alternar('alertas')}
          colorTitulo="text-estado-error-200"
          colorCuenta="bg-estado-error-600 text-white"
          borde="border-estado-error-800 bg-estado-error-950/40"
        >
          {alertas.map((a) => (
            <div key={a.id} className="p-2.5 rounded-lg bg-estado-error-950/50 border border-estado-error-800/60">
              <h4 className="text-sm font-semibold text-estado-error-200">{a.titulo}</h4>
              <p className="text-xs text-tinta-200 mt-0.5">{a.descripcion}</p>
            </div>
          ))}
        </Grupo>
      )}
    </>
  );

  const resumen = (
    <div className={cn('px-4 py-3 grid grid-cols-2 gap-3', incrustado ? 'rounded-xl bg-tinta-950 border border-tinta-800' : 'bg-tinta-950 border-t border-tinta-800')}>
      <div>
        <p className="text-xs uppercase tracking-wide text-tinta-300">Mis mesas activas</p>
        <p className="font-serif font-bold text-2xl text-white tabular-nums">{misMesasActivas}</p>
      </div>
      <div>
        <p className="text-xs uppercase tracking-wide text-tinta-300">Venta del turno</p>
        <p className="font-serif font-bold text-2xl text-aurea-champagne tabular-nums">
          S/ {totalVentaTurno.toFixed(2)}
        </p>
      </div>
    </div>
  );

  if (incrustado) {
    return (
      <div className="flex flex-col gap-3 text-white">
        {grupos}
        {resumen}
      </div>
    );
  }

  return (
    <aside
      aria-label="Despacho en sala"
      className="w-full lg:w-80 xl:w-96 bg-tinta-900 text-white border-l border-tinta-800 flex flex-col shrink-0 min-h-0 overflow-hidden"
    >
      <div className="px-4 py-3 flex items-center gap-3 bg-tinta-950 border-b border-tinta-800">
        <span className="w-10 h-10 rounded-xl bg-aurea-copper/20 border border-aurea-copper/40 text-aurea-copper grid place-items-center" aria-hidden="true">
          <Bell className="w-5 h-5" />
        </span>
        <div className="mr-auto">
          <h2 className="font-serif font-bold text-xl leading-none text-white">Despacho</h2>
          <p className="text-xs text-tinta-200 mt-1">Entregas pendientes en sala</p>
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-bold tabular-nums',
            totalListos > 0 ? 'bg-estado-alerta-400 text-estado-alerta-950' : 'bg-tinta-800 text-tinta-300'
          )}
        >
          {totalListos} {totalListos === 1 ? 'listo' : 'listos'}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto scroll-fino p-3 flex flex-col gap-3">{grupos}</div>
      {resumen}
    </aside>
  );
};
