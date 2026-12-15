import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Armchair, CalendarDays, CalendarPlus, CalendarX2, Check, Clock, Minus, Plus, Users } from 'lucide-react';
import { Button, Modal, Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';
import { nombreDeMesas } from './estadosReserva';
import { Aviso, EmblemaModal, Seccion } from './piezasModalReserva';
import { SelectorMesasReserva } from './SelectorMesasReserva';
import { useSeleccionMesasReserva } from './useSeleccionMesasReserva';
import {
  CrearReservaRequestDTO,
  FranjaReservaDTO,
  JornadaReservaDTO,
  TurnoReserva,
} from '@/types/mozo';
import { mozoService } from '@/services/serviceAdapter';
import { formatearTelefonoPeru, extraerDigitosMovilPeru } from '@/shared/utils';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';
import { hoyLocalStr, sumarDiasStr } from '@/shared/utils/fechaLocal';

interface ModalNuevaReservaProps {
  abierto: boolean;
  /** Fecha que se está viendo en la bandeja (valor inicial del formulario). */
  fechaInicial: string;
  turnoInicial: TurnoReserva;
  /** Jornada en curso según el servidor (botón "Hoy" y fecha mínima). */
  fechaOperativa: string;
  maxDiasAnticipacion: number;
  onCerrar: () => void;
  /** Devuelve true si la reserva se registró; solo entonces se cierra el modal. */
  onConfirmar: (reserva: CrearReservaRequestDTO) => Promise<boolean>;
}

const ETIQUETA_TURNO: Record<TurnoReserva, string> = { almuerzo: 'Almuerzo', cena: 'Cena' };
const MARGEN_HORA_PASADA_MS = 5 * 60 * 1000;

/** Una franja ya pasada no se ofrece (el backend la rechazaría). */
const franjaVigente = (franja: FranjaReservaDTO): boolean =>
  new Date(franja.fecha_hora).getTime() >= Date.now() - MARGEN_HORA_PASADA_MS;

/** «mar 15 dic» */
const fechaCorta = (fecha: string): string =>
  new Date(`${fecha}T00:00:00`)
    .toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' })
    .replace(/[.,]/g, '');

const CAMPO =
  'w-full rounded-xl border border-cobre-300 bg-white px-3 text-base sm:text-sm font-normal text-aurea-navy placeholder:text-aurea-navy/45 focus:outline-none focus:ring-2 focus:ring-aurea-copper';

const OPCION = 'min-h-tactil rounded-xl border text-sm font-semibold transition-colors';
const opcion = (activa: boolean) =>
  cn(
    OPCION,
    activa
      ? 'bg-aurea-navy border-aurea-navy text-aurea-ivory'
      : 'bg-white border-aurea-champagne hover:bg-aurea-champagne/25'
  );

/** Dato de la franja de resumen; punteado mientras falta. */
const Dato: React.FC<{ icono: typeof Clock; falta?: boolean; children: React.ReactNode }> = ({
  icono: Icono,
  falta = false,
  children,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold whitespace-nowrap',
      falta ? 'border border-dashed border-cobre-300 text-aurea-navy/60' : 'bg-champan-100'
    )}
  >
    <Icono className="w-4 h-4 text-cobre-600" aria-hidden="true" />
    {children}
  </span>
);

