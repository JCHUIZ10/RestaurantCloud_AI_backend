import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw, SearchX, ShieldCheck, TrendingUp, UtensilsCrossed } from 'lucide-react';
import { Button, EstadoError, EstadoVacio, ModalConfirmacion, PageHeader, Skeleton, useToast } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';
import type { CoberturaDias, LineaReposicionDTO, PrioridadReposicion } from '@/types/prediccion';
import {
  AvisosPrediccion,
  BarraCompra,
  BuscadorInsumos,
  CalculandoPrediccion,
  CintaSemana,
  ComoSeCalcula,
  GrupoPrioridad,
  IndicadorNivel,
  InterruptorReserva,
  KpisSemana,
  MenuExportar,
  NotaPrecios,
  PrimeraVezPrediccion,
  SelectorCobertura,
  SinPlanPrediccion,
  coincideConBusqueda,
  costoDeLaReserva,
  haTrabajado,
  resumirCompra,
  totalesSinReserva,
  useSeleccionCompra,
  useUltimaPrediccion,
} from '../components/prediccion';

const PRIORIDADES: PrioridadReposicion[] = ['urgente', 'pronto', 'cubierto'];

/** Planificar la semana: cuánto se va a vender y qué conviene comprar para no quedarse sin nada. */
export const AdminPlanificarSemanaPage: React.FC = () => {
  const { estado, datos, error, calculando, calcular, recargar } = useUltimaPrediccion();
  const { mostrar } = useToast();
  const navigate = useNavigate();
  const { sel, acciones, confirmar } = useSeleccionCompra(datos, 'urgentes');
  // Lo que el usuario acaba de elegir, mientras se calcula; después manda lo que trae la semana calculada
  const [elegida, setElegida] = useState<CoberturaDias | null>(null);
  const [porConfirmar, setPorConfirmar] = useState<CoberturaDias | null>(null);
  const cobertura = elegida ?? datos?.cobertura_dias ?? 3;
  const [busqueda, setBusqueda] = useState('');

  const calcularSemana = async (n: CoberturaDias) => {
    setPorConfirmar(null);
    setElegida(n);
    const r = await calcular(n);
    setElegida(null);
    if (!r.exito) mostrar(r.mensaje ?? 'No se pudo calcular la semana.', 'error');
  };

  /** Recalcular borra lo elegido: si ya hay trabajo hecho, se pide confirmación. */
  const pedirCalculo = (n: CoberturaDias) => {
    if (datos && haTrabajado(datos.reposicion, sel)) setPorConfirmar(n);
    else void calcularSemana(n);
  };

  const porPrioridad = useMemo(() => {
    const grupos: Record<PrioridadReposicion, LineaReposicionDTO[]> = { urgente: [], pronto: [], cubierto: [] };
    for (const l of datos?.reposicion ?? []) grupos[l.prioridad].push(l);
    return grupos;
  }, [datos]);

  const resumen = useMemo(() => resumirCompra(datos?.reposicion ?? [], sel), [datos, sel]);
  const diferenciaReserva = useMemo(() => costoDeLaReserva(datos?.reposicion ?? []), [datos]);
  // Con la reserva apagada, los totales del servidor ya no sirven: se recalculan con lo que no la incluye
  const totales = useMemo(() => {
    if (!datos) return null;
    return sel.conReserva ? datos.totales : { ...datos.totales, ...totalesSinReserva(datos.reposicion) };
  }, [datos, sel.conReserva]);
  const visibles = (datos?.reposicion ?? []).filter((l) => coincideConBusqueda(l.insumo, busqueda)).length;
  const elegidosFuera = busqueda.trim() === '' ? 0 : (datos?.reposicion ?? []).filter((l) => sel.elegidas.includes(l.id) && !coincideConBusqueda(l.insumo, busqueda)).length;

  const preparar = () => {
    confirmar();
    navigate(ROUTES.ADMIN_PREPARAR_COMPRA);
  };

  const cabecera = (
    <PageHeader
      titulo="Planificar la semana"
      icono={TrendingUp}
      descripcion="Cuánto vas a vender y qué te conviene comprar para no quedarte sin nada."
      acciones={
        estado === 'ok' ? (
          <>
            <Link
              to={ROUTES.ADMIN_PLATOS_SEMANA}
              className="inline-flex items-center justify-center gap-2 min-h-tactil px-4 rounded-xl border border-aurea-copper/50 bg-white text-sm font-semibold text-aurea-navy hover:bg-aurea-champagne/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper focus-visible:ring-offset-2"
            >
              <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
              Ver platos de la semana
            </Link>
            <Button variant="outline" onClick={() => pedirCalculo(cobertura)} loading={calculando} leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}>
              Recalcular
            </Button>
            <MenuExportar
              total={datos?.reposicion.length ?? 0}
              nota="Es la lista que sugiere el sistema, sin tus cantidades cambiadas ni tus descartes. No se guarda nada."
              deshabilitado={calculando || (datos?.reposicion.length ?? 0) === 0}
            />
          </>
        ) : undefined
      }
    />
  );

  if (estado === 'cargando') {
    return (
      <div className="space-y-6">
        {cabecera}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
        <Skeleton className="h-44" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (estado === 'sin_plan') {
    return (
      <div className="space-y-6">
        {cabecera}
        <SinPlanPrediccion />
      </div>
    );
  }

  if (estado === 'error') {
    return (
      <div className="space-y-6">
        {cabecera}
        <EstadoError
          titulo="La predicción no está disponible ahora"
          mensaje={error ?? 'No se pudo cargar la predicción.'}
          onReintentar={() => recargar()}
        />
      </div>
    );
  }

  if (estado === 'vacio' || datos === null) {
    return (
      <div className="space-y-6">
        {cabecera}
        {calculando ? <CalculandoPrediccion /> : <PrimeraVezPrediccion onCalcular={() => calcularSemana(3)} calculando={calculando} />}
      </div>
    );
  }

  return (
    <div className="space-y-6 -mb-4 sm:-mb-6 lg:-mb-8" aria-busy={calculando}>
      {cabecera}

      {/* La barra de avance solo se necesita mientras la predicción aún está madurando */}
      {datos.nivel < 3 && <IndicadorNivel nivel={datos.nivel} progreso={datos.progreso} confianza={datos.confianza} />}

      {calculando ? (
        <CalculandoPrediccion />
      ) : (
        <>
          <AvisosPrediccion datos={datos} onReintentar={() => calcularSemana(cobertura)} reintentando={calculando} />

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-stretch">
            {datos.pronostico ? (
              <SelectorCobertura valor={cobertura} onChange={pedirCalculo} fechaInicio={datos.pronostico.fecha_inicio} deshabilitado={calculando} />
            ) : null}
            {totales && <KpisSemana totales={totales} sinReserva={!sel.conReserva} />}
          </div>

          {datos.pronostico && <CintaSemana pronostico={datos.pronostico} cobertura={cobertura} />}

          {datos.reposicion.length === 0 ? (
            <EstadoVacio
              icono={ShieldCheck}
              titulo="No hay nada que reponer por ahora"
              descripcion="Cuando vendas y registres recetas, aquí verás qué insumos conviene comprar. Los que estén por debajo de tu mínimo aparecerán primero."
            />
          ) : (
            <section aria-labelledby="titulo-que-comprar" className="space-y-3">
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 px-1">
                <div>
                  <h2 id="titulo-que-comprar" className="font-serif font-bold text-xl text-aurea-navy">Qué comprar</h2>
                  <p className="text-sm text-aurea-navy/70 max-w-xl">Esto es una recomendación: tú decides qué comprar y cuánto. Nada se guarda hasta que registres la compra.</p>
                </div>
                <InterruptorReserva conReserva={sel.conReserva} onCambiar={acciones.cambiarReserva} diferencia={diferenciaReserva} />
              </div>
              <NotaPrecios />
              <BuscadorInsumos valor={busqueda} onCambiar={setBusqueda} visibles={visibles} total={datos.reposicion.length} elegidosFuera={elegidosFuera} />
              {busqueda.trim() !== '' && visibles === 0 ? (
                <EstadoVacio
                  icono={SearchX}
                  titulo={`No encontramos «${busqueda.trim()}»`}
                  descripcion={`Revisa cómo está escrito o prueba con otra parte del nombre. Buscamos entre los ${datos.reposicion.length} insumos de esta semana.`}
                  accion={<Button variant="outline" onClick={() => setBusqueda('')}>Borrar búsqueda</Button>}
                />
              ) : (
                PRIORIDADES.map((p) => (
                  <GrupoPrioridad key={p} prioridad={p} lineas={porPrioridad[p]} cobertura={cobertura} seleccion={sel} acciones={acciones} busqueda={busqueda} />
                ))
              )}
            </section>
          )}

          <ComoSeCalcula />

          {datos.reposicion.length > 0 && <BarraCompra resumen={resumen} cobertura={cobertura} onPreparar={preparar} />}
        </>
      )}

      <ModalConfirmacion
        abierto={porConfirmar !== null}
        onCerrar={() => setPorConfirmar(null)}
        onConfirmar={() => porConfirmar !== null && calcularSemana(porConfirmar)}
        titulo={porConfirmar !== null && porConfirmar !== datos.cobertura_dias ? `¿Cambiar a ${porConfirmar} días?` : '¿Recalcular la semana?'}
        tono="alerta"
        textoConfirmar={porConfirmar !== null && porConfirmar !== datos.cobertura_dias ? `Cambiar a ${porConfirmar} días` : 'Recalcular'}
        mensaje={
          <div className="space-y-2">
            <p>
              Tienes <strong className="text-aurea-navy">{resumen.insumos} {resumen.insumos === 1 ? 'insumo elegido' : 'insumos elegidos'}</strong>
              {resumen.cambiadas > 0 && (
                <> y <strong className="text-aurea-navy">{resumen.cambiadas} {resumen.cambiadas === 1 ? 'cantidad cambiada' : 'cantidades cambiadas'}</strong></>
              )}
              .
            </p>
            <p>Al recalcular la semana las cantidades sugeridas cambian y tendrás que volver a elegir.</p>
          </div>
        }
      />
    </div>
  );
};

