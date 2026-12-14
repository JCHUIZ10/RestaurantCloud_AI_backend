import React, { useState } from 'react';
import { CheckCircle2, CircleCheck, ConciergeBell, Lock, MapPin, Receipt, SearchX } from 'lucide-react';
import { CajaTurnoDTO, MesaCajaMonitorDTO, CajaMetricasPosDTO } from '@/types/caja';
import { BotonSalir, Button, CampoBusqueda, EstadoBadge, EstadoVacio } from '@/components/ui';
import { cn } from '@/shared/utils';
import { IndicadoresCaja } from './IndicadoresCaja';
import { TarjetaCuentaPedida, TarjetaEnConsumo } from './TarjetasMesaCaja';
import { FILTROS_MESA, FiltroMesaCaja, nombreMesa } from './estadosMesaCaja';

interface MonitorCajaPosViewProps {
  turnoActivo: CajaTurnoDTO;
  mesas: MesaCajaMonitorDTO[];
  metricas: CajaMetricasPosDTO;
  onAbrirPrecuenta: (mesa: MesaCajaMonitorDTO) => void;
  onAbrirDividir: (mesa: MesaCajaMonitorDTO) => void;
  onEmitirComprobante: (mesa: MesaCajaMonitorDTO) => void;
  onProcederCierre: () => void;
  onAbrirHistorialComprobantes?: () => void;
}

const TituloGrupo: React.FC<{ filtro: FiltroMesaCaja; titulo: string; detalle: string }> = ({
  filtro,
  titulo,
  detalle,
}) => {
  const { icono: Icono, capsula } = FILTROS_MESA[filtro];
  return (
    <div className="flex items-center gap-2">
      <span className={cn('w-8 h-8 shrink-0 rounded-lg grid place-items-center', capsula)} aria-hidden="true">
        <Icono className="w-4 h-4" />
      </span>
      <h2 className="font-serif font-bold text-xl">{titulo}</h2>
      <span className="hidden sm:inline text-xs text-aurea-navy/70">{detalle}</span>
    </div>
  );
};

const contarMesas = (n: number) => `${n} ${n === 1 ? 'mesa' : 'mesas'}`;

