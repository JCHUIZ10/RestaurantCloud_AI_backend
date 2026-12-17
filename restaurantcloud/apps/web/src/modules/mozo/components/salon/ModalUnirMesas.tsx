import React, { useState, useEffect, useMemo } from 'react';
import {
  Anchor,
  Armchair,
  CalendarClock,
  CheckCircle2,
  Eye,
  Link2,
  Lock,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { CandidataUnionMesaDTO, CandidatasUnionResponseDTO } from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import { Button, EstadoError, EstadoVacio, Modal, Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';
import { Aviso, EmblemaModal, Seccion } from '../reservas/piezasModalReserva';

interface ModalUnirMesasProps {
  isOpen: boolean;
  onClose: () => void;
  mesaTitularId: string;
  onConfirmarUnion: (titularId: string, secundariasIds: string[]) => Promise<void>;
}

type ClaveEstado = 'titular' | 'libre' | 'seleccionada' | 'ocupada' | 'reservada' | 'fija';

interface EstiloEstado {
  texto: string;
  icono: LucideIcon;
  /** Caja de la casilla */
  caja: string;
  /** Cápsula del icono */
  capsula: string;
  /** Color del texto de estado */
  color: string;
}

// Color + icono + texto en cada estado (la misma tabla alimenta casillas y leyenda)
const ESTADOS: Record<ClaveEstado, EstiloEstado> = {
  titular: {
    texto: 'Principal',
    icono: Anchor,
    caja: 'border-aurea-navy bg-aurea-navy text-aurea-ivory',
    capsula: 'bg-aurea-champagne/20 text-aurea-champagne',
    color: 'text-aurea-champagne',
  },
  libre: {
    texto: 'Libre',
    icono: CheckCircle2,
    caja: 'border-estado-ok-300 bg-estado-ok-50 hover:border-estado-ok-600',
    capsula: 'bg-estado-ok-100 text-estado-ok-700',
    color: 'text-estado-ok-800',
  },
  seleccionada: {
    texto: 'Se une',
    icono: Link2,
    caja: 'border-cobre-500 bg-champan-100 shadow-md',
    capsula: 'bg-cobre-500 text-white',
    color: 'text-cobre-700',
  },
  ocupada: {
    texto: 'Ocupada',
    icono: UtensilsCrossed,
    caja: 'border-dashed border-tinta-200 bg-tinta-50 opacity-80',
    capsula: 'bg-tinta-100 text-tinta-500',
    color: 'text-tinta-500',
  },
  reservada: {
    texto: 'Reservada',
    icono: CalendarClock,
    caja: 'border-dashed border-estado-alerta-300 bg-estado-alerta-50',
    capsula: 'bg-estado-alerta-100 text-estado-alerta-700',
    color: 'text-estado-alerta-800',
  },
  fija: {
    texto: 'Fija',
    icono: Lock,
    caja: 'border-dashed border-tinta-200 bg-tinta-50 opacity-80',
    capsula: 'bg-tinta-100 text-tinta-500',
    color: 'text-tinta-500',
  },
};

const LEYENDA: { clave: ClaveEstado; nota?: string }[] = [
  { clave: 'titular' },
  { clave: 'libre', nota: 'toca para unir' },
  { clave: 'seleccionada' },
  { clave: 'ocupada' },
  { clave: 'reservada' },
  { clave: 'fija', nota: 'no se une' },
];

const comparaNumeros = (a: string, b: string): number => {
  const nA = parseInt(a.replace(/\D/g, ''), 10);
  const nB = parseInt(b.replace(/\D/g, ''), 10);
  if (!isNaN(nA) && !isNaN(nB)) return nA - nB;
  return a.localeCompare(b, undefined, { numeric: true });
};

type MesaPlano = CandidataUnionMesaDTO & { es_titular: boolean };

const claveDeMesa = (mesa: MesaPlano, seleccionada: boolean): ClaveEstado => {
  if (mesa.es_titular) return 'titular';
  if (seleccionada) return 'seleccionada';
  if (mesa.elegible) return 'libre';
  if (!mesa.permite_union) return 'fija';
  return mesa.estado === 'bloqueada' ? 'reservada' : 'ocupada';
};

const ChipLeyenda: React.FC<{ clave: ClaveEstado; nota?: string }> = ({ clave, nota }) => {
  const e = ESTADOS[clave];
  const Icono = e.icono;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        e.caja.replace(/shadow-md|opacity-80|hover:\S+/g, ''),
        clave === 'titular' ? 'text-aurea-ivory' : e.color
      )}
    >
      <span className={cn('w-4 h-4 rounded-full grid place-items-center', e.capsula)} aria-hidden="true">
        <Icono className="w-2.5 h-2.5" />
      </span>
      {e.texto}
      {nota && <span className="font-normal opacity-80">· {nota}</span>}
    </span>
  );
};

