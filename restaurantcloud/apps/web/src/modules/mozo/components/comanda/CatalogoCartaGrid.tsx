import React, { useState, useMemo } from 'react';
import { Flame, Lock, Plus, Search, X, Zap } from 'lucide-react';
import { ProductoCatalogoMozoDTO, CategoriaCatalogoDTO } from '@/types/mozo';
import { Button, CampoBusqueda, EstadoBadge, EstadoError, EstadoVacio, FilaDesplazable } from '@/components/ui';
import { cn } from '@/shared/utils';

interface CatalogoCartaGridProps {
  categorias: CategoriaCatalogoDTO[];
  productos: ProductoCatalogoMozoDTO[];
  onAgregarItem: (producto: ProductoCatalogoMozoDTO) => void;
  /** La carta no pudo cargarse: se muestra el error en lugar de una carta vacía. */
  errorCarga?: boolean;
  onReintentar?: () => void;
  /** La mesa pidió la cuenta: no se pueden agregar más platos. */
  bloqueada?: boolean;
}

export const CatalogoCartaGrid: React.FC<CatalogoCartaGridProps> = ({
  categorias,
  productos,
  onAgregarItem,
  errorCarga = false,
  onReintentar,
  bloqueada = false,
}) => {
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>('todas');
  const [busqueda, setBusqueda] = useState<string>('');

  // Filtrado reactivo de productos
  const productosFiltrados = useMemo(() => {
    let lista = productos;

    if (categoriaSeleccionada !== 'todas') {
      lista = lista.filter((p) => p.categoria_id === categoriaSeleccionada);
    }

    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      lista = lista.filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          (p.descripcion && p.descripcion.toLowerCase().includes(q)) ||
          p.categoria_nombre.toLowerCase().includes(q)
      );
    }

    return lista;
  }, [productos, categoriaSeleccionada, busqueda]);

  const opciones = [{ id: 'todas', nombre: 'Todas', total: productos.length }, ...categorias.map((c) => ({ id: c.id, nombre: c.nombre, total: c.total }))];

  return (
    <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden bg-aurea-ivory">
      <div className="p-4 bg-white border-b border-aurea-champagne/70 flex flex-col gap-3 shrink-0">
        <CampoBusqueda
          valor={busqueda}
          onCambiar={setBusqueda}
          placeholder="Buscar plato, postre o bebida"
          etiqueta="Buscar en la carta"
        />
        <FilaDesplazable>
          <div className="flex items-center gap-2">
            {opciones.map((cat) => {
              const activa = categoriaSeleccionada === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => setCategoriaSeleccionada(cat.id)}
                  className={cn(
                    'shrink-0 min-h-tactil px-4 rounded-full border text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-colors active:scale-[0.98]',
                    activa
                      ? 'bg-aurea-navy text-aurea-ivory border-aurea-navy'
                      : 'bg-white text-aurea-navy border-aurea-champagne hover:bg-aurea-champagne/25'
                  )}
                >
                  {cat.nombre}
                  <span className={cn('tabular-nums', activa ? 'text-aurea-champagne' : 'text-aurea-navy/60')}>{cat.total}</span>
                </button>
              );
            })}
          </div>
        </FilaDesplazable>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scroll-fino p-4">
        {errorCarga ? (
          <div className="rounded-xl border border-aurea-champagne/70 bg-white">
            <EstadoError
              titulo="No se pudo cargar la carta"
              mensaje="Revisa la conexión del dispositivo e inténtalo de nuevo. La comanda no se ha modificado."
              onReintentar={onReintentar}
              className="py-14"
            />
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="rounded-xl border border-aurea-champagne/70 bg-white">
            <EstadoVacio
              icono={Search}
              titulo="No se encontraron productos"
              descripcion="Prueba con otra búsqueda o elige otra categoría."
              accion={
                busqueda ? (
                  <Button variant="outline" leftIcon={<X className="w-4 h-4" aria-hidden="true" />} onClick={() => setBusqueda('')}>
                    Limpiar búsqueda
                  </Button>
                ) : undefined
              }
              className="py-14"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {productosFiltrados.map((prod) => {
              const estaAgotado = prod.disponibilidad === 'agotado';

              return (
                <div
                  key={prod.id}
                  className={cn(
                    'relative overflow-hidden rounded-xl border border-aurea-champagne/70 bg-white p-3 pl-4 flex flex-col gap-2 min-h-36 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]',
                    estaAgotado && 'opacity-60'
                  )}
                >
                  <span
                    className={cn(
                      'absolute inset-y-0 left-0 w-1',
                      estaAgotado ? 'bg-tinta-300' : prod.requiere_preparacion ? 'bg-aurea-copper' : 'bg-estado-ok-500'
                    )}
                    aria-hidden="true"
                  />
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-aurea-navy leading-snug">{prod.nombre}</h3>
                    {prod.requiere_preparacion ? (
                      <EstadoBadge tono="info" icono={Flame}>Cocina</EstadoBadge>
                    ) : (
                      <EstadoBadge tono="ok" icono={Zap}>Entrega directa</EstadoBadge>
                    )}
                  </div>

                  {prod.descripcion && <p className="text-sm text-aurea-navy/70 line-clamp-2">{prod.descripcion}</p>}

                  <div className="mt-auto pt-2 border-t border-aurea-champagne/50 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-serif font-bold text-xl text-aurea-navy tabular-nums leading-none">
                        S/ {prod.precio.toFixed(2)}
                      </div>
                      <span className="text-xs text-aurea-navy/60">{estaAgotado ? 'Sin stock' : 'IGV incluido'}</span>
                    </div>

                    {estaAgotado ? (
                      <Button disabled className="bg-tinta-100 text-tinta-400 shadow-none" leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}>
                        Agotado
                      </Button>
                    ) : (
                      <Button
                        disabled={bloqueada}
                        onClick={() => onAgregarItem(prod)}
                        className={bloqueada ? 'bg-tinta-100 text-tinta-400 shadow-none' : undefined}
                        leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                      >
                        Añadir
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