export const MonitorCajaPosView: React.FC<MonitorCajaPosViewProps> = ({
  turnoActivo,
  mesas,
  metricas,
  onAbrirPrecuenta,
  onAbrirDividir,
  onEmitirComprobante,
  onProcederCierre,
  onAbrirHistorialComprobantes,
}) => {
  const [filtroEstado, setFiltroEstado] = useState<FiltroMesaCaja>('todas');
  const [filtroAmbiente, setFiltroAmbiente] = useState<string>('todos');
  const [busqueda, setBusqueda] = useState<string>('');

  const ambientes = Array.from(new Set(mesas.map((m) => m.piso_nombre)));

  const mesasFiltradas = mesas.filter((m) => {
    if (filtroEstado !== 'todas' && m.estado !== filtroEstado) return false;
    if (filtroAmbiente !== 'todos' && m.piso_nombre !== filtroAmbiente) return false;
    const q = busqueda.toLowerCase().trim();
    if (!q) return true;
    return m.numero.toLowerCase().includes(q) || (m.mozo_nombre?.toLowerCase().includes(q) ?? false);
  });

  const conteo: Record<FiltroMesaCaja, number> = {
    todas: mesas.length,
    cuenta_pedida: mesas.filter((m) => m.estado === 'cuenta_pedida').length,
    ocupada: mesas.filter((m) => m.estado === 'ocupada').length,
    libre: mesas.filter((m) => m.estado === 'libre').length,
  };

  const pedidas = mesasFiltradas
    .filter((m) => m.estado === 'cuenta_pedida')
    .sort((a, b) => (b.minutos_espera_cuenta ?? 0) - (a.minutos_espera_cuenta ?? 0));
  const enConsumo = mesasFiltradas.filter((m) => m.estado === 'ocupada');
  const libres = mesasFiltradas.filter((m) => m.estado === 'libre');

  return (
    <div className="space-y-4">
      {/* Cabecera del turno */}
      <header className="rounded-2xl bg-white border border-aurea-champagne/70 px-4 py-3 flex flex-wrap items-center gap-3 text-aurea-navy">
        <span className="w-11 h-11 rounded-xl bg-aurea-navy text-aurea-champagne grid place-items-center" aria-hidden="true">
          <ConciergeBell className="w-6 h-6" />
        </span>
        <div className="mr-auto">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-serif font-bold text-2xl leading-none">Caja</h1>
            <EstadoBadge tono="ok" icono={CheckCircle2}>
              Turno #{String(turnoActivo.correlativo).padStart(3, '0')} abierto
            </EstadoBadge>
          </div>
          <p className="text-xs text-aurea-navy/70 mt-1">{turnoActivo.cajero_nombre}</p>
        </div>

        <div className="flex gap-2 w-full justify-end sm:w-auto">
          {onAbrirHistorialComprobantes && (
            <Button
              variant="outline"
              onClick={onAbrirHistorialComprobantes}
              aria-label="Comprobantes (F4)"
              leftIcon={<Receipt className="w-4 h-4" aria-hidden="true" />}
            >
              <span className="hidden sm:inline">Comprobantes</span>
              <kbd className="hidden lg:inline text-xs font-sans rounded bg-cobre-100 text-cobre-800 px-1.5">F4</kbd>
            </Button>
          )}
          <Button
            variant="outline"
            onClick={onProcederCierre}
            aria-label="Cerrar caja"
            leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
          >
            <span className="hidden sm:inline">Cerrar caja</span>
          </Button>
          <BotonSalir />
        </div>
      </header>

      <IndicadoresCaja metricas={metricas} mesas={mesas} montoApertura={turnoActivo.monto_apertura} />

      {/* Filtros */}
      <section aria-label="Filtros de mesas" className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="grid grid-cols-2 md:flex gap-2">
          {Object.values(FILTROS_MESA).map(({ clave, rotulo, icono: Icono, activo, capsula, capsulaActiva }) => {
            const seleccionado = filtroEstado === clave;
            return (
              <button
                key={clave}
                type="button"
                aria-pressed={seleccionado}
                onClick={() => setFiltroEstado(clave)}
                className={cn(
                  'min-w-0 min-h-12 flex items-center gap-1.5 md:gap-2 rounded-xl border pl-1.5 pr-2 md:pl-2 md:pr-3 text-sm font-semibold text-left leading-tight md:whitespace-nowrap transition-colors',
                  seleccionado ? cn(activo, 'shadow-md') : 'bg-white border-aurea-champagne text-aurea-navy hover:border-aurea-copper'
                )}
              >
                <span
                  className={cn('w-7 h-7 md:w-8 md:h-8 shrink-0 rounded-lg grid place-items-center', seleccionado ? capsulaActiva : capsula)}
                  aria-hidden="true"
                >
                  <Icono className="w-4 h-4" />
                </span>
                <span className="mr-auto">{rotulo}</span>
                <span
                  className={cn(
                    'min-w-5 md:min-w-6 rounded-full px-1 md:px-1.5 text-center text-xs leading-6 tabular-nums',
                    seleccionado ? 'bg-white/25' : 'bg-aurea-navy/5'
                  )}
                >
                  {conteo[clave]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <label className="relative sm:flex-1 xl:w-56">
            <span className="sr-only">Ambiente</span>
            <MapPin className="w-4 h-4 text-cobre-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <select
              value={filtroAmbiente}
              onChange={(e) => setFiltroAmbiente(e.target.value)}
              className="w-full min-h-tactil pl-9 pr-3 text-base md:text-sm font-semibold rounded-xl border border-aurea-champagne bg-white text-aurea-navy"
            >
              <option value="todos">Todos los ambientes</option>
              {ambientes.map((amb) => (
                <option key={amb} value={amb}>
                  {amb}
                </option>
              ))}
            </select>
          </label>
          <CampoBusqueda valor={busqueda} onCambiar={setBusqueda} placeholder="Mesa o mozo" etiqueta="Buscar por mesa o mozo" className="sm:flex-1 xl:w-56" />
        </div>
      </section>

      {mesasFiltradas.length === 0 && (
        <EstadoVacio
          icono={SearchX}
          titulo={mesas.length === 0 ? 'Aún no hay mesas' : 'Sin mesas con esos filtros'}
          descripcion={mesas.length === 0 ? 'Esta sede no tiene mesas activas.' : 'Cambia el estado, el ambiente o la búsqueda.'}
        />
      )}

      {pedidas.length > 0 && (
        <section className="space-y-3">
          <TituloGrupo filtro="cuenta_pedida" titulo="Por cobrar ahora" detalle="ordenadas por tiempo de espera" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
            {pedidas.map((mesa, indice) => (
              <TarjetaCuentaPedida key={mesa.id} mesa={mesa} destacada={indice === 0} onEmitirComprobante={onEmitirComprobante} />
            ))}
          </div>
        </section>
      )}

      {enConsumo.length > 0 && (
        <section className="space-y-3">
          <TituloGrupo filtro="ocupada" titulo="En consumo" detalle={contarMesas(enConsumo.length)} />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {enConsumo.map((mesa) => (
              <TarjetaEnConsumo key={mesa.id} mesa={mesa} onAbrirPrecuenta={onAbrirPrecuenta} onAbrirDividir={onAbrirDividir} />
            ))}
          </div>
        </section>
      )}

      {libres.length > 0 && (
        <section className="space-y-2">
          <TituloGrupo filtro="libre" titulo="Libres" detalle={contarMesas(libres.length)} />
          <ul className="flex flex-wrap gap-2">
            {libres.map((mesa) => (
              <li
                key={mesa.id}
                title={mesa.piso_nombre}
                className="inline-flex items-center gap-2 rounded-full border border-estado-ok-200 bg-estado-ok-50 px-4 py-2 text-sm font-semibold text-estado-ok-800"
              >
                <CircleCheck className="w-4 h-4" aria-hidden="true" />
                {nombreMesa(mesa.numero)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
