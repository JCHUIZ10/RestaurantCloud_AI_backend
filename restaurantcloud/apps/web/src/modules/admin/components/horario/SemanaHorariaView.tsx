import React, { useState, useEffect } from 'react';
import { DiaHorarioDTO, TurnoHorarioDTO } from '@/types/admin';
import { Plus, Trash2, AlertCircle, Save, Copy, UtensilsCrossed, Sun, Timer, ChevronDown, LayoutTemplate, type LucideIcon } from 'lucide-react';
import { Button, IconButton, useToast } from '@/components/ui';
import { cn } from '@/shared/utils';
import { minutosAHora12 } from '@/shared/utils/hora12';

type Plantilla = 'restaurante_estandar' | 'solo_almuerzo' | 'corrido_continuo';

interface SemanaHorariaViewProps {
  dias: DiaHorarioDTO[];
  /** Devuelve true si el horario quedó guardado; false si queda pendiente de resolver reservas afectadas. */
  onGuardar: (dias: DiaHorarioDTO[]) => Promise<boolean>;
  onAplicarPlantilla?: (plantilla: Plantilla) => Promise<void>;
  guardando: boolean;
}

// `horas` debe describir lo que genera `generarDiasPlantilla`
const PLANTILLAS: Array<{ valor: Plantilla; icono: LucideIcon; titulo: string; horas: string[] }> = [
  {
    valor: 'restaurante_estandar',
    icono: UtensilsCrossed,
    titulo: 'Almuerzo y cena',
    horas: ['Lun a jue: 12:00 – 4:00 y 7:00 – 11:30 PM', 'Vie: cena hasta las 12:30 AM', 'Sáb: 12:00 PM – 12:30 AM corrido', 'Dom: 12:00 – 6:00 PM'],
  },
  { valor: 'solo_almuerzo', icono: Sun, titulo: 'Solo almuerzo', horas: ['Todos los días', '12:00 – 4:30 PM'] },
  { valor: 'corrido_continuo', icono: Timer, titulo: 'Horario corrido', horas: ['Todos los días, sin pausa', '12:00 – 11:00 PM'] },
];

const CLASE_CAMPO =
  'w-full min-h-tactil px-3 bg-white border border-tinta-300 rounded-lg text-base md:text-sm text-tinta-900 focus:outline-none focus:ring-2 focus:ring-aurea-copper/40 focus:border-aurea-copper';

const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Minutos del turno; si cierra de madrugada, el fin pasa de las 24 h. */
const tramo = (t: TurnoHorarioDTO) => {
  const desde = aMinutos(t.hora_inicio);
  const fin = aMinutos(t.hora_fin);
  return { desde, hasta: fin <= desde ? fin + 1440 : fin };
};

const tieneHoras = (t: TurnoHorarioDTO) => Boolean(t.hora_inicio && t.hora_fin);

const textoHoras = (t: TurnoHorarioDTO) =>
  tieneHoras(t) ? `${minutosAHora12(tramo(t).desde)} – ${minutosAHora12(tramo(t).hasta)}` : 'Sin horas';

const seCruzan = (a: TurnoHorarioDTO, b: TurnoHorarioDTO) =>
  Math.max(tramo(a).desde, tramo(b).desde) < Math.min(tramo(a).hasta, tramo(b).hasta);

const hayCruce = (turnos: TurnoHorarioDTO[]) => {
  const conHoras = turnos.filter(tieneHoras);
  return conHoras.some((a, i) => conHoras.slice(i + 1).some((b) => seCruzan(a, b)));
};

/** Reparte los turnos en carriles para que dos que se cruzan no queden uno encima del otro. */
const enCarriles = (turnos: TurnoHorarioDTO[]) => {
  const finDeCarril: number[] = [];
  return [...turnos]
    .sort((a, b) => tramo(a).desde - tramo(b).desde)
    .map((turno) => {
      const { desde, hasta } = tramo(turno);
      const libre = finDeCarril.findIndex((fin) => fin <= desde);
      const carril = libre === -1 ? finDeCarril.length : libre;
      finDeCarril[carril] = hasta;
      return { turno, carril, cruzado: turnos.some((otro) => otro !== turno && tieneHoras(otro) && seCruzan(turno, otro)) };
    });
};

