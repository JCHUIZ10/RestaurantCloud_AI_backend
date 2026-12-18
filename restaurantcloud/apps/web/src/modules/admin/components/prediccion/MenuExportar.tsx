import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, FileSpreadsheet, FileText, Info, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui';
import { prediccionService } from '@/services/serviceAdapter';
import { guardarBlobComoArchivo } from '@/services/api/client';
import type { LineaAExportar } from '@/services/api/realPrediccionService';
import { cn } from '@/shared/utils';

type Formato = 'xlsx' | 'pdf';

interface MenuExportarProps {
  /** Cuántos insumos trae el archivo */
  total: number;
  /** Si se da, el archivo trae solo estas líneas con estas cantidades; si no, toda la lista sugerida */
  lineas?: LineaAExportar[];
  /** Qué trae el archivo, dicho en palabras simples; se muestra al pie del menú */
  nota: string;
  /** Muestra siempre el texto «Exportar» (en móvil, si no, solo el icono) */
  siempreConTexto?: boolean;
  deshabilitado?: boolean;
  /** Avisa a la página mientras se prepara el archivo, para bloquear otras acciones */
  onOcupado?: (ocupado: boolean) => void;
}

const OPCIONES: { formato: Formato; titulo: string; extension: string; descripcion: string; icono: React.ElementType; clase: string }[] = [
  { formato: 'xlsx', titulo: 'Excel', extension: '(.xlsx)', descripcion: 'Hoja de cálculo para editar', icono: FileSpreadsheet, clase: 'bg-estado-ok-100 text-estado-ok-700' },
  { formato: 'pdf', titulo: 'PDF', extension: '(.pdf)', descripcion: 'Documento listo para imprimir', icono: FileText, clase: 'bg-estado-error-100 text-estado-error-700' },
];

/** Botón «Exportar» con un menú flotante para elegir Excel o PDF de la lista completa sugerida. */
export const MenuExportar: React.FC<MenuExportarProps> = ({ total, lineas, nota, siempreConTexto = false, deshabilitado = false, onOcupado }) => {
  const { mostrar } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [preparando, setPreparando] = useState<Formato | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const idMenu = useId();
  const ocupado = preparando !== null;

  // Se cierra con Esc (devolviendo el foco al botón) o al hacer clic fuera
  useEffect(() => {
    if (!abierto) return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    const alHacerClic = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('keydown', alPulsar);
    document.addEventListener('mousedown', alHacerClic);
    return () => {
      document.removeEventListener('keydown', alPulsar);
      document.removeEventListener('mousedown', alHacerClic);
    };
  }, [abierto]);

  const abrir = () => {
    setAbierto(true);
    requestAnimationFrame(() => items.current[0]?.focus());
  };

  const moverFoco = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const n = OPCIONES.length;
    items.current[(i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n]?.focus();
  };

  const descargar = async (formato: Formato) => {
    if (ocupado) return;
    setPreparando(formato);
    onOcupado?.(true);
    try {
      const res = await prediccionService.exportar(formato, lineas);
      if (res.exito) {
        guardarBlobComoArchivo(res.archivo.blob, res.archivo.nombre);
        setAbierto(false);
      } else {
        mostrar(res.mensaje, 'error');
      }
    } catch {
      mostrar(`No pudimos preparar el ${formato === 'xlsx' ? 'Excel' : 'PDF'}. Revisa tu conexión e inténtalo de nuevo. Tu lista no cambió.`, 'error');
    } finally {
      setPreparando(null);
      onOcupado?.(false);
    }
  };

  return (
    <div ref={raiz} className={cn('relative', abierto && 'z-30')}>
      <button
        ref={boton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        aria-label="Exportar"
        disabled={deshabilitado}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        className={cn(
          'inline-flex items-center justify-center gap-2 min-h-tactil min-w-tactil rounded-xl border bg-white text-sm font-semibold text-aurea-navy shadow-sm',
          'px-2.5',
          siempreConTexto ? 'px-4' : 'sm:px-4',
          'hover:bg-aurea-champagne/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper focus-visible:ring-offset-2',
          'disabled:opacity-60 disabled:pointer-events-none',
          abierto ? 'border-aurea-navy ring-2 ring-aurea-copper/40' : 'border-aurea-copper/50'
        )}
      >
        {ocupado ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
        <span className={siempreConTexto ? '' : 'hidden sm:inline'}>{ocupado ? 'Preparando…' : 'Exportar'}</span>
        {abierto ? <ChevronUp className="w-4 h-4 text-aurea-navy/60" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 text-aurea-navy/60" aria-hidden="true" />}
      </button>

      {abierto && (
        <div
          id={idMenu}
          role="menu"
          aria-label="Exportar la lista"
          className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-30 w-[calc(100vw-2rem)] max-w-80 rounded-2xl border border-aurea-champagne/70 bg-white shadow-xl p-1.5"
        >
          <p className="px-2.5 pt-2 pb-1.5 text-xs font-semibold text-aurea-navy/70">
            {lineas ? 'Descargar lo que estás viendo' : 'Descargar la lista completa'} · {total} {total === 1 ? 'insumo' : 'insumos'}
          </p>
          {OPCIONES.map(({ formato, titulo, extension, descripcion, icono: Icono, clase }, i) => {
            const esta = preparando === formato;
            const bloqueada = ocupado && !esta;
            return (
              <button
                key={formato}
                ref={(el) => {
                  items.current[i] = el;
                }}
                type="button"
                role="menuitem"
                aria-disabled={bloqueada || undefined}
                onClick={() => void descargar(formato)}
                onKeyDown={(e) => moverFoco(e, i)}
                className={cn(
                  'w-full min-h-14 px-2.5 py-2 rounded-xl flex items-center gap-3 text-left text-aurea-navy',
                  'hover:bg-aurea-champagne/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper',
                  bloqueada && 'opacity-50 pointer-events-none',
                  esta && 'bg-aurea-champagne/30'
                )}
              >
                <span className={cn('w-10 h-10 rounded-xl grid place-items-center shrink-0', clase)} aria-hidden="true">
                  {esta ? <Loader2 className="w-5 h-5 motion-safe:animate-spin" /> : <Icono className="w-5 h-5" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {titulo} <span className="font-normal text-aurea-navy/60">{extension}</span>
                  </span>
                  <span className="block text-xs text-aurea-navy/70">{esta ? 'Preparando el archivo…' : descripcion}</span>
                </span>
              </button>
            );
          })}
          <p className="mx-1 mt-1 mb-0.5 flex items-start gap-2 rounded-xl bg-aurea-ivory border border-aurea-champagne/60 px-3 py-2 text-xs text-aurea-navy/80">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-cobre-700" aria-hidden="true" />
            <span>{nota}</span>
          </p>
        </div>
      )}
    </div>
  );
};
