import React, { useEffect, useState } from 'react';
import { Clock, Eye, Lock, Pencil, Trash2 } from 'lucide-react';
import { EstadoVisualPromocion, PromocionAdminDTO } from '@/types/admin';
import { hoyServidorStr } from '@/shared/utils/fechaServidor';
import { cn } from '@/shared/utils';
import { DataTable, EstadoBadge, IconButton, Paginacion, Skeleton, type ColumnaTabla, type TonoEstado } from '@/components/ui';

interface PromocionesTablaProps {
  promociones: PromocionAdminDTO[];
  cargando: boolean;
  onVerRendimiento: (id: string) => void;
  onEditar: (promo: PromocionAdminDTO) => void;
  onEliminar: (id: string) => void;
  onToggleEstado: (id: string, nuevoEstado: boolean) => void;
}

const ESTADOS: Record<EstadoVisualPromocion, { texto: string; tono: TonoEstado }> = {
  vigente: { texto: 'Vigente', tono: 'ok' },
  programada: { texto: 'Programada', tono: 'info' },
  pausada: { texto: 'Pausada', tono: 'alerta' },
  vencida: { texto: 'Vencida', tono: 'neutro' },
  agotada: { texto: 'Agotada', tono: 'error' },
  agotada_hoy: { texto: 'Agotada hoy', tono: 'alerta' },
};

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const fechaCorta = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1]}`;

/** «Todos los días», «Lun a vie» o la lista de días, en vez de siete casillas diminutas */
const resumenDias = (dias: number[]) => {
  const orden = [...dias].sort((a, b) => a - b);
  if (orden.length === 7) return 'Todos los días';
  const seguidos = orden.every((d, i) => i === 0 || d === orden[i - 1] + 1);
  const texto =
    seguidos && orden.length > 2
      ? `${DIAS[orden[0] - 1]} a ${DIAS[orden[orden.length - 1] - 1]}`
      : orden.map((d) => DIAS[d - 1]).join(', ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const Nombre = ({ p }: { p: PromocionAdminDTO }) => (
  <div className="min-w-0">
    <p className="font-bold text-aurea-navy">{p.nombre}</p>
    <p className="text-xs text-aurea-navy/60 tabular-nums">{p.codigo}</p>
  </div>
);

const monto = (n: number) => (Number.isInteger(n) ? `S/ ${n}` : soles(n));

/** Valor del descuento y sus condiciones en dos filas alineadas */
const Descuento = ({ p }: { p: PromocionAdminDTO }) => (
  <div className="w-24">
    <p className="font-serif font-bold text-xl leading-tight text-cobre-700 whitespace-nowrap">
      {p.tipo_descuento === 'porcentaje' ? `${p.valor}%` : monto(p.valor)}
    </p>
    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-xs tabular-nums whitespace-nowrap">
      {p.monto_minimo_consumo > 0 ? (
        <>
          <dt className="text-aurea-navy/60">Mínimo</dt>
          <dd className="text-right font-semibold text-aurea-navy">{monto(p.monto_minimo_consumo)}</dd>
        </>
      ) : (
        <dt className="col-span-2 text-aurea-navy/60">Sin mínimo</dt>
      )}
      {p.tope_maximo_descuento ? (
        <>
          <dt className="text-aurea-navy/60">Tope</dt>
          <dd className="text-right font-semibold text-aurea-navy">{monto(p.tope_maximo_descuento)}</dd>
        </>
      ) : null}
    </dl>
  </div>
);

const LETRAS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

/** Los siete días siempre a la vista: rellenos los que aplica la promoción */
const Semana = ({ dias }: { dias: number[] }) => (
  <div role="img" aria-label={resumenDias(dias)} title={resumenDias(dias)} className="flex gap-0.5 my-1">
    {LETRAS.map((letra, i) => (
      <span
        key={letra}
        aria-hidden="true"
        className={cn(
          'w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0',
          dias.includes(i + 1) ? 'bg-aurea-navy text-aurea-champagne' : 'border border-aurea-champagne text-aurea-navy/40'
        )}
      >
        {letra}
      </span>
    ))}
  </div>
);

const Vigencia = ({ p }: { p: PromocionAdminDTO }) => (
  <div>
    <p className="font-semibold text-aurea-navy whitespace-nowrap">
      {fechaCorta(p.fecha_inicio)} – {fechaCorta(p.fecha_fin)}
    </p>
    <Semana dias={p.dias_semana} />
    {p.hora_inicio && p.hora_fin && (
      <p className="text-xs text-cobre-700 font-semibold flex items-center gap-1 whitespace-nowrap">
        <Clock className="w-3 h-3" aria-hidden="true" />
        {p.hora_inicio} – {p.hora_fin}
      </p>
    )}
  </div>
);

const Uso = ({ p }: { p: PromocionAdminDTO }) => {
  const diario = p.tipo_limite_usos === 'diario';
  const usados = diario ? p.usos_hoy : p.usos_actuales;
  const lleno = p.limite_usos ? Math.min(100, (usados / p.limite_usos) * 100) : 0;
  return (
    <div className="min-w-[9rem]">
      <p className="text-sm text-aurea-navy tabular-nums">
        <strong>{p.limite_usos ? `${usados} de ${p.limite_usos}` : usados}</strong>{' '}
        {p.limite_usos ? (diario ? 'hoy' : 'usos') : usados === 1 ? 'cuenta' : 'cuentas'}
      </p>
      {p.limite_usos ? (
        <div className="my-1 h-1.5 rounded-full bg-aurea-champagne/40 overflow-hidden" aria-hidden="true">
          <div className={cn('h-full rounded-full', lleno >= 100 ? 'bg-estado-error-500' : 'bg-aurea-copper')} style={{ width: `${lleno}%` }} />
        </div>
      ) : null}
      <p className="text-xs text-aurea-navy/60 whitespace-nowrap">{soles(p.total_descontado)} descontados</p>
    </div>
  );
};

export const PromocionesTabla: React.FC<PromocionesTablaProps> = ({
  promociones,
  cargando,
  onVerRendimiento,
  onEditar,
  onEliminar,
  onToggleEstado,
}) => {
  const [pagina, setPagina] = useState(1);
  const [limite, setLimite] = useState(10);
  useEffect(() => setPagina(1), [promociones.length]);

  if (cargando) {
    return (
      <div className="bg-white rounded-2xl p-4 border border-aurea-champagne/70 shadow-sm space-y-3" aria-busy="true" aria-label="Cargando promociones">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
    );
  }

  const hoy = hoyServidorStr();
  const filas = promociones.slice((pagina - 1) * limite, pagina * limite);

  const Estado = ({ p }: { p: PromocionAdminDTO }) => {
    const vencida = hoy > p.fecha_fin;
    const sinCupo = p.tipo_limite_usos === 'global' && p.limite_usos != null && p.usos_actuales >= p.limite_usos;
    const bloqueada = !p.activa && (vencida || sinCupo);
    const { texto, tono } = ESTADOS[p.estado_visual] ?? ESTADOS.vencida;
    const ayuda = p.activa
      ? 'Pausar en caja'
      : vencida
        ? `No se puede reactivar: venció el ${fechaCorta(p.fecha_fin)}. Cambia la fecha de fin.`
        : sinCupo
          ? 'No se puede reactivar: se agotó el cupo. Amplíalo primero.'
          : 'Reactivar en caja';
    return (
      <div className="flex flex-col items-start whitespace-nowrap 2xl:flex-row 2xl:items-center 2xl:gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={p.activa}
          aria-label={`Disponible en caja: ${p.nombre}`}
          title={ayuda}
          disabled={bloqueada}
          onClick={() => onToggleEstado(p.id, !p.activa)}
          className="inline-flex items-center min-h-tactil shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span className={cn('relative inline-block w-11 h-6 rounded-full transition-colors', p.activa ? 'bg-estado-ok-600' : 'bg-tinta-300')}>
            <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', p.activa && 'translate-x-5')} />
          </span>
        </button>
        <EstadoBadge tono={tono}>{texto}</EstadoBadge>
      </div>
    );
  };

  const acciones = (p: PromocionAdminDTO) => (
    <div className="flex items-center justify-end">
      <IconButton etiqueta="Ver rendimiento" icono={Eye} onClick={() => onVerRendimiento(p.id)} />
      <IconButton etiqueta="Editar promoción" icono={Pencil} onClick={() => onEditar(p)} />
      {p.usos_actuales > 0 ? (
        <IconButton etiqueta="No se puede eliminar: ya se usó en comprobantes. Puedes pausarla." icono={Lock} disabled />
      ) : (
        <IconButton etiqueta="Eliminar promoción" icono={Trash2} variant="danger" onClick={() => onEliminar(p.id)} />
      )}
    </div>
  );

  const columnas: ColumnaTabla<PromocionAdminDTO>[] = [
    { id: 'promo', cabecera: 'Promoción', celda: (p) => <Nombre p={p} /> },
    { id: 'descuento', cabecera: 'Descuento', celda: (p) => <Descuento p={p} /> },
    { id: 'vigencia', cabecera: 'Cuándo', celda: (p) => <Vigencia p={p} /> },
    { id: 'uso', cabecera: 'Uso', celda: (p) => <Uso p={p} /> },
    { id: 'estado', cabecera: 'En caja', celda: (p) => <Estado p={p} /> },
    { id: 'acciones', cabecera: <span className="sr-only">Acciones</span>, alinear: 'derecha', celda: acciones },
  ];

  // Menos aire entre columnas en portátiles para que la tabla quepa sin desplazarse
  const compactas = columnas.map((c) => ({ ...c, className: 'max-2xl:px-2.5 max-2xl:first:pl-4 max-2xl:last:pr-3' }));

  return (
    <div className="bg-white rounded-2xl border border-aurea-champagne/70 shadow-sm overflow-hidden">
      {promociones.length === 0 ? (
        <p className="py-12 px-4 text-center text-sm text-aurea-navy/60">No hay promociones con estos filtros.</p>
      ) : (
        <>
          <div className="hidden xl:block overflow-x-auto">
            <DataTable etiqueta="Promociones" filas={filas} columnas={compactas} claveFila={(p) => p.id} />
          </div>
          <ul aria-label="Promociones" className="xl:hidden grid md:grid-cols-2 gap-3 p-3 bg-aurea-ivory/40">
            {filas.map((p) => (
              <li key={p.id} className="rounded-xl border border-aurea-champagne/70 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Nombre p={p} />
                  <Estado p={p} />
                </div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <Descuento p={p} />
                  <Vigencia p={p} />
                </div>
                <div className="flex items-end justify-between gap-3 border-t border-aurea-champagne/40 pt-3">
                  <Uso p={p} />
                  {acciones(p)}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="px-4 py-2.5 border-t border-aurea-champagne/40 bg-aurea-champagne/15 flex items-center gap-2 text-xs text-aurea-navy/70">
        <Lock className="w-3.5 h-3.5 text-cobre-700 shrink-0" aria-hidden="true" />
        Las promociones ya usadas en comprobantes no se pueden eliminar; sí pausar.
      </p>
      <div className="border-t border-aurea-champagne/40">
        <Paginacion
          pagina={pagina}
          totalPaginas={Math.max(1, Math.ceil(promociones.length / limite))}
          totalRegistros={promociones.length}
          limite={limite}
          onCambiarPagina={setPagina}
          onCambiarLimite={(n) => {
            setLimite(n);
            setPagina(1);
          }}
          unidad="promociones"
        />
      </div>
    </div>
  );
};
export default PromocionesTabla;
