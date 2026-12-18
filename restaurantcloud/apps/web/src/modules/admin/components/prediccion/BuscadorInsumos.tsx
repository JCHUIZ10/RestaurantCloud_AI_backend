import React, { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/shared/utils';

interface BuscadorInsumosProps {
  valor: string;
  onCambiar: (texto: string) => void;
  /** Insumos que coinciden con lo escrito */
  visibles: number;
  total: number;
  /** Insumos elegidos que la búsqueda deja fuera de la vista (siguen elegidos) */
  elegidosFuera: number;
}

/** Busca un insumo por nombre dentro de la lista; no distingue mayúsculas ni tildes. */
export const BuscadorInsumos: React.FC<BuscadorInsumosProps> = ({ valor, onCambiar, visibles, total, elegidosFuera }) => {
  const id = useId();
  const buscando = valor.trim() !== '';
  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 px-1">
      <div className="relative flex-1 md:max-w-sm">
        <label htmlFor={id} className="sr-only">Buscar insumo por nombre</label>
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-aurea-navy/50 pointer-events-none" aria-hidden="true" />
        <input
          id={id}
          type="search"
          value={valor}
          onChange={(e) => onCambiar(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && buscando) onCambiar('');
          }}
          placeholder="Buscar insumo por nombre"
          autoComplete="off"
          className={cn(
            'w-full min-h-tactil rounded-xl border bg-white pl-10 pr-11 text-base text-aurea-navy placeholder:text-aurea-navy/50 [&::-webkit-search-cancel-button]:hidden focus:outline-none focus:ring-2 focus:ring-aurea-copper',
            buscando ? 'border-aurea-copper' : 'border-aurea-champagne'
          )}
        />
        {buscando && (
          <button
            type="button"
            onClick={() => onCambiar('')}
            aria-label="Borrar búsqueda"
            className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-tactil min-w-tactil grid place-items-center text-aurea-navy/70 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <p role="status" className="text-sm text-aurea-navy/70 md:text-right">
        {buscando ? (
          <>
            Mostrando <strong className="text-aurea-navy tabular-nums">{visibles}</strong> de {total} insumos
            {elegidosFuera > 0 && (
              <> · <span className="font-semibold text-aurea-navy">{elegidosFuera} {elegidosFuera === 1 ? 'elegido sigue' : 'elegidos siguen'} fuera de esta búsqueda</span></>
            )}
          </>
        ) : (
          `${total} ${total === 1 ? 'insumo' : 'insumos'} esta semana`
        )}
      </p>
    </div>
  );
};
