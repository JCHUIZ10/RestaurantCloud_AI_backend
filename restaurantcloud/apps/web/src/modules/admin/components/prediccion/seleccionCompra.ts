import { useMemo, useState } from 'react';
import type { LineaReposicionDTO, PrediccionDTO } from '@/types/prediccion';
import { cantidadAComprar, leerCantidad, sugeridaVigente } from './utilidades';

/**
 * Lo que el administrador va eligiendo en «Planificar la semana» antes de preparar la compra.
 * Nada de esto se guarda en el servidor: las decisiones se envían juntas al registrar la compra.
 */
export interface SeleccionCompra {
  /** Insumos pendientes que entran en la compra */
  elegidas: string[];
  /** Cantidades escritas por el usuario, tal como las escribió */
  cantidades: Record<string, string>;
  /** Insumos que «no se necesitan esta semana» */
  descartadas: string[];
  /** ¿Se suma el margen de seguridad a lo pendiente? Si es `false`, se usa lo que calcula el servidor sin reserva. */
  conReserva: boolean;
}

export type ModoInicial = 'urgentes' | 'todas';

const PREFIJO = 'rc.seleccion-compra.';

/** Un insumo pendiente con algo que comprar es el único que se puede elegir. */
export const esElegible = (l: LineaReposicionDTO, conReserva = true): boolean => l.estado === 'pendiente' && sugeridaVigente(l, conReserva) > 0;

/** Selección de partida: los urgentes (o todos, al llegar directo a «Preparar la compra»). */
export function seleccionInicial(lineas: LineaReposicionDTO[], modo: ModoInicial): SeleccionCompra {
  const ids = lineas.filter((l) => esElegible(l) && (modo === 'todas' || l.prioridad === 'urgente')).map((l) => l.id);
  return { elegidas: ids, cantidades: {}, descartadas: [], conReserva: true };
}

export function leerSeleccionGuardada(clave: string): SeleccionCompra | null {
  try {
    const crudo = window.sessionStorage.getItem(PREFIJO + clave);
    if (!crudo) return null;
    const v = JSON.parse(crudo) as Partial<SeleccionCompra>;
    if (!Array.isArray(v.elegidas) || !Array.isArray(v.descartadas) || typeof v.cantidades !== 'object' || v.cantidades === null) return null;
    return { elegidas: v.elegidas, descartadas: v.descartadas, cantidades: v.cantidades, conReserva: v.conReserva !== false };
  } catch {
    return null;
  }
}

export function guardarSeleccion(clave: string, sel: SeleccionCompra): void {
  try {
    window.sessionStorage.setItem(PREFIJO + clave, JSON.stringify(sel));
  } catch {
    /* sin almacenamiento: la selección dura mientras la pantalla esté abierta */
  }
}

/** Cantidad que se compraría de una línea: lo decidido, lo escrito o lo sugerido. `null` si lo escrito no es un número. */
export function cantidadElegida(l: LineaReposicionDTO, sel: SeleccionCompra): number | null {
  if (l.estado === 'descartada') return 0;
  if (l.estado !== 'pendiente') return cantidadAComprar(l);
  if (sel.descartadas.includes(l.id)) return 0;
  const escrita = sel.cantidades[l.id];
  return escrita === undefined ? sugeridaVigente(l, sel.conReserva) : leerCantidad(escrita);
}

export const esInvalida = (l: LineaReposicionDTO, sel: SeleccionCompra): boolean => l.estado === 'pendiente' && cantidadElegida(l, sel) === null;

export const fueCambiada = (l: LineaReposicionDTO, sel: SeleccionCompra): boolean => {
  const c = cantidadElegida(l, sel);
  return l.estado === 'pendiente' && c !== null && c !== sugeridaVigente(l, sel.conReserva) && sel.cantidades[l.id] !== undefined;
};

/** Líneas que entran en la compra: las elegidas y las que ya se aceptaron antes. */
export function lineasEnCompra(lineas: LineaReposicionDTO[], sel: SeleccionCompra): LineaReposicionDTO[] {
  return lineas.filter((l) => {
    if (l.estado === 'descartada') return false;
    if (l.estado !== 'pendiente') return cantidadAComprar(l) > 0;
    return sel.elegidas.includes(l.id) && !sel.descartadas.includes(l.id) && (cantidadElegida(l, sel) ?? 1) > 0;
  });
}