const aHora24 = (minutos: number) =>
  `${String(Math.floor(minutos / 60) % 24).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/**
 * Horas para un turno nuevo sin pisar los existentes: la cena si está libre; si no, el primer hueco de al menos
 * una hora entre las 8:00 AM y la medianoche (hasta 3 h). Sin hueco, quedan vacías para que las escriba el usuario.
 */
const horasLibres = (turnos: TurnoHorarioDTO[]) => {
  const ocupados = turnos.filter(tieneHoras).map(tramo).sort((a, b) => a.desde - b.desde);
  if (ocupados.every((o) => o.hasta <= 1140 || o.desde >= 1410)) return { hora_inicio: '19:00', hora_fin: '23:30' };

  let cursor = 480;
  for (const { desde, hasta } of [...ocupados, { desde: 1440, hasta: 1440 }]) {
    const fin = Math.min(desde, 1440);
    if (fin - cursor >= 60) {
      return { hora_inicio: aHora24(Math.max(cursor, fin - 180)), hora_fin: aHora24(fin) };
    }
    cursor = Math.max(cursor, hasta);
  }
  return { hora_inicio: '', hora_fin: '' };
};

export const SemanaHorariaView: React.FC<SemanaHorariaViewProps> = ({
  dias,
  onGuardar,
  guardando,
}) => {
  const { mostrar } = useToast();
  const [diasLocales, setDiasLocales] = useState<DiaHorarioDTO[]>([]);
  const [hayCambios, setHayCambios] = useState(false);
  const [plantillasAbiertas, setPlantillasAbiertas] = useState(false);
  // En móvil cada día se muestra plegado; solo se edita uno a la vez
  const [diaAbierto, setDiaAbierto] = useState<number | null>(null);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);

  useEffect(() => {
    setDiasLocales(JSON.parse(JSON.stringify(dias)));
    setHayCambios(false);
    setErrorValidacion(null);
  }, [dias]);

  const calcularHorasTurno = (inicio: string, fin: string): number => {
    if (!inicio || !fin) return 0;
    const [hIni, mIni] = inicio.split(':').map(Number);
    const [hFin, mFin] = fin.split(':').map(Number);
    if (isNaN(hIni) || isNaN(mIni) || isNaN(hFin) || isNaN(mFin)) return 0;
    const minIni = hIni * 60 + mIni;
    const minFin = hFin * 60 + mFin;
    let diff = minFin - minIni;
    if (diff < 0) diff += 24 * 60; // Trasnochador
    return Math.round((diff / 60) * 10) / 10;
  };

  const calcularHorasDia = (dia: DiaHorarioDTO): number => {
    if (!dia.atiende || !dia.turnos) return 0;
    return dia.turnos.reduce((acc, t) => acc + calcularHorasTurno(t.hora_inicio, t.hora_fin), 0);
  };

  const calcularHorasTotales = (): number => {
    return Math.round(diasLocales.reduce((acc, d) => acc + calcularHorasDia(d), 0) * 10) / 10;
  };

  const handleToggleAtiende = (index: number) => {
    const copia = JSON.parse(JSON.stringify(diasLocales));
    copia[index].atiende = !copia[index].atiende;
    if (copia[index].atiende && (!copia[index].turnos || copia[index].turnos.length === 0)) {
      copia[index].turnos = [
        { id: `t-${index + 1}-1`, nombre_turno: 'Almuerzo', hora_inicio: '12:00', hora_fin: '16:00' },
        { id: `t-${index + 1}-2`, nombre_turno: 'Cena', hora_inicio: '19:00', hora_fin: '23:30' },
      ];
    }
    if (copia[index].atiende) setDiaAbierto(copia[index].dia_semana);
    setDiasLocales(copia);
    setHayCambios(true);
    setErrorValidacion(null);
  };

  const handleActualizarTurno = (
    diaIndex: number,
    turnoIndex: number,
    campo: keyof TurnoHorarioDTO,
    valor: string
  ) => {
    const copia = JSON.parse(JSON.stringify(diasLocales));
    copia[diaIndex].turnos[turnoIndex][campo] = valor;
    setDiasLocales(copia);
    setHayCambios(true);
    setErrorValidacion(null);
  };

  const handleAgregarTurno = (diaIndex: number) => {
    const copia = JSON.parse(JSON.stringify(diasLocales));
    const cant = copia[diaIndex].turnos.length;
    copia[diaIndex].turnos.push({
      id: `t-${diaIndex + 1}-${cant + 1}`,
      nombre_turno: cant === 1 ? 'Cena' : `Turno ${cant + 1}`,
      ...horasLibres(copia[diaIndex].turnos),
    });
    setDiasLocales(copia);
    setHayCambios(true);
    setErrorValidacion(null);
  };

  const handleEliminarTurno = (diaIndex: number, turnoIndex: number) => {
    const copia = JSON.parse(JSON.stringify(diasLocales));
    copia[diaIndex].turnos.splice(turnoIndex, 1);
    setDiasLocales(copia);
    setHayCambios(true);
    setErrorValidacion(null);
  };

  const generarDiasPlantilla = (plantilla: Plantilla): DiaHorarioDTO[] => {
    const nombresDias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    if (plantilla === 'restaurante_estandar') {
      return nombresDias.map((nombre, idx) => {
        const diaSemana = idx + 1;
        if (diaSemana <= 4) {
          // Lunes a Jueves
          return {
            dia_semana: diaSemana,
            nombre_dia: nombre,
            atiende: true,
            turnos: [
              { id: `t-${diaSemana}-1`, nombre_turno: 'Almuerzo', hora_inicio: '12:00', hora_fin: '16:00' },
              { id: `t-${diaSemana}-2`, nombre_turno: 'Cena', hora_inicio: '19:00', hora_fin: '23:30' },
            ],
          };
        } else if (diaSemana === 5) {
          // Viernes
          return {
            dia_semana: diaSemana,
            nombre_dia: nombre,
            atiende: true,
            turnos: [
              { id: `t-${diaSemana}-1`, nombre_turno: 'Almuerzo', hora_inicio: '12:00', hora_fin: '16:00' },
              { id: `t-${diaSemana}-2`, nombre_turno: 'Cena', hora_inicio: '19:00', hora_fin: '00:30' },
            ],
          };
        } else if (diaSemana === 6) {
          // Sábado
          return {
            dia_semana: diaSemana,
            nombre_dia: nombre,
            atiende: true,
            turnos: [
              { id: `t-${diaSemana}-1`, nombre_turno: 'Horario Continuo', hora_inicio: '12:00', hora_fin: '00:30' },
            ],
          };
        } else {
          // Domingo
          return {
            dia_semana: diaSemana,
            nombre_dia: nombre,
            atiende: true,
            turnos: [
              { id: `t-${diaSemana}-1`, nombre_turno: 'Almuerzo Familiar', hora_inicio: '12:00', hora_fin: '18:00' },
            ],
          };
        }
      });
    } else if (plantilla === 'solo_almuerzo') {
      return nombresDias.map((nombre, idx) => ({
        dia_semana: idx + 1,
        nombre_dia: nombre,
        atiende: true,
        turnos: [
          { id: `t-${idx + 1}-1`, nombre_turno: 'Almuerzo Ejecutivo', hora_inicio: '12:00', hora_fin: '16:30' },
        ],
      }));
    } else {
      // corrido_continuo
      return nombresDias.map((nombre, idx) => ({
        dia_semana: idx + 1,
        nombre_dia: nombre,
        atiende: true,
        turnos: [
          { id: `t-${idx + 1}-1`, nombre_turno: 'Turno Continuo', hora_inicio: '12:00', hora_fin: '23:00' },
        ],
      }));
    }
  };

  const handleAplicarPlantillaBorrador = (plantilla: Plantilla) => {
    setDiasLocales(generarDiasPlantilla(plantilla));
    setHayCambios(true);
    setErrorValidacion(null);
    mostrar('Plantilla cargada. Revisa los turnos y guarda para aplicarla.', 'info');
  };

  const handleCopiarLunesATodos = () => {
    if (diasLocales.length === 0) return;
    const lunes = diasLocales[0];
    if (!lunes || !lunes.atiende || !lunes.turnos || lunes.turnos.length === 0) {
      setErrorValidacion('Para copiar el lunes, primero ábrelo y configura al menos un turno.');
      return;
    }
    const copia = diasLocales.map((d, idx) => {
      if (idx === 0) return d;
      return {
        ...d,
        atiende: lunes.atiende,
        turnos: JSON.parse(JSON.stringify(lunes.turnos)),
      };
    });
    setDiasLocales(copia);
    setHayCambios(true);
    setErrorValidacion(null);
    mostrar('Horario del lunes copiado a toda la semana. Guarda para aplicarlo.', 'info');
  };

  const handleDescartar = () => {
    setDiasLocales(JSON.parse(JSON.stringify(dias)));
    setHayCambios(false);
    setErrorValidacion(null);
  };

  const handleGuardarSubmit = async () => {
    setErrorValidacion(null);

    // Validaciones de consistencia
    for (const d of diasLocales) {
      if (d.atiende) {
        if (!d.turnos || d.turnos.length === 0) {
          setDiaAbierto(d.dia_semana);
          setErrorValidacion(`${d.nombre_dia} está abierto pero no tiene turnos.`);
          return;
        }
        for (const t of d.turnos) {
          if (!t.hora_inicio || !t.hora_fin) {
            setDiaAbierto(d.dia_semana);
            setErrorValidacion(`Completa la hora de apertura y cierre de todos los turnos del ${d.nombre_dia.toLowerCase()}.`);
            return;
          }
          if (t.hora_inicio === t.hora_fin) {
            setDiaAbierto(d.dia_semana);
            setErrorValidacion(`El turno «${t.nombre_turno}» del ${d.nombre_dia.toLowerCase()} abre y cierra a la misma hora.`);
            return;
          }
        }
        if (hayCruce(d.turnos)) {
          setDiaAbierto(d.dia_semana);
          setErrorValidacion(`Hay turnos que se cruzan el ${d.nombre_dia.toLowerCase()}. Ajusta sus horas.`);
          return;
        }
      }
    }

    try {
      const guardado = await onGuardar(diasLocales);
      if (guardado) setHayCambios(false);
    } catch (err) {
      setErrorValidacion(err instanceof Error && err.message ? err.message : 'No se pudo guardar el horario.');
    }
  };

  const totalHoras = calcularHorasTotales();

  // Eje común a los siete días para poder compararlos de un vistazo
  const tramos = diasLocales.flatMap((d) => (d.atiende ? d.turnos.filter((t) => t.hora_inicio && t.hora_fin).map(tramo) : []));
  const ejeInicio = Math.floor(Math.min(660, ...tramos.map((t) => t.desde)) / 60) * 60;
  const ejeFin = Math.ceil(Math.max(1500, ...tramos.map((t) => t.hasta)) / 60) * 60;
  const posicion = (min: number) => `${((min - ejeInicio) / (ejeFin - ejeInicio)) * 100}%`;

  return (
    <div className="bg-white rounded-2xl border border-aurea-champagne/70 shadow-sm">
      {/* Total de la semana y copia del lunes */}
      <div className="px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <span className="font-serif font-bold text-2xl text-aurea-navy tabular-nums">{totalHoras} h</span>
          <span className="text-sm text-aurea-navy/70">de atención por semana</span>
        </p>
        <Button variant="outline" onClick={handleCopiarLunesATodos} className="w-full sm:w-auto">
          <Copy className="w-4 h-4" aria-hidden="true" />
          Copiar lunes a la semana
        </Button>
      </div>

      {/* Plantillas: plegadas para no restar espacio a la semana; cada una dice sus horas */}
      <div className="border-y border-aurea-champagne/70 bg-aurea-ivory">
        <button
          type="button"
          aria-expanded={plantillasAbiertas}
          aria-controls="plantillas-horario"
          onClick={() => setPlantillasAbiertas((abiertas) => !abiertas)}
          className="w-full min-h-tactil px-4 sm:px-6 py-2.5 flex items-center gap-3 text-left hover:bg-cobre-50 transition-colors"
        >
          <LayoutTemplate className="w-4 h-4 text-cobre-600 shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0 text-sm">
            <span className="font-bold text-aurea-navy">Cargar una plantilla</span>
            <span className="block sm:inline sm:ml-2 text-xs text-aurea-navy/70">
              Almuerzo y cena, solo almuerzo u horario corrido
            </span>
          </span>
          <ChevronDown
            className={cn('w-5 h-5 text-aurea-navy shrink-0 transition-transform', plantillasAbiertas && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
        <div id="plantillas-horario" hidden={!plantillasAbiertas} className="px-4 sm:px-6 pb-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2" role="group" aria-label="Plantillas rápidas">
              {PLANTILLAS.map(({ valor, icono: Icono, titulo, horas }) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => handleAplicarPlantillaBorrador(valor)}
                  className="p-3 rounded-xl border border-aurea-champagne bg-white text-left flex items-start gap-3 hover:border-aurea-copper hover:bg-cobre-50 hover:shadow-md transition-all"
                >
                  <span className="w-9 h-9 rounded-full bg-cobre-100 text-cobre-600 flex items-center justify-center shrink-0" aria-hidden="true">
                    <Icono className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-aurea-navy">{titulo}</span>
                    {horas.map((linea) => (
                      <span key={linea} className="block text-xs text-aurea-navy/70 tabular-nums">{linea}</span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
        </div>
      </div>

      {errorValidacion && (
        <p role="alert" className="mx-4 sm:mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          {errorValidacion}
        </p>
      )}

      <ul className="divide-y divide-aurea-champagne/50">
        {diasLocales.map((dia, diaIdx) => {
          const horasDia = Math.round(calcularHorasDia(dia) * 10) / 10;
          const turnosValidos = dia.turnos.filter(tieneHoras);
          const carriles = enCarriles(turnosValidos);
          const totalCarriles = Math.max(1, ...carriles.map((c) => c.carril + 1));
          const cruce = dia.atiende && hayCruce(dia.turnos);
          const abierto = diaAbierto === dia.dia_semana;
          // Un turno corto no tiene sitio para sus horas dentro de la barra: se escriben también debajo
          const listaVisible = cruce || turnosValidos.some((t) => tramo(t).hasta - tramo(t).desde < 150);

          return (
            <li key={dia.dia_semana} className={cn('px-4 sm:px-6 py-3 flex flex-col lg:flex-row gap-3 lg:gap-6', !dia.atiende && 'bg-aurea-ivory')}>
              <div className="lg:w-44 shrink-0 flex items-start gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={dia.atiende}
                  aria-label={`Abrir los ${dia.nombre_dia.toLowerCase()}`}
                  onClick={() => handleToggleAtiende(diaIdx)}
                  className="min-h-tactil min-w-tactil flex items-center justify-center rounded-xl shrink-0 order-last ml-auto lg:order-none lg:ml-0"
                >
                  <span className={cn('w-11 h-6 rounded-full transition-colors flex items-center', dia.atiende ? 'bg-emerald-600' : 'bg-tinta-300')}>
                    <span className={cn('w-4 h-4 rounded-full bg-white shadow-md transition-transform', dia.atiende ? 'translate-x-6' : 'translate-x-1')} />
                  </span>
                </button>
                <div className="min-h-tactil flex flex-col justify-center">
                  <span className="text-base font-bold leading-tight text-aurea-navy">{dia.nombre_dia}</span>
                  <span className="text-xs text-aurea-navy/70 tabular-nums">{dia.atiende ? `${horasDia} h` : 'Cerrado'}</span>
                </div>
              </div>

              {dia.atiende && (
                <button
                  type="button"
                  aria-expanded={abierto}
                  onClick={() => setDiaAbierto(abierto ? null : dia.dia_semana)}
                  className="md:hidden min-h-tactil flex items-center gap-2 text-left"
                >
                  <span className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
                    {!abierto &&
                      dia.turnos.map((t, i) => (
                        <span
                          key={t.id || i}
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-sm font-semibold tabular-nums',
                            carriles.some((c) => c.turno === t && c.cruzado) ? 'bg-red-700 text-white' : 'bg-aurea-navy text-aurea-champagne'
                          )}
                        >
                          {textoHoras(t)}
                        </span>
                      ))}
                    {!abierto && cruce && <span className="text-xs font-semibold text-red-700">Se cruzan</span>}
                  </span>
                  <span className="text-xs font-semibold text-aurea-navy/70">{abierto ? 'Listo' : 'Editar'}</span>
                  <ChevronDown
                    className={cn('w-5 h-5 shrink-0 text-aurea-navy transition-transform', abierto && 'rotate-180')}
                    aria-hidden="true"
                  />
                </button>
              )}

              {dia.atiende && (
                <div className={cn('flex-1 min-w-0 space-y-2', !abierto && 'hidden md:block')}>
                  {/* Línea del día en formato AM/PM; las horas que no caben en su tramo se ocultan enteras */}
                  <div
                    className="hidden md:block relative rounded-lg bg-aurea-champagne/25 overflow-hidden"
                    style={{ height: `${totalCarriles * 2 - 0.25}rem` }}
                    aria-hidden="true"
                  >
                    {carriles.map(({ turno: t, carril, cruzado }, i) => {
                      const { desde, hasta } = tramo(t);
                      const horas = `${minutosAHora12(desde)} – ${minutosAHora12(hasta)}`;
                      return (
                        <span
                          key={t.id || i}
                          title={horas}
                          className={cn(
                            'absolute h-7 rounded-lg text-xs font-semibold flex flex-wrap content-start justify-center overflow-hidden',
                            cruzado ? 'bg-red-700 text-white' : 'bg-aurea-navy text-aurea-champagne'
                          )}
                          style={{
                            top: `${carril * 2}rem`,
                            left: posicion(desde),
                            width: `${((hasta - desde) / (ejeFin - ejeInicio)) * 100}%`,
                          }}
                        >
                          <span className="h-7 w-px" />
                          <span className="hidden md:block h-7 leading-7 px-1 whitespace-nowrap">{horas}</span>
                        </span>
                      );
                    })}
                  </div>
                  <p className={cn('hidden md:block text-xs font-semibold text-aurea-navy/70', !listaVisible && 'md:sr-only')}>
                    {turnosValidos.map(textoHoras).join(' · ')}
                  </p>
                  {cruce && (
                    <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Hay turnos que se cruzan. Ajusta sus horas para poder guardar.
                    </p>
                  )}

                  <div className="grid grid-cols-1 2xl:grid-cols-2 gap-x-6 gap-y-2">
                    {dia.turnos.map((turno, turnoIdx) => {
                      const nombre = turno.nombre_turno || `${turnoIdx + 1}`;
                      const del = `del ${dia.nombre_dia.toLowerCase()}`;
                      return (
                        <div key={turno.id || turnoIdx} className="grid grid-cols-2 gap-2 rounded-xl border border-aurea-champagne overflow-hidden px-3 pb-3 md:flex md:items-center md:p-0 md:border-0 md:rounded-none md:overflow-visible">
                          <div className={cn('md:hidden col-span-2 -mx-3 pl-3 pr-1 flex items-center justify-between gap-2', tieneHoras(turno) && carriles.find((c) => c.turno === turno)?.cruzado ? 'bg-red-700 text-white' : 'bg-aurea-navy text-aurea-champagne')}>
                            <span className="min-h-tactil flex items-center text-base font-bold tabular-nums">
                              {textoHoras(turno)}
                            </span>
                            {dia.turnos.length > 1 && (
                              <button type="button" aria-label={`Quitar el turno ${nombre} ${del}`} onClick={() => handleEliminarTurno(diaIdx, turnoIdx)} className="min-h-tactil min-w-tactil flex items-center justify-center rounded-lg hover:bg-white/10">
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            aria-label={`Nombre del turno ${turnoIdx + 1} ${del}`}
                            value={turno.nombre_turno}
                            onChange={(e) => handleActualizarTurno(diaIdx, turnoIdx, 'nombre_turno', e.target.value)}
                            placeholder="Ej. Almuerzo"
                            className={cn(CLASE_CAMPO, 'col-span-2 md:flex-1 md:min-w-0 md:w-auto')}
                          />
                          <label className="min-w-0 md:contents">
                            <span className="md:hidden block mb-1 text-xs font-semibold text-aurea-navy/70">Abre</span>
                          <input
                            type="time"
                            aria-label={`Apertura de ${nombre} ${del}`}
                            value={turno.hora_inicio}
                            onChange={(e) => handleActualizarTurno(diaIdx, turnoIdx, 'hora_inicio', e.target.value)}
                            className={cn(CLASE_CAMPO, 'tabular-nums md:w-32 md:shrink-0')}
                          />
                          </label>
                          <label className="min-w-0 md:contents">
                            <span className="md:hidden block mb-1 text-xs font-semibold text-aurea-navy/70">Cierra</span>
                          <input
                            type="time"
                            aria-label={`Cierre de ${nombre} ${del}`}
                            value={turno.hora_fin}
                            onChange={(e) => handleActualizarTurno(diaIdx, turnoIdx, 'hora_fin', e.target.value)}
                            className={cn(CLASE_CAMPO, 'tabular-nums md:w-32 md:shrink-0')}
                          />
                          </label>
                          <span className="hidden md:flex w-11 shrink-0 items-center justify-center">
                            {dia.turnos.length > 1 && (
                              <IconButton
                                variant="danger"
                                icono={Trash2}
                                etiqueta={`Quitar el turno ${nombre} ${del}`}
                                onClick={() => handleEliminarTurno(diaIdx, turnoIdx)}
                              />
                            )}
                          </span>
                        </div>
                      );
                    })}
                    {dia.turnos.length < 3 && (
                      <button
                        type="button"
                        onClick={() => handleAgregarTurno(diaIdx)}
                        className="w-full sm:w-auto sm:justify-self-start min-h-tactil px-4 rounded-lg border border-dashed border-aurea-copper bg-cobre-50 text-sm font-semibold text-aurea-navy inline-flex items-center justify-center gap-2 hover:border-solid hover:bg-aurea-champagne/50 transition-colors"
                      >
                        <span className="w-5 h-5 rounded-full bg-aurea-copper text-aurea-navy flex items-center justify-center" aria-hidden="true">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                        Añadir turno
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Acciones siempre a la vista */}
      <div className="sticky bottom-0 px-4 sm:px-6 py-3 border-t border-aurea-champagne/70 bg-white/95 backdrop-blur-sm rounded-b-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="text-sm text-aurea-navy/70">{hayCambios ? 'Hay cambios sin guardar.' : 'No hay cambios pendientes.'}</p>
        <div className="flex flex-col-reverse sm:flex-row gap-2">
          {hayCambios && (
            <Button variant="outline" onClick={handleDescartar} disabled={guardando} className="w-full sm:w-auto">
              Descartar
            </Button>
          )}
          <Button onClick={handleGuardarSubmit} disabled={!hayCambios || guardando} loading={guardando} className="w-full sm:w-auto">
            <Save className="w-4 h-4" aria-hidden="true" />
            Guardar horario
          </Button>
        </div>
      </div>
    </div>
  );
};
