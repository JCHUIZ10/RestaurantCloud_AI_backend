import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  X,
  Search,
  SearchX,
  CheckCircle2,
  AlertCircle,
  CloudOff,
  RefreshCw,
  UtensilsCrossed,
  Sparkles,
  Loader2,
  Send,
  Ban,
} from 'lucide-react';
import {
  CatalogoSustitucionResponseDTO,
  PlatoSustitutoSugeridoDTO,
} from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';

interface ModalSustitucionCartaProps {
  abierto: boolean;
  mesaId: string;
  mesaNumero: string;
  itemId: string;
  onVolverAOpciones: () => void;
  onCerrar: () => void;
  onConfirmarSustitucion: (nuevoProductoId: string, notasCocina: string) => Promise<void>;
  onIrAnulacion: () => void;
}

const formatoSoles = (v: number) => `S/ ${v.toFixed(2)}`;

/** Etiqueta de diferencia de precio frente al plato observado. */
const EtiquetaDiferencia: React.FC<{ diferencia: number }> = ({ diferencia }) => {
  if (diferencia === 0) {
    return (
      <span className="whitespace-nowrap rounded-md border border-slate-600 bg-slate-800 px-2 py-0.5 text-xs font-semibold text-amber-100">
        Mismo precio
      </span>
    );
  }
  const sube = diferencia > 0;
  return (
    <span
      className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${
        sube
          ? 'border-amber-600/30 bg-amber-950/60 text-amber-300'
          : 'border-emerald-600/30 bg-emerald-950/60 text-emerald-300'
      }`}
    >
      {sube ? '+' : '−'}S/ {Math.abs(diferencia).toFixed(2)}
    </span>
  );
};

/** Tarjeta de plato: fila compacta en móvil, tarjeta vertical desde sm. */
const TarjetaPlato: React.FC<{
  plato: PlatoSustitutoSugeridoDTO;
  seleccionado: boolean;
  onElegir: () => void;
}> = ({ plato, seleccionado, onElegir }) => (
  <button
    type="button"
    aria-pressed={seleccionado}
    onClick={onElegir}
    className={`flex min-h-[3.75rem] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors sm:min-h-[5.5rem] sm:flex-col sm:items-stretch sm:gap-2 sm:p-3 ${
      seleccionado
        ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400'
        : 'border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-800/40'
    }`}
  >
    <span className="min-w-0 flex-1 sm:flex sm:flex-none sm:items-start sm:justify-between sm:gap-2">
      <span className="block min-w-0">
        <span className="block truncate text-sm font-bold text-slate-100">{plato.nombre}</span>
        <span className="block text-xs text-slate-400">{plato.categoria_nombre}</span>
      </span>
      {seleccionado && <CheckCircle2 className="hidden h-5 w-5 shrink-0 text-amber-400 sm:block" aria-hidden="true" />}
    </span>
    <span className="flex shrink-0 items-center gap-2 sm:justify-between sm:border-t sm:border-slate-800/60 sm:pt-2">
      <span className="font-mono text-sm font-bold text-slate-200">{formatoSoles(plato.precio)}</span>
      <EtiquetaDiferencia diferencia={plato.diferencia} />
      {seleccionado && <CheckCircle2 className="h-5 w-5 shrink-0 text-amber-400 sm:hidden" aria-hidden="true" />}
    </span>
  </button>
);

const GrillaPlatos: React.FC<{
  platos: PlatoSustitutoSugeridoDTO[];
  elegido: string | undefined;
  onElegir: (p: PlatoSustitutoSugeridoDTO) => void;
}> = ({ platos, elegido, onElegir }) => (
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5 lg:grid-cols-3">
    {platos.map((p) => (
      <TarjetaPlato key={p.producto_id} plato={p} seleccionado={elegido === p.producto_id} onElegir={() => onElegir(p)} />
    ))}
  </div>
);

const TituloSeccion: React.FC<{ texto: string; detalle?: string; destacado?: boolean }> = ({ texto, detalle, destacado }) => (
  <div className="mb-2 flex items-center justify-between gap-2">
    <h3
      className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${
        destacado ? 'text-amber-400' : 'text-slate-300'
      }`}
    >
      {destacado && <Sparkles className="h-4 w-4" aria-hidden="true" />}
      {texto}
    </h3>
    {detalle && <span className="text-xs text-slate-400">{detalle}</span>}
  </div>
);