export interface ResumenCompra {
  insumos: number;
  proveedores: number;
  costo: number;
  cambiadas: number;
  invalidas: number;
}

export function resumirCompra(lineas: LineaReposicionDTO[], sel: SeleccionCompra): ResumenCompra {
  const en = lineasEnCompra(lineas, sel);
  return {
    insumos: en.length,
    // Un insumo sin proveedor no suma un proveedor: no hay a quién comprarle
    proveedores: new Set(en.flatMap((l) => (l.proveedor ? [l.proveedor.id] : []))).size,
    costo: en.reduce((n, l) => n + (l.proveedor?.precio ?? 0) * (cantidadElegida(l, sel) ?? 0), 0),
    cambiadas: en.filter((l) => fueCambiada(l, sel)).length,
    invalidas: lineas.filter((l) => esInvalida(l, sel) && sel.elegidas.includes(l.id)).length,
  };
}

/** ¿Hizo el usuario algo que se perdería al recalcular? */
export function haTrabajado(lineas: LineaReposicionDTO[], sel: SeleccionCompra): boolean {
  const base = seleccionInicial(lineas, 'urgentes').elegidas;
  const igual = base.length === sel.elegidas.length && base.every((id) => sel.elegidas.includes(id));
  return !igual || Object.keys(sel.cantidades).length > 0 || sel.descartadas.length > 0;
}

export interface AccionesSeleccion {
  elegir: (ids: string[], on: boolean) => void;
  cambiarCantidad: (id: string, texto: string) => void;
  cambiarReserva: (conReserva: boolean) => void;
  descartar: (id: string) => void;
  deshacer: (id: string) => void;
}

/**
 * La selección de la semana vigente. Se conserva en la sesión del navegador (por semana calculada)
 * para que no se pierda al ir a «Preparar la compra» y volver.
 */
export function useSeleccionCompra(datos: PrediccionDTO | null, modo: ModoInicial) {
  const clave = datos ? `${modo}.${datos.creada_en}` : null;
  const claveGuardada = datos ? datos.creada_en : null;
  const base = useMemo(() => {
    if (!datos || !claveGuardada) return null;
    const guardada = leerSeleccionGuardada(claveGuardada);
    return { guardada: guardada !== null, sel: guardada ?? seleccionInicial(datos.reposicion, modo) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  const [cambio, setCambio] = useState<{ clave: string; sel: SeleccionCompra } | null>(null);
  const vacia: SeleccionCompra = { elegidas: [], cantidades: {}, descartadas: [], conReserva: true };
  const sel = cambio && cambio.clave === clave ? cambio.sel : (base?.sel ?? vacia);

  const aplicar = (f: (s: SeleccionCompra) => SeleccionCompra) => {
    if (!clave || !claveGuardada) return;
    const nueva = f(sel);
    setCambio({ clave, sel: nueva });
    guardarSeleccion(claveGuardada, nueva);
  };

  const acciones: AccionesSeleccion = {
    elegir: (ids, on) => aplicar((s) => ({ ...s, elegidas: on ? [...new Set([...s.elegidas, ...ids])] : s.elegidas.filter((id) => !ids.includes(id)) })),
    cambiarCantidad: (id, texto) => aplicar((s) => ({ ...s, cantidades: { ...s.cantidades, [id]: texto } })),
    cambiarReserva: (conReserva) => aplicar((s) => ({ ...s, conReserva })),
    descartar: (id) => aplicar((s) => ({ ...s, descartadas: [...new Set([...s.descartadas, id])] })),
    deshacer: (id) => aplicar((s) => ({ ...s, descartadas: s.descartadas.filter((x) => x !== id) })),
  };

  /** Deja guardada la selección tal como está (también la inicial) para que «Preparar la compra» la lea. */
  const confirmar = () => aplicar((s) => s);

  return { sel, acciones, confirmar, hayGuardada: base?.guardada ?? false };
}
