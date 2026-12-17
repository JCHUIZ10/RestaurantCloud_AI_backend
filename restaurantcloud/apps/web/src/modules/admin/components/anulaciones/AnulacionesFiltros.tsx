import React from 'react';
import { ChevronDown, User } from 'lucide-react';
import { CampoBusqueda, Pestanas } from '@/components/ui';
import { FiltroRapidoAnulaciones } from '@/types/admin';

interface AnulacionesFiltrosProps {
  filtroRapido: FiltroRapidoAnulaciones;
  onChangeFiltroRapido: (f: FiltroRapidoAnulaciones) => void;
  mozoId: string;
  onChangeMozoId: (id: string) => void;
  mozos: { id: string; nombre: string }[];
  busqueda: string;
  onChangeBusqueda: (text: string) => void;
  conteoFiltros: {
    todas: number;
    pendientes: number;
    con_merma: number;
    sin_merma: number;
    comandas_totales: number;
  };
}

export const AnulacionesFiltros: React.FC<AnulacionesFiltrosProps> = ({
  filtroRapido,
  onChangeFiltroRapido,
  mozoId,
  onChangeMozoId,
  mozos,
  busqueda,
  onChangeBusqueda,
  conteoFiltros,
}) => (
  <div className="flex flex-col gap-3">
    <Pestanas<FiltroRapidoAnulaciones>
      etiqueta="Filtrar anulaciones"
      valor={filtroRapido}
      onCambiar={onChangeFiltroRapido}
      className="self-start"
      opciones={[
        { valor: 'todas', etiqueta: 'Todas', conteo: conteoFiltros.todas },
        { valor: 'pendientes', etiqueta: 'Por revisar', conteo: conteoFiltros.pendientes, punto: 'bg-estado-alerta-500' },
        { valor: 'con_merma', etiqueta: 'Con pérdida', conteo: conteoFiltros.con_merma, punto: 'bg-estado-error-500' },
        { valor: 'sin_merma', etiqueta: 'Sin pérdida', conteo: conteoFiltros.sin_merma, punto: 'bg-estado-ok-500' },
        { valor: 'comandas_totales', etiqueta: 'Comandas completas', conteo: conteoFiltros.comandas_totales },
      ]}
    />

    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div className="relative">
        <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-aurea-copper" aria-hidden="true" />
        <ChevronDown className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-aurea-navy/50" aria-hidden="true" />
        <select
          value={mozoId}
          onChange={(e) => onChangeMozoId(e.target.value)}
          aria-label="Filtrar por mozo"
          className="w-full min-h-tactil appearance-none pl-10 pr-10 rounded-xl border border-aurea-champagne/70 bg-white shadow-sm text-base md:text-sm text-aurea-navy focus:outline-none focus:border-aurea-copper transition-colors"
        >
          <option value="todos">Todos los mozos</option>
          {mozos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="md:col-span-2">
        <CampoBusqueda
          valor={busqueda}
          onCambiar={onChangeBusqueda}
          placeholder="Buscar plato, mesa, mozo o motivo"
          etiqueta="Buscar anulaciones"
        />
      </div>
    </div>
  </div>
);
