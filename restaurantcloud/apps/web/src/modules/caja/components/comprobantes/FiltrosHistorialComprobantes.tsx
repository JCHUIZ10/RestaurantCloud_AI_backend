import React, { useState } from 'react';
import { Ban, CircleCheck, FileMinus2, FileText, LayoutGrid, Search, Wallet, type LucideIcon } from 'lucide-react';
import { Button, CampoBusqueda } from '@/components/ui';
import { cn } from '@/shared/utils';
import type {
  EstadoHistorialComprobantes,
  FiltrosHistorialComprobantesDTO,
  MedioPagoCodigo,
} from '@/types/caja';

type TipoFiltro = Exclude<FiltrosHistorialComprobantesDTO['tipo'], 'nota_credito'>;

interface FiltrosHistorialComprobantesProps {
  estado: EstadoHistorialComprobantes;
  tipo: TipoFiltro;
  medio: 'todos' | MedioPagoCodigo;
  /** Medios de pago de la sede, con el nombre que ella les dio */
  medios: { codigo: MedioPagoCodigo; nombre: string }[];
  busqueda: string;
  conteos: { vigentes: number; anulados: number; notasCredito: number };
  onCambiarEstado: (estado: EstadoHistorialComprobantes) => void;
  onCambiarTipo: (tipo: TipoFiltro) => void;
  onCambiarMedio: (medio: 'todos' | MedioPagoCodigo) => void;
  onBuscar: (busqueda: string) => void;
}

const PESTANAS_ESTADO: {
  id: EstadoHistorialComprobantes;
  etiqueta: string;
  icono: LucideIcon;
  capsula: string;
  activo: string;
}[] = [
  {
    id: 'vigente',
    etiqueta: 'Vigentes',
    icono: CircleCheck,
    capsula: 'bg-estado-ok-100 text-estado-ok-700',
    activo: 'bg-estado-ok-700 border-estado-ok-700 text-white',
  },
  {
    id: 'anulado',
    etiqueta: 'Anulados',
    icono: Ban,
    capsula: 'bg-estado-error-100 text-estado-error-700',
    activo: 'bg-estado-error-700 border-estado-error-700 text-white',
  },
  {
    id: 'nota_credito',
    etiqueta: 'Notas de crédito',
    icono: FileMinus2,
    capsula: 'bg-estado-alerta-100 text-estado-alerta-700',
    activo: 'bg-estado-alerta-400 border-estado-alerta-500 text-estado-alerta-900',
  },
  {
    id: 'todos',
    etiqueta: 'Todos',
    icono: LayoutGrid,
    capsula: 'bg-cobre-100 text-cobre-700',
    activo: 'bg-aurea-navy border-aurea-navy text-aurea-ivory',
  },
];

const OPCIONES_TIPO: { id: TipoFiltro; etiqueta: string }[] = [
  { id: 'todos', etiqueta: 'Todos los tipos' },
  { id: 'boleta', etiqueta: 'Boletas' },
  { id: 'factura', etiqueta: 'Facturas' },
  { id: 'nota_venta', etiqueta: 'Notas de venta' },
];

interface SelectorProps {
  etiqueta: string;
  icono: LucideIcon;
  valor: string;
  opciones: { id: string; etiqueta: string }[];
  onCambiar: (valor: string) => void;
}

const Selector: React.FC<SelectorProps> = ({ etiqueta, icono: Icono, valor, opciones, onCambiar }) => (
  <div className="relative flex-1 lg:flex-none lg:w-52 min-w-0">
    <Icono
      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-cobre-600"
      aria-hidden="true"
    />
    <select
      aria-label={etiqueta}
      value={valor}
      onChange={(e) => onCambiar(e.target.value)}
      className="w-full min-h-12 pl-9 pr-2 rounded-xl bg-white border border-aurea-champagne text-base md:text-sm font-semibold focus:outline-none focus:border-aurea-copper"
    >
      {opciones.map((opcion) => (
        <option key={opcion.id} value={opcion.id}>
          {opcion.etiqueta}
        </option>
      ))}
    </select>
  </div>
);