const CasillaMesa: React.FC<{ mesa: MesaPlano; seleccionada: boolean; onAlternar: () => void }> = ({
  mesa,
  seleccionada,
  onAlternar,
}) => {
  const clave = claveDeMesa(mesa, seleccionada);
  const e = ESTADOS[clave];
  const Icono = e.icono;
  const interactiva = !mesa.es_titular && (mesa.elegible || seleccionada);
  const contenido = (
    <>
      <span className={cn('w-6 h-6 rounded-full grid place-items-center', e.capsula)} aria-hidden="true">
        <Icono className="w-3.5 h-3.5" />
      </span>
      <span className="font-serif font-bold text-2xl leading-none tabular-nums">{mesa.numero}</span>
      <span
        className={cn('text-xs flex items-center gap-1', clave === 'titular' ? 'text-aurea-champagne' : 'text-aurea-navy/70')}
      >
        <Users className="w-3 h-3" aria-hidden="true" />
        <span className="sr-only">Capacidad </span>
        {mesa.capacidad}
      </span>
      <span className={cn('text-xs font-semibold leading-tight', e.color)}>{e.texto}</span>
    </>
  );
  const clases = cn(
    'min-h-[6rem] rounded-xl border-2 p-1.5 flex flex-col items-center justify-center gap-0.5 transition-colors',
    e.caja
  );

  if (!interactiva) {
    return (
      <div className={clases} title={mesa.es_titular ? undefined : mesa.motivo_bloqueo || 'No disponible para unión'}>
        <span className="sr-only">Mesa </span>
        {contenido}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onAlternar}
      aria-pressed={seleccionada}
      className={cn(clases, 'cursor-pointer motion-safe:active:scale-[0.98]')}
    >
      <span className="sr-only">Mesa </span>
      {contenido}
    </button>
  );
};

const CAPTION_COLUMNAS = 'md:grid-cols-[minmax(0,1fr)_17rem]';

