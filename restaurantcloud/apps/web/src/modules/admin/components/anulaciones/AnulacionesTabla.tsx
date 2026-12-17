import React from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CookingPot,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import {
  Button,
  EstadoBadge,
  IconButton,
  ListaResponsive,
  Paginacion,
  Skeleton,
  type ColumnaTabla,
} from '@/components/ui';
import { PedidoAnulacionItemDTO } from '@/types/admin';

interface AnulacionesTablaProps {
  anulaciones: PedidoAnulacionItemDTO[];
  cargando: boolean;
  onVerFicha: (id: string) => void;
  onMarcarRevisado: (id: string) => void;
  /** Ids con una revisión en curso: su botón "Revisar" queda deshabilitado */
  idsRevisando?: Set<string>;
  paginaActual?: number;
  totalPaginas?: number;
  totalRegistros?: number;
  limitePorPagina?: number;
  onCambiarPagina?: (pagina: number) => void;
  onCambiarLimite?: (limite: number) => void;
}

const formatearHora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });

const formatearPEN = (n: number) => `S/ ${n.toFixed(2)}`;

/** "Mesa [ 02 ; 03 ]" (mesas unidas) se muestra como "Mesas 02 y 03". */
const formatearMesa = (mesa: string): string => {
  const unidas = mesa.match(/\[\s*([^\]]+?)\s*\]/);
  if (!unidas) return mesa;
  const numeros = unidas[1].split(';').map((n) => n.trim()).filter(Boolean);
  if (numeros.length < 2) return mesa;
  return `Mesas ${numeros.slice(0, -1).join(', ')} y ${numeros[numeros.length - 1]}`;
};

const Espera: React.FC<{ minutos: number }> = ({ minutos }) => (
  <EstadoBadge tono={minutos >= 20 ? 'error' : minutos >= 12 ? 'alerta' : 'neutro'} icono={Clock}>
    <span className="tabular-nums">{minutos} min</span>
  </EstadoBadge>
);

const Perdida: React.FC<{ anul: PedidoAnulacionItemDTO; compacta?: boolean }> = ({ anul, compacta }) =>
  anul.es_merma ? (
    <EstadoBadge tono="alerta" icono={AlertTriangle}>
      <span className="tabular-nums">
        {compacta ? 'Con pérdida · ' : ''}
        {formatearPEN(anul.costo_merma || 0)}
      </span>
    </EstadoBadge>
  ) : compacta ? (
    <EstadoBadge tono="ok" icono={CookingPot}>
      Sin pérdida
    </EstadoBadge>
  ) : (
    <span className="text-sm text-aurea-navy/60">Sin pérdida</span>
  );

const Revision: React.FC<{ anul: PedidoAnulacionItemDTO }> = ({ anul }) =>
  anul.revisado ? (
    <EstadoBadge tono="ok" icono={CheckCircle2}>
      Revisada
    </EstadoBadge>
  ) : (
    <EstadoBadge tono="alerta">Por revisar</EstadoBadge>
  );