interface BuscadorProps {
  inicial: string;
  onBuscar: (busqueda: string) => void;
}

/** La búsqueda no es dinámica: se ejecuta con el botón o con Enter. */
const Buscador: React.FC<BuscadorProps> = ({ inicial, onBuscar }) => {
  const [valor, setValor] = useState(inicial);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onBuscar(valor.trim());
      }}
      className="flex items-center gap-2 flex-1 min-w-0"
    >
      <CampoBusqueda
        valor={valor}
        onCambiar={(texto) => {
          setValor(texto);
          // Al vaciar el campo se quita la búsqueda que estaba aplicada
          if (texto === '' && inicial) onBuscar('');
        }}
        placeholder="Serie, cliente o documento"
        etiqueta="Buscar por serie, cliente o documento"
        className="[&>input]:min-h-12"
      />
      <Button
        type="submit"
        size="lg"
        className="!px-4"
        aria-label="Buscar"
        leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
      >
        <span className="hidden sm:inline">Buscar</span>
      </Button>
    </form>
  );
};

export const FiltrosHistorialComprobantes: React.FC<FiltrosHistorialComprobantesProps> = ({
  estado,
  tipo,
  medio,
  medios,
  busqueda,
  conteos,
  onCambiarEstado,
  onCambiarTipo,
  onCambiarMedio,
  onBuscar,
}) => {
  const conteoPorEstado: Partial<Record<EstadoHistorialComprobantes, number>> = {
    vigente: conteos.vigentes,
    anulado: conteos.anulados,
    nota_credito: conteos.notasCredito,
  };

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Estado del comprobante" className="grid grid-cols-2 md:flex gap-2">
        {PESTANAS_ESTADO.map(({ id, etiqueta, icono: Icono, capsula, activo }) => {
          const seleccionada = estado === id;
          const conteo = conteoPorEstado[id];

          return (
            <button
              key={id}
              type="button"
              aria-pressed={seleccionada}
              onClick={() => onCambiarEstado(id)}
              className={cn(
                'min-h-12 min-w-0 flex items-center gap-2 rounded-xl border pl-2 pr-3 text-sm font-semibold text-left leading-tight md:whitespace-nowrap',
                seleccionada ? cn(activo, 'shadow-md') : 'bg-white border-aurea-champagne'
              )}
            >
              <span
                className={cn(
                  'w-8 h-8 rounded-lg grid place-items-center shrink-0',
                  seleccionada ? 'bg-white/20' : capsula
                )}
              >
                <Icono className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="mr-auto">{etiqueta}</span>
              {conteo !== undefined && (
                <span
                  className={cn(
                    'min-w-6 rounded-full px-1.5 text-xs leading-6 text-center tabular-nums',
                    seleccionada ? 'bg-white/25' : 'bg-aurea-navy/5'
                  )}
                >
                  {conteo}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col lg:flex-row gap-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <Selector
            etiqueta="Tipo de comprobante"
            icono={FileText}
            valor={String(tipo)}
            opciones={OPCIONES_TIPO.map((o) => ({ id: String(o.id), etiqueta: o.etiqueta }))}
            onCambiar={(v) => onCambiarTipo(v as TipoFiltro)}
          />
          <Selector
            etiqueta="Medio de pago"
            icono={Wallet}
            valor={medio}
            opciones={[
              { id: 'todos', etiqueta: 'Todos los pagos' },
              ...medios.map((m) => ({ id: m.codigo, etiqueta: m.nombre })),
            ]}
            onCambiar={(v) => onCambiarMedio(v as 'todos' | MedioPagoCodigo)}
          />
        </div>
        {/* Se remonta cuando la búsqueda cambia desde fuera (por ejemplo, al limpiar filtros) */}
        <Buscador key={busqueda} inicial={busqueda} onBuscar={onBuscar} />
      </div>
    </div>
  );
};