export const ModalUnirMesas: React.FC<ModalUnirMesasProps> = ({
  isOpen,
  onClose,
  mesaTitularId,
  onConfirmarUnion,
}) => {
  const [cargando, setCargando] = useState(true);
  const [datosCandidatas, setDatosCandidatas] = useState<CandidatasUnionResponseDTO | null>(null);
  const [seleccionadasIds, setSeleccionadasIds] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && mesaTitularId) {
      cargarCandidatas();
    }
  }, [isOpen, mesaTitularId]);

  const cargarCandidatas = async () => {
    setCargando(true);
    setErrorCarga(null);
    setErrorGuardar(null);
    setSeleccionadasIds([]);
    try {
      const res = await mozoService.obtenerCandidatasUnion(mesaTitularId);
      if (res.exito && res.datos) {
        setDatosCandidatas(res.datos);
      } else {
        setErrorCarga('No se pudieron obtener las mesas del salón.');
      }
    } catch {
      setErrorCarga('No pudimos cargar el salón. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const toggleSeleccion = (candidata: CandidataUnionMesaDTO) => {
    if (!candidata.elegible) return;

    setSeleccionadasIds((prev) => {
      if (prev.includes(candidata.id)) {
        return prev.filter((id) => id !== candidata.id);
      } else {
        return [...prev, candidata.id];
      }
    });
  };

  const numeroTitular = datosCandidatas?.numero_origen ?? '';
  const capTitular = datosCandidatas?.capacidad_origen ?? 0;

  const secundariasSeleccionadas =
    datosCandidatas?.candidatas.filter((c) => seleccionadasIds.includes(c.id)) || [];

  const capSecundarias = secundariasSeleccionadas.reduce((sum, c) => sum + c.capacidad, 0);
  const capTotal = capTitular + capSecundarias;

  const numerosAgrupados = [numeroTitular, ...secundariasSeleccionadas.map((c) => c.numero)].sort(comparaNumeros);

  const labelOficial = `Mesa [ ${numerosAgrupados.join(' ; ')} ]`;

  // Construcción de la lista completa del piso (titular + candidatas ordenadas)
  const todasLasMesasDelPiso = useMemo<MesaPlano[]>(() => {
    if (!datosCandidatas) return [];

    const titularItem: MesaPlano = {
      id: datosCandidatas.mesa_origen_id,
      numero: datosCandidatas.numero_origen,
      capacidad: datosCandidatas.capacidad_origen,
      posicion_x: 0,
      posicion_y: 0,
      estado: 'ocupada' as const,
      permite_union: true,
      elegible: false,
      motivo_bloqueo: 'Mesa titular seleccionada',
      es_titular: true,
    };

    const candidatasItems = (datosCandidatas.candidatas || []).map((c) => ({
      ...c,
      es_titular: false,
    }));

    return [titularItem, ...candidatasItems].sort((a, b) => comparaNumeros(a.numero, b.numero));
  }, [datosCandidatas]);

  // Después de todos los hooks: un return anticipado antes de useMemo cambia su orden entre renders
  if (!isOpen) return null;

  const handleConfirmar = async () => {
    if (seleccionadasIds.length === 0) return;
    setGuardando(true);
    setErrorGuardar(null);
    try {
      await onConfirmarUnion(mesaTitularId, seleccionadasIds);
      onClose();
    } catch (err: any) {
      setErrorGuardar(err?.message || 'No pudimos unir las mesas. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const hayMesas = !!datosCandidatas && (datosCandidatas.candidatas?.length ?? 0) > 0;
  const nUnir = seleccionadasIds.length;

  const resumen =
    secundariasSeleccionadas.length === 0 ? (
      <div className="shrink-0 rounded-2xl border border-dashed border-cobre-300 bg-champan-100/60 p-4 flex flex-col items-center text-center gap-2">
        <span className="w-11 h-11 rounded-full bg-cobre-100 text-cobre-600 grid place-items-center" aria-hidden="true">
          <Link2 className="w-5 h-5" />
        </span>
        <p className="font-serif font-bold text-lg leading-tight">Elige mesas para unir</p>
        <p className="text-sm text-aurea-navy/70">Aquí verás cómo quedaría el grupo y su capacidad.</p>
      </div>
    ) : (
      <div className="shrink-0 rounded-2xl border border-champan-300 bg-gradient-to-b from-champan-100 to-aurea-ivory p-3 flex flex-col gap-2.5">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-cobre-700">
          <Eye className="w-4 h-4" aria-hidden="true" />
          Así se verá en el salón
        </p>
        <div>
          <p className="text-xs text-aurea-navy/70">Etiqueta en salón, cocina y caja</p>
          <p className="font-serif font-bold text-2xl md:text-xl leading-tight tabular-nums whitespace-nowrap">{labelOficial}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <MiniMesa numero={numeroTitular} capacidad={capTitular} principal />
          {secundariasSeleccionadas.map((s) => (
            <React.Fragment key={s.id}>
              <span className="w-6 h-6 rounded-full bg-cobre-500 text-white grid place-items-center" aria-hidden="true">
                <Link2 className="w-3.5 h-3.5" />
              </span>
              <MiniMesa numero={s.numero} capacidad={s.capacidad} />
            </React.Fragment>
          ))}
        </div>
        <div className="rounded-xl border border-estado-ok-300 bg-estado-ok-50 px-3 py-2 flex items-center gap-3 text-estado-ok-800">
          <span className="font-serif font-bold text-3xl leading-none tabular-nums">{capTotal}</span>
          <span className="text-sm font-semibold inline-flex items-center gap-1.5">
            <Users className="w-4 h-4" aria-hidden="true" />
            lugares en total
          </span>
        </div>
      </div>
    );

  return (
    <Modal
      abierto
      onCerrar={onClose}
      cerrable={!guardando}
      soloCierreExplicito
      etiqueta={numeroTitular ? `Salón · Mesa ${numeroTitular}` : 'Salón'}
      titulo="Unir mesas"
      emblema={<EmblemaModal icono={Link2} />}
      cabeceraMarina
      contraste
      tamano="lg"
      clasePanel="md:max-w-3xl"
      claseCuerpo="bg-aurea-ivory space-y-3 p-4 sm:px-4 sm:py-4"
      pie={
        <>
          <Button variant="outline" onClick={onClose} disabled={guardando} className="sm:mr-auto">
            Cancelar
          </Button>
          <Button
            size="lg"
            onClick={handleConfirmar}
            loading={guardando}
            disabled={nUnir === 0}
            leftIcon={<Link2 className="w-4 h-4" aria-hidden="true" />}
          >
            {guardando ? 'Uniendo mesas…' : nUnir > 0 ? `Unir ${nUnir + 1} mesas` : 'Unir mesas'}
          </Button>
        </>
      }
    >
      {errorGuardar && (
        <Aviso tono="error" alerta>
          {errorGuardar}
        </Aviso>
      )}

      {cargando ? (
        <>
          <p className="text-sm text-aurea-navy/80">
            Toca las mesas libres que quieras sumar a la mesa principal.
          </p>
          <div className={cn('grid gap-3 md:items-stretch', CAPTION_COLUMNAS)} aria-busy="true">
            <Seccion>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            </Seccion>
            <div className="flex flex-col gap-3">
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl hidden md:block" />
            </div>
          </div>
        </>
      ) : errorCarga ? (
        <Seccion>
          <EstadoError mensaje={errorCarga} onReintentar={cargarCandidatas} />
        </Seccion>
      ) : !hayMesas ? (
        <Seccion>
          <EstadoVacio
            icono={Armchair}
            titulo="No hay otras mesas para unir"
            descripcion="Este salón no tiene más mesas registradas."
          />
        </Seccion>
      ) : (
        <>
          <p className="text-sm text-aurea-navy/80">
            Toca las mesas libres que quieras sumar a la Mesa {numeroTitular}.
          </p>
          <div className={cn('grid gap-3 md:items-stretch', CAPTION_COLUMNAS)}>
            <Seccion titulo={`Salón · ${todasLasMesasDelPiso.length} mesas`}>
              <div className="grid grid-cols-4 gap-2 flex-1 auto-rows-fr">
                {todasLasMesasDelPiso.map((mesa) => (
                  <CasillaMesa
                    key={mesa.es_titular ? `titular-${mesa.id}` : mesa.id}
                    mesa={mesa}
                    seleccionada={seleccionadasIds.includes(mesa.id)}
                    onAlternar={() => toggleSeleccion(mesa)}
                  />
                ))}
              </div>
            </Seccion>

            <div className="flex flex-col gap-3">
              {resumen}
              <Seccion titulo="Cómo leer el plano">
                <div className="flex flex-wrap gap-1.5">
                  {LEYENDA.map((l) => (
                    <ChipLeyenda key={l.clave} clave={l.clave} nota={l.nota} />
                  ))}
                </div>
              </Seccion>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
};

const MiniMesa: React.FC<{ numero: string; capacidad: number; principal?: boolean }> = ({
  numero,
  capacidad,
  principal = false,
}) => (
  <span
    className={cn(
      'rounded-xl border-2 px-2.5 py-1 flex flex-col items-center leading-none',
      principal ? 'bg-aurea-navy border-aurea-navy text-aurea-ivory' : 'bg-white border-cobre-500'
    )}
  >
    <span className="font-serif font-bold text-xl tabular-nums">{numero}</span>
    <span
      className={cn('text-xs mt-0.5 inline-flex items-center gap-1', principal ? 'text-aurea-champagne' : 'text-cobre-700')}
    >
      <Users className="w-3 h-3" aria-hidden="true" />
      {capacidad}
    </span>
  </span>
);