export const AnulacionesTabla: React.FC<AnulacionesTablaProps> = ({
  anulaciones,
  cargando,
  onVerFicha,
  onMarcarRevisado,
  idsRevisando,
  paginaActual: paginaProp,
  totalPaginas: totalPaginasProp,
  totalRegistros: totalRegistrosProp,
  limitePorPagina: limiteProp,
  onCambiarPagina,
  onCambiarLimite,
}) => {
  const [paginaInterna, setPaginaInterna] = React.useState(1);
  const [limiteInterno, setLimiteInterno] = React.useState(10);

  const paginaActual = paginaProp ?? paginaInterna;
  const limitePorPagina = limiteProp ?? limiteInterno;
  const totalRegistros = totalRegistrosProp ?? anulaciones.length;
  const totalPaginas = totalPaginasProp ?? Math.max(1, Math.ceil(totalRegistros / limitePorPagina));

  const handleCambiarPagina = (pag: number) => {
    const paginaValida = Math.max(1, Math.min(pag, totalPaginas));
    if (onCambiarPagina) {
      onCambiarPagina(paginaValida);
    } else {
      setPaginaInterna(paginaValida);
    }
  };

  const handleCambiarLimite = (lim: number) => {
    if (onCambiarLimite) {
      onCambiarLimite(lim);
    } else {
      setLimiteInterno(lim);
      setPaginaInterna(1);
    }
  };

  React.useEffect(() => {
    if (paginaProp === undefined) {
      setPaginaInterna(1);
    }
  }, [anulaciones.length, paginaProp]);

  const indiceInicio = (paginaActual - 1) * limitePorPagina;
  const anulacionesPaginadas =
    paginaProp !== undefined && anulaciones.length <= limitePorPagina
      ? anulaciones
      : anulaciones.slice(indiceInicio, indiceInicio + limitePorPagina);

  const accionRevisar = (anul: PedidoAnulacionItemDTO, tamano: 'sm' | 'md', className?: string) => {
    const revisando = idsRevisando?.has(anul.id);
    return (
      <Button
        variant={tamano === 'md' ? 'primary' : 'outline'}
        size={tamano}
        className={className}
        loading={revisando}
        onClick={() => onMarcarRevisado(anul.id)}
        leftIcon={<Check className="w-4 h-4" aria-hidden="true" />}
      >
        {revisando ? 'Revisando…' : 'Revisar'}
      </Button>
    );
  };

  const columnas: ColumnaTabla<PedidoAnulacionItemDTO>[] = [
    {
      id: 'hora',
      cabecera: 'Hora y espera',
      className: 'whitespace-nowrap',
      celda: (a) => (
        <div className="space-y-1">
          <p className="font-semibold tabular-nums">{formatearHora(a.anulado_at)}</p>
          <Espera minutos={a.minutos_espera} />
        </div>
      ),
    },
    {
      id: 'mesa',
      cabecera: 'Mesa y mozo',
      className: 'whitespace-nowrap',
      celda: (a) => (
        <>
          <p className="font-semibold">{formatearMesa(a.mesa_numero)}</p>
          <p className="text-xs text-aurea-navy/60">{a.mozo_nombre}</p>
        </>
      ),
    },
    {
      id: 'plato',
      cabecera: 'Plato o comanda',
      celda: (a) => (
        <>
          <p className="font-semibold leading-snug">{a.producto_nombre}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-aurea-navy/60">
            <span className="font-mono whitespace-nowrap">{a.codigo}</span>
            {a.tipo_anulacion === 'comanda_completa' && <EstadoBadge tono="info">Comanda completa</EstadoBadge>}
          </p>
        </>
      ),
    },
    {
      id: 'monto',
      cabecera: 'Monto',
      alinear: 'derecha',
      celda: (a) => <span className="font-bold tabular-nums whitespace-nowrap">{formatearPEN(a.monto_total)}</span>,
    },
    { id: 'perdida', cabecera: 'Pérdida', className: 'whitespace-nowrap', celda: (a) => <Perdida anul={a} /> },
    { id: 'estado', cabecera: 'Estado', className: 'whitespace-nowrap', celda: (a) => <Revision anul={a} /> },
    {
      id: 'acciones',
      cabecera: 'Acciones',
      alinear: 'derecha',
      celda: (a) => (
        <div className="flex items-center justify-end gap-1">
          {!a.revisado && accionRevisar(a, 'sm')}
          <IconButton etiqueta="Ver ficha" icono={Eye} size="sm" onClick={() => onVerFicha(a.id)} />
        </div>
      ),
    },
  ];

  const tarjeta = (a: PedidoAnulacionItemDTO) => (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{a.producto_nombre}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-aurea-navy/60">
            <span className="font-mono">{a.codigo}</span>
            {a.tipo_anulacion === 'comanda_completa' && <EstadoBadge tono="info">Comanda completa</EstadoBadge>}
          </p>
        </div>
        <span className="font-bold tabular-nums whitespace-nowrap">{formatearPEN(a.monto_total)}</span>
      </div>
      <p className="text-sm text-aurea-navy/80">
        <span className="font-semibold tabular-nums">{formatearHora(a.anulado_at)}</span> · {formatearMesa(a.mesa_numero)} ·{' '}
        {a.mozo_nombre}
      </p>
      <div className="flex flex-wrap gap-2">
        <Revision anul={a} />
        <Espera minutos={a.minutos_espera} />
        <Perdida anul={a} compacta />
      </div>
      <div className={`grid gap-2 ${a.revisado ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <Button variant="outline" onClick={() => onVerFicha(a.id)} leftIcon={<Eye className="w-4 h-4" aria-hidden="true" />}>
          Ver ficha
        </Button>
        {!a.revisado && accionRevisar(a, 'md')}
      </div>
    </div>
  );

  const montoMostrado = anulaciones.reduce((acc, a) => acc + a.monto_total, 0);

  return (
    <ListaResponsive
      etiqueta="Anulaciones del día"
      tablaDesde="xl"
      filas={anulacionesPaginadas}
      columnas={columnas}
      claveFila={(a) => a.id}
      claseFila={(a) => (a.revisado ? undefined : 'bg-estado-alerta-50/50 hover:bg-estado-alerta-50')}
      tarjeta={tarjeta}
      vacio={
        cargando ? (
          <div className="p-4 space-y-3" aria-busy="true" aria-label="Cargando anulaciones">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : anulaciones.length === 0 ? (
          <p className="py-12 text-center text-sm text-aurea-navy/60">No hay anulaciones registradas en esta fecha.</p>
        ) : undefined
      }
      pie={
        <>
          <div className="px-4 sm:px-6 py-3 bg-aurea-champagne/15 flex flex-wrap items-center justify-between gap-2 text-sm text-aurea-navy/70">
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-aurea-copper shrink-0" aria-hidden="true" />
              Los registros de anulación no se pueden editar.
            </span>
            <span>
              Monto de las anulaciones mostradas:{' '}
              <strong className="text-aurea-navy tabular-nums">{formatearPEN(montoMostrado)}</strong>
            </span>
          </div>
          <Paginacion
            pagina={paginaActual}
            totalPaginas={totalPaginas}
            totalRegistros={totalRegistros}
            limite={limitePorPagina}
            onCambiarPagina={handleCambiarPagina}
            onCambiarLimite={handleCambiarLimite}
            unidad="anulaciones"
          />
        </>
      }
    />
  );
};

export default AnulacionesTabla;