export const ModalNuevaReserva: React.FC<ModalNuevaReservaProps> = ({
  abierto,
  fechaInicial,
  turnoInicial,
  fechaOperativa,
  maxDiasAnticipacion,
  onCerrar,
  onConfirmar,
}) => {
  // Paso 1: Fecha, franja y comensales
  const [fecha, setFecha] = useState(fechaInicial);
  const [franjaSeleccionada, setFranjaSeleccionada] = useState<FranjaReservaDTO | null>(null);
  const [numPersonas, setNumPersonas] = useState(2);
  const [jornada, setJornada] = useState<JornadaReservaDTO | null>(null);
  const [cargandoJornada, setCargandoJornada] = useState(false);

  // Paso 3: Datos del cliente
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);

  // Descarta respuestas de consultas que ya no corresponden a la selección actual
  const peticionJornadaRef = useRef(0);
  const errorRef = useRef<HTMLDivElement>(null);

  // El aviso está arriba del formulario: se acerca a la vista si el mozo estaba más abajo
  useEffect(() => {
    if (errorValidacion) errorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [errorValidacion]);

  const fechaMaxima = sumarDiasStr(hoyLocalStr(), maxDiasAnticipacion);
  const fechaManana = sumarDiasStr(fechaOperativa, 1);

  // Al abrir: formulario limpio en la fecha de la bandeja
  useEffect(() => {
    if (!abierto) return;
    setFecha(fechaInicial);
    setFranjaSeleccionada(null);
    setNumPersonas(2);
    setClienteNombre('');
    setClienteTelefono('');
    setNotas('');
    setErrorValidacion(null);
  }, [abierto, fechaInicial]);

  // Jornada (turnos, franjas, feriados y excepciones) de la fecha elegida
  useEffect(() => {
    if (!abierto || !fecha) return;
    const peticion = ++peticionJornadaRef.current;
    setCargandoJornada(true);
    setJornada(null);
    mozoService
      .obtenerPoliticasReserva(fecha)
      .then((res) => {
        if (peticion !== peticionJornadaRef.current) return;
        if (res.exito && res.datos) {
          setJornada(res.datos.jornada);
        } else {
          setErrorValidacion('No se pudo consultar el horario de atención de la fecha.');
        }
      })
      .catch((error) => {
        if (peticion !== peticionJornadaRef.current) return;
        setErrorValidacion(mensajeDeErrorApi(error, 'No se pudo consultar el horario de atención de la fecha.'));
      })
      .finally(() => {
        if (peticion === peticionJornadaRef.current) setCargandoJornada(false);
      });
  }, [abierto, fecha]);

  // Franjas vigentes por turno según el horario real
  const franjasPorTurno = useMemo(() => {
    const resultado: Record<TurnoReserva, FranjaReservaDTO[]> = { almuerzo: [], cena: [] };
    if (!jornada) return resultado;
    (Object.keys(resultado) as TurnoReserva[]).forEach((turno) => {
      resultado[turno] = (jornada.turnos[turno]?.franjas ?? []).filter(franjaVigente);
    });
    return resultado;
  }, [jornada]);

  // Mantener la franja elegida si sigue disponible; si no, proponer la primera del turno de la bandeja
  useEffect(() => {
    if (!jornada) return;
    const todas = [...franjasPorTurno.almuerzo, ...franjasPorTurno.cena];
    setFranjaSeleccionada((actual) => {
      if (actual && todas.some((f) => f.fecha_hora === actual.fecha_hora)) return actual;
      return franjasPorTurno[turnoInicial][0] ?? todas[0] ?? null;
    });
  }, [jornada, franjasPorTurno, turnoInicial]);

  // Mini-mapa de mesas (disponibilidad, selección y capacidad) para la franja y el aforo
  const seleccion = useSeleccionMesasReserva({
    activo: abierto,
    fecha: franjaSeleccionada ? franjaSeleccionada.fecha_hora.slice(0, 10) : null,
    hora: franjaSeleccionada?.hora ?? null,
    numPersonas,
    onError: setErrorValidacion,
  });
  const { seleccionIds: mesasSeleccionadasIds, bloqueoHorario } = seleccion;
  const { mesasElegidas, capacidadTotal, etiquetaMesas, capacidadSuficiente, unionValida } = seleccion;

  if (!abierto) return null;

  const handleConfirmarSubmit = async () => {
    setErrorValidacion(null);
    if (clienteNombre.trim().length < 3) {
      setErrorValidacion('Por favor ingresa el nombre completo del cliente (mínimo 3 caracteres).');
      return;
    }

    const digitosMovil = extraerDigitosMovilPeru(clienteTelefono);
    if (digitosMovil.length !== 9) {
      setErrorValidacion('Por favor ingresa un teléfono móvil de Perú válido (9 dígitos, ej. 987 654 321).');
      return;
    }
    if (!digitosMovil.startsWith('9')) {
      setErrorValidacion('El número celular debe iniciar con el dígito 9 (formato móvil Perú).');
      return;
    }

    if (!franjaSeleccionada) {
      setErrorValidacion('Selecciona una hora de llegada dentro del horario de atención.');
      return;
    }

    if (mesasSeleccionadasIds.length === 0) {
      setErrorValidacion('Debes seleccionar al menos una mesa.');
      return;
    }

    if (!capacidadSuficiente) {
      setErrorValidacion(
        `Las mesas elegidas suman ${capacidadTotal} lugares y la reserva es para ${numPersonas} personas. Agrega otra mesa para agrupar.`
      );
      return;
    }

    if (!unionValida) {
      setErrorValidacion('Hay una mesa que no permite unirse con otras. Elige una sola mesa o mesas que permitan unión.');
      return;
    }

    setGuardando(true);
    try {
      const ok = await onConfirmar({
        cliente_nombre: clienteNombre.trim(),
        // Formato formal del estándar de teléfono: "+51 987 654 321"
        cliente_telefono: `+51 ${formatearTelefonoPeru(digitosMovil)}`,
        // Hora local del local, sin desfase: el backend la interpreta en su zona horaria
        fecha_hora: franjaSeleccionada.fecha_hora,
        num_personas: numPersonas,
        mesa_ids: mesasSeleccionadasIds,
        notas: notas.trim() || undefined,
      });
      if (ok) onCerrar();
    } finally {
      setGuardando(false);
    }
  };


  // Teléfono según el estándar: 9 dígitos que empiezan con 9
  const digitosTelefono = extraerDigitosMovilPeru(clienteTelefono);
  const telefonoValido = digitosTelefono.length === 9 && digitosTelefono.startsWith('9');
  const telefonoNoEmpiezaCon9 = digitosTelefono.length > 0 && !digitosTelefono.startsWith('9');

  const diaCerrado = jornada !== null && !jornada.atiende;
  const sinFranjas =
    jornada !== null && jornada.atiende && franjasPorTurno.almuerzo.length === 0 && franjasPorTurno.cena.length === 0;
  const puedeConfirmar =
    !guardando &&
    !diaCerrado &&
    !bloqueoHorario &&
    franjaSeleccionada !== null &&
    mesasElegidas.length > 0 &&
    capacidadSuficiente &&
    unionValida;

  const hayMesa = mesasElegidas.length > 0;
  const nombreMesa = hayMesa ? nombreDeMesas(etiquetaMesas) : null;
  const prefijoFecha = fecha === fechaOperativa ? 'Hoy' : fecha === fechaManana ? 'Mañana' : null;
  const lugaresFaltantes = numPersonas - capacidadTotal;
  const pendiente =
    hayMesa && !capacidadSuficiente
      ? `Faltan ${lugaresFaltantes} ${lugaresFaltantes === 1 ? 'lugar' : 'lugares'}.`
      : hayMesa && !unionValida
        ? 'Una mesa no permite unión.'
        : null;

  const barra = (
    <div className="flex flex-wrap gap-1.5 bg-white px-4 py-2" aria-live="polite">
      <Dato icono={CalendarDays}>
        <span>
          {prefijoFecha}
          <span className={cn(prefijoFecha && 'hidden sm:inline')}>
            {prefijoFecha && ', '}
            {fechaCorta(fecha)}
          </span>
        </span>
      </Dato>
      <Dato icono={Clock} falta={!franjaSeleccionada}>
        {franjaSeleccionada?.hora ?? 'Hora'}
      </Dato>
      <Dato icono={Users}>
        <span>
          {numPersonas}
          <span className="sr-only sm:not-sr-only"> {numPersonas === 1 ? 'persona' : 'personas'}</span>
        </span>
      </Dato>
      <Dato icono={Armchair} falta={!nombreMesa}>
        {nombreMesa ?? 'Mesa'}
      </Dato>
    </div>
  );

  const botonFecha = (valor: string, etiqueta: string) => (
    <button
      type="button"
      onClick={() => setFecha(valor)}
      aria-pressed={fecha === valor}
      className={cn(opcion(fecha === valor), 'px-3')}
    >
      {etiqueta}
    </button>
  );

  const botonPersonas = (etiqueta: string, Icono: typeof Plus, valor: number) => (
    <button
      type="button"
      onClick={() => setNumPersonas(valor)}
      aria-label={etiqueta}
      className="min-h-tactil min-w-tactil grid place-items-center rounded-lg bg-champan-100 hover:bg-champan-200"
    >
      <Icono className="w-4 h-4" aria-hidden="true" />
    </button>
  );

  const horas = () => {
    if (cargandoJornada) {
      return (
        <div className="grid grid-cols-4 gap-1.5" role="status" aria-label="Consultando horario de atención">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      );
    }
    if (diaCerrado) {
      return (
        <Aviso tono="error" icono={CalendarX2} alerta>
          {jornada?.cerrado_por_excepcion
            ? `Local cerrado esta fecha: ${jornada.motivo_excepcion}`
            : 'El local no atiende en esta fecha según su horario semanal.'}
        </Aviso>
      );
    }
    if (sinFranjas) {
      return <Aviso icono={Clock}>Ya no quedan horas de llegada disponibles para esta fecha. Elige otro día.</Aviso>;
    }
    return (
      <>
        {jornada?.es_horario_especial && <Aviso>Horario especial: {jornada.motivo_excepcion}</Aviso>}
        {(Object.keys(ETIQUETA_TURNO) as TurnoReserva[]).map((turno) => {
          const datosTurno = jornada?.turnos[turno];
          const franjas = franjasPorTurno[turno];
          if (!datosTurno || franjas.length === 0) return null;
          return (
            <div key={turno}>
              <p className="mb-1 text-xs font-semibold text-aurea-navy/70">
                {ETIQUETA_TURNO[turno]} · {datosTurno.inicio} a {datosTurno.fin}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {franjas.map((franja) => {
                  const activa = franjaSeleccionada?.fecha_hora === franja.fecha_hora;
                  return (
                    <button
                      key={franja.fecha_hora}
                      type="button"
                      onClick={() => setFranjaSeleccionada(franja)}
                      aria-pressed={activa}
                      className={cn(opcion(activa), 'tabular-nums')}
                    >
                      {franja.hora}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </>
    );
  };

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      cerrable={!guardando}
      soloCierreExplicito
      etiqueta="Salón"
      titulo="Nueva reserva"
      emblema={<EmblemaModal icono={CalendarPlus} />}
      cabeceraMarina
      contraste
      tamano="xl"
      barra={barra}
      claseCuerpo="bg-aurea-ivory space-y-3 p-4 sm:px-4 sm:py-4"
      pie={
        <>
          <Button variant="outline" onClick={onCerrar} disabled={guardando} className="hidden sm:inline-flex sm:mr-auto">
            Cancelar
          </Button>
          {pendiente && <p className="text-center text-sm font-medium text-estado-alerta-800">{pendiente}</p>}
          <Button
            size="lg"
            onClick={handleConfirmarSubmit}
            loading={guardando}
            disabled={!puedeConfirmar}
            leftIcon={<Check className="w-4 h-4" aria-hidden="true" />}
          >
            {franjaSeleccionada && nombreMesa ? `Confirmar ${franjaSeleccionada.hora} · ${nombreMesa}` : 'Confirmar reserva'}
          </Button>
        </>
      }
    >
      {errorValidacion && (
        <div ref={errorRef}>
          <Aviso tono="error" alerta>
            {errorValidacion}
          </Aviso>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 md:items-start">
        <Seccion titulo="Cuándo y cuántos" paso={1}>
          <div className="flex gap-1.5">
            {botonFecha(fechaOperativa, 'Hoy')}
            {botonFecha(fechaManana, 'Mañana')}
            <input
              type="date"
              aria-label="Fecha de la reserva"
              value={fecha}
              min={fechaOperativa}
              max={fechaMaxima}
              onChange={(e) => e.target.value && setFecha(e.target.value)}
              className={cn(CAMPO, 'flex-1 min-w-0 min-h-tactil px-2 border-aurea-champagne')}
            />
          </div>

          <div className="flex items-center rounded-xl border border-aurea-champagne bg-white p-1">
            {botonPersonas('Quitar persona', Minus, Math.max(1, numPersonas - 1))}
            <p className="flex-1 text-center" aria-live="polite">
              <span className="font-serif font-bold text-2xl tabular-nums">{numPersonas}</span>{' '}
              <span className="text-sm">{numPersonas === 1 ? 'persona' : 'personas'}</span>
            </p>
            {botonPersonas('Agregar persona', Plus, Math.min(50, numPersonas + 1))}
          </div>

          {horas()}
        </Seccion>

        <Seccion titulo="Mesa" paso={2}>
          <SelectorMesasReserva
            seleccion={seleccion}
            numPersonas={numPersonas}
            hayHora={franjaSeleccionada !== null}
            cargandoHorario={cargandoJornada}
            textoSinHora={diaCerrado ? 'Elige una fecha con atención para ver las mesas.' : undefined}
          />
        </Seccion>
      </div>

      <Seccion titulo="Cliente" paso={3}>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 self-start text-sm font-semibold">
            Nombre del titular *
            <input
              type="text"
              value={clienteNombre}
              onChange={(e) => setClienteNombre(e.target.value)}
              placeholder="Ej. Familia Gómez"
              maxLength={100}
              required
              className={cn(CAMPO, 'min-h-12')}
            />
          </label>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-sm font-semibold">
              <label htmlFor="reserva-telefono">Celular (WhatsApp) *</label>
              {telefonoValido ? (
                <span className="inline-flex items-center gap-1 text-xs text-estado-ok-700">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Válido
                </span>
              ) : digitosTelefono.length > 0 ? (
                <span className="text-xs font-normal tabular-nums text-aurea-navy/70">{digitosTelefono.length}/9</span>
              ) : null}
            </div>

            {/* Estándar de teléfono: prefijo fijo no editable + dígitos con formato progresivo */}
            <div
              className={cn(
                'flex min-h-12 overflow-hidden rounded-xl border bg-white focus-within:ring-2',
                telefonoNoEmpiezaCon9
                  ? 'border-estado-error-500 focus-within:ring-estado-error-400'
                  : 'border-cobre-300 focus-within:ring-aurea-copper'
              )}
            >
              <span className="grid place-items-center bg-champan-100 px-3 text-sm font-semibold select-none">+51</span>
              <input
                id="reserva-telefono"
                type="tel"
                inputMode="numeric"
                required
                // Sin maxLength: el navegador recortaría el número pegado ("+51 987 654 321") antes de limpiarlo.
                // extraerDigitosMovilPeru ya limita a 9 dígitos.
                value={formatearTelefonoPeru(clienteTelefono)}
                onChange={(e) => {
                  // Solo los 9 dígitos locales (se descarta cualquier +51 escrito o pegado)
                  const digits = extraerDigitosMovilPeru(e.target.value);
                  const formatted = formatearTelefonoPeru(digits);
                  // Se guarda con el prefijo formal para el backend
                  setClienteTelefono(digits ? `+51 ${formatted}` : '');
                }}
                placeholder="987 654 321"
                aria-invalid={telefonoNoEmpiezaCon9 ? true : undefined}
                className="w-full min-w-0 bg-transparent px-3 text-base tabular-nums placeholder:text-aurea-navy/45 focus:outline-none"
              />
            </div>
            {telefonoNoEmpiezaCon9 && (
              <p className="text-xs font-semibold text-estado-error-700">Un móvil de Perú empieza con el dígito 9.</p>
            )}
          </div>

          <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">
            Notas (opcional)
            <textarea
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Silla alta, mesa tranquila…"
              maxLength={500}
              className={cn(CAMPO, 'py-2.5')}
            />
          </label>
        </div>
      </Seccion>
    </Modal>
  );
};