const BotonSecundario: React.FC<{ onClick: () => void; icono: React.ReactNode; children: React.ReactNode }> = ({
  onClick,
  icono,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-500 bg-slate-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-600"
  >
    {icono}
    {children}
  </button>
);

const EstadoCentrado: React.FC<{
  icono: React.ReactNode;
  tono: string;
  titulo: string;
  detalle: string;
  accion: React.ReactNode;
}> = ({ icono, tono, titulo, detalle, accion }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
    <span className={`grid h-12 w-12 place-items-center rounded-full border ${tono}`}>{icono}</span>
    <p className="text-base font-bold text-slate-100">{titulo}</p>
    <p className="max-w-sm text-sm text-slate-400">{detalle}</p>
    {accion}
  </div>
);

export const ModalSustitucionCarta: React.FC<ModalSustitucionCartaProps> = ({
  abierto,
  mesaId,
  mesaNumero,
  itemId,
  onVolverAOpciones,
  onCerrar,
  onConfirmarSustitucion,
  onIrAnulacion,
}) => {
  const [cargando, setCargando] = useState(false);
  const [catalogo, setCatalogo] = useState<CatalogoSustitucionResponseDTO | null>(null);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>('todas');
  const [busqueda, setBusqueda] = useState<string>('');
  const [busquedaAplicada, setBusquedaAplicada] = useState<string>('');
  const [intento, setIntento] = useState(0);
  const [platoSeleccionado, setPlatoSeleccionado] = useState<PlatoSustitutoSugeridoDTO | null>(null);
  const [notasCocina, setNotasCocina] = useState<string>('');
  const [procesandoEnvio, setProcesandoEnvio] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [errorCargaCatalogo, setErrorCargaCatalogo] = useState<string | null>(null);

  // La búsqueda se aplica con una pausa breve para no pedir la carta en cada letra.
  useEffect(() => {
    if (busqueda === '') {
      setBusquedaAplicada('');
      return;
    }
    const t = window.setTimeout(() => setBusquedaAplicada(busqueda), 300);
    return () => window.clearTimeout(t);
  }, [busqueda]);

  // Cargar catálogo y sugerencias
  useEffect(() => {
    if (!abierto || !mesaId || !itemId) {
      setCatalogo(null);
      setPlatoSeleccionado(null);
      setNotasCocina('');
      setBusqueda('');
      setBusquedaAplicada('');
      setCategoriaSeleccionada('todas');
      setErrorEnvio(null);
      setErrorCargaCatalogo(null);
      return;
    }

    // Evita que una respuesta atrasada pise a la más reciente.
    let vigente = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        setErrorCargaCatalogo(null);
        const res = await mozoService.obtenerCatalogoSustitucion(
          mesaId,
          itemId,
          categoriaSeleccionada,
          busquedaAplicada
        );
        if (!vigente) return;
        if (res.exito) {
          setCatalogo(res.datos);
        } else {
          setErrorCargaCatalogo(res.errores?.[0]?.mensaje || 'No se pudo cargar el catálogo de sustitución.');
        }
      } catch (err: unknown) {
        if (!vigente) return;
        console.error('Error al cargar catálogo de sustitución:', err);
        const msg = mensajeDeErrorApi(err, 'Error al cargar catálogo de sustitución.');
        setErrorCargaCatalogo(msg);
      } finally {
        if (vigente) setCargando(false);
      }
    };

    cargarDatos();
    return () => {
      vigente = false;
    };
  }, [abierto, mesaId, itemId, categoriaSeleccionada, busquedaAplicada, intento]);

  if (!abierto) return null;

  // Sin datos de la carta no se muestra ningún plato ni precio inventado.
  const precioOriginal = catalogo?.precio_original;
  const platoOriginal = catalogo?.plato_original;

  const diferenciaSeleccionada =
    platoSeleccionado && precioOriginal !== undefined
      ? Math.round((platoSeleccionado.precio - precioOriginal) * 100) / 100
      : 0;
  const totalPlato = platoSeleccionado?.precio ?? precioOriginal;

  const handleConfirmar = async () => {
    if (!platoSeleccionado) return;
    try {
      setProcesandoEnvio(true);
      setErrorEnvio(null);
      await onConfirmarSustitucion(platoSeleccionado.producto_id, notasCocina);
    } catch (err: unknown) {
      const msg = mensajeDeErrorApi(err, 'Error al confirmar sustitución.');
      setErrorEnvio(msg);
    } finally {
      setProcesandoEnvio(false);
    }
  };

  const limpiarFiltros = () => {
    setBusqueda('');
    setBusquedaAplicada('');
    setCategoriaSeleccionada('todas');
  };

  const primeraCarga = cargando && !catalogo;
  const hayError = !!errorCargaCatalogo && !cargando;
  const totalResultados = catalogo?.productos.length ?? 0;
  const mostrarSugerencias =
    !busquedaAplicada && categoriaSeleccionada === 'todas' && (catalogo?.sugerencias_top?.length ?? 0) > 0;
  const deshabilitarEnvio = !platoSeleccionado || procesandoEnvio;

  const chipBase =
    'inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-semibold transition-colors';
  const chipActivo = 'border-amber-500 bg-amber-500 text-slate-950 shadow';
  const chipInactivo = 'border-slate-600 bg-slate-700/70 text-slate-100 hover:bg-slate-700 hover:text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-sustitucion-titulo"
    >
      <div className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900 shadow-2xl shadow-black/60 sm:max-h-[92dvh]">
        {/* Cabecera */}
        <div className="shrink-0 border-b border-slate-800 bg-slate-950/70 px-3 py-3 sm:px-5">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onVolverAOpciones}
              aria-label="Volver a las opciones"
              title="Volver a las opciones"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-500 bg-slate-700 text-white transition-colors hover:bg-slate-600"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="mr-auto min-w-0">
              <h2 id="modal-sustitucion-titulo" className="truncate font-serif text-base font-bold text-slate-100 sm:text-lg">
                Sustituir plato · Mesa {mesaNumero}
              </h2>
              <p className="hidden truncate text-xs text-slate-400 sm:block">Elige qué se ofrece en su lugar</p>
            </div>
            {platoOriginal && precioOriginal !== undefined && (
              <div className="hidden shrink-0 rounded-lg border border-amber-500/25 bg-amber-950/30 px-3 py-1.5 text-right sm:block">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-400/90">Plato observado</p>
                <p className="text-xs text-slate-300">
                  <span className="font-semibold text-amber-300">{platoOriginal}</span> · {formatoSoles(precioOriginal)}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {platoOriginal && precioOriginal !== undefined && (
            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-950/30 px-3 py-1.5 text-xs sm:hidden">
              <span className="shrink-0 font-semibold uppercase tracking-wide text-amber-400/90">Observado</span>
              <span className="truncate font-semibold text-amber-300">{platoOriginal}</span>
              <span className="ml-auto shrink-0 text-slate-300">{formatoSoles(precioOriginal)}</span>
            </div>
          )}
        </div>

        {/* Buscador y filtros */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-slate-800 bg-slate-900/60 px-3 pb-3 pt-3 sm:px-5 sm:pt-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <div className="relative flex-1">
              <label htmlFor="buscar-plato-sustituto" className="sr-only">
                Buscar plato
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="buscar-plato-sustituto"
                type="text"
                placeholder="Buscar por nombre, salsa o ingrediente"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className={`h-11 w-full rounded-xl border bg-slate-950/70 pl-11 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40 ${
                  busqueda ? 'pr-12 border-amber-400/60 ring-1 ring-amber-400/40' : 'pr-3 border-slate-700'
                }`}
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => {
                    setBusqueda('');
                    setBusquedaAplicada('');
                  }}
                  aria-label="Borrar búsqueda"
                  className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {catalogo && !hayError && (
              <p aria-live="polite" className="text-xs text-slate-400 sm:w-28 sm:shrink-0 sm:text-right">
                {totalResultados === 0 ? 'Sin resultados' : `${totalResultados} ${totalResultados === 1 ? 'plato' : 'platos'}`}
              </p>
            )}
          </div>

          <div className="relative">
            <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                aria-pressed={categoriaSeleccionada === 'todas'}
                onClick={() => setCategoriaSeleccionada('todas')}
                className={`${chipBase} ${categoriaSeleccionada === 'todas' ? chipActivo : chipInactivo}`}
              >
                Toda la carta
              </button>
              {catalogo
                ? catalogo.categorias.map((cat) => {
                    const activa = categoriaSeleccionada === cat.categoria_id;
                    return (
                      <button
                        key={cat.categoria_id}
                        type="button"
                        aria-pressed={activa}
                        onClick={() => setCategoriaSeleccionada(cat.categoria_id)}
                        className={`${chipBase} ${activa ? chipActivo : chipInactivo}`}
                      >
                        {cat.nombre}
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-xs ${
                            activa ? 'bg-slate-950/15' : 'bg-slate-950/60 text-slate-300'
                          }`}
                        >
                          {cat.total_platos}
                        </span>
                      </button>
                    );
                  })
                : primeraCarga && (
                    <>
                      <span className="h-11 w-28 shrink-0 animate-pulse rounded-xl bg-slate-800/60" />
                      <span className="h-11 w-24 shrink-0 animate-pulse rounded-xl bg-slate-800/60" />
                      <span className="h-11 w-28 shrink-0 animate-pulse rounded-xl bg-slate-800/60" />
                    </>
                  )}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-slate-900 to-transparent sm:hidden" />
          </div>
        </div>

        {/* Listado de platos */}
        <div className="min-h-[220px] flex-1 overflow-y-auto bg-slate-900 p-3 sm:p-5" aria-busy={cargando}>
          {primeraCarga ? (
            <div>
              <div className="mb-2 h-4 w-44 animate-pulse rounded bg-slate-800/60" />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5 lg:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="h-[3.75rem] animate-pulse rounded-xl border border-slate-800 bg-slate-950/40 sm:h-[5.5rem]" />
                ))}
              </div>
              <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-amber-400" aria-hidden="true" />
                Cargando la carta…
              </p>
            </div>
          ) : hayError ? (
            <EstadoCentrado
              icono={<CloudOff className="h-6 w-6" aria-hidden="true" />}
              tono="border-red-500/30 bg-red-500/15 text-red-400"
              titulo="No pudimos cargar la carta"
              detalle="Revisa tu conexión e inténtalo de nuevo. La mesa no se ha modificado."
              accion={
                <BotonSecundario onClick={() => setIntento((n) => n + 1)} icono={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
                  Reintentar
                </BotonSecundario>
              }
            />
          ) : (
            <div className={`transition-opacity ${cargando ? 'opacity-60' : ''}`}>
              {mostrarSugerencias && catalogo && (
                <div className="mb-5">
                  <TituloSeccion
                    texto="Sugeridos"
                    destacado
                    detalle={precioOriginal !== undefined ? `Precio parecido a ${formatoSoles(precioOriginal)}` : undefined}
                  />
                  <GrillaPlatos platos={catalogo.sugerencias_top} elegido={platoSeleccionado?.producto_id} onElegir={setPlatoSeleccionado} />
                </div>
              )}

              <TituloSeccion
                texto={
                  busquedaAplicada
                    ? `Resultados para «${busquedaAplicada}»`
                    : categoriaSeleccionada !== 'todas'
                    ? 'Platos de la categoría'
                    : 'Toda la carta'
                }
                detalle={catalogo ? `${totalResultados} ${totalResultados === 1 ? 'plato' : 'platos'}` : undefined}
              />
              {totalResultados === 0 ? (
                <EstadoCentrado
                  icono={<SearchX className="h-6 w-6" aria-hidden="true" />}
                  tono="border-slate-700 bg-slate-800 text-slate-300"
                  titulo={busquedaAplicada ? `No encontramos «${busquedaAplicada}»` : 'No hay platos en esta categoría'}
                  detalle="Prueba con otra palabra o revisa toda la carta."
                  accion={
                    <BotonSecundario onClick={limpiarFiltros} icono={<X className="h-4 w-4" aria-hidden="true" />}>
                      Limpiar búsqueda
                    </BotonSecundario>
                  }
                />
              ) : (
                catalogo && (
                  <GrillaPlatos platos={catalogo.productos} elegido={platoSeleccionado?.producto_id} onElegir={setPlatoSeleccionado} />
                )
              )}
            </div>
          )}
        </div>

        {/* Resumen y acciones */}
        <div className="flex shrink-0 flex-col gap-3 border-t border-slate-800 bg-slate-950 p-3 sm:p-4">
          {errorEnvio && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-3 py-2 text-sm text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorEnvio}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3 sm:flex-nowrap sm:gap-4">
            <div className={`flex min-w-0 items-center gap-2.5 ${platoSeleccionado ? 'flex-1 sm:w-48 sm:flex-none' : 'flex-1'}`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-400">
                <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">{platoSeleccionado ? 'Plato elegido' : 'Aún sin elegir'}</p>
                <p className="truncate text-sm font-bold text-slate-100">
                  {platoSeleccionado ? platoSeleccionado.nombre : 'Toca un plato de la lista'}
                </p>
              </div>
            </div>

            {platoSeleccionado && (
              <div className="order-last w-full sm:order-none sm:w-auto sm:min-w-0 sm:flex-1">
                <label htmlFor="notas-cocina-sustituto" className="mb-1 block text-xs font-semibold text-slate-300">
                  Nota para cocina (opcional)
                </label>
                <input
                  id="notas-cocina-sustituto"
                  type="text"
                  placeholder="Ej: término 3/4, prioridad inmediata"
                  value={notasCocina}
                  onChange={(e) => setNotasCocina(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            )}

            <div className="flex shrink-0 items-center gap-3">
              <div>
                <span className="block text-xs text-slate-400">Diferencia</span>
                <span
                  className={`font-mono text-sm font-bold ${
                    diferenciaSeleccionada === 0 ? 'text-slate-200' : diferenciaSeleccionada > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {diferenciaSeleccionada === 0
                    ? 'S/ 0.00'
                    : `${diferenciaSeleccionada > 0 ? '+' : '−'}S/ ${Math.abs(diferenciaSeleccionada).toFixed(2)}`}
                </span>
              </div>
              <div className="border-l border-slate-800 pl-3">
                <span className="block text-xs text-slate-400">Total del plato</span>
                <span className="font-mono text-sm font-bold text-amber-300">
                  {totalPlato !== undefined ? formatoSoles(totalPlato) : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5">
            <button
              type="button"
              onClick={onIrAnulacion}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-4 text-sm font-semibold text-red-300 transition-colors hover:border-red-400/60 hover:bg-red-950/50 hover:text-red-200"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              El cliente desiste: anular el plato
            </button>

            <button
              type="button"
              disabled={deshabilitarEnvio}
              onClick={handleConfirmar}
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-lg transition-all ${
                deshabilitarEnvio
                  ? 'cursor-not-allowed border border-slate-600 bg-slate-700/60 text-slate-400 shadow-none'
                  : 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-amber-950/40 hover:from-amber-400 hover:to-amber-500 active:scale-95'
              }`}
            >
              {procesandoEnvio ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Enviando a cocina…</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Confirmar y enviar a cocina</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
