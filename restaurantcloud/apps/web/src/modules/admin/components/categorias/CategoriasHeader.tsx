import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, Eye, UtensilsCrossed, TrendingUp, Plus, FolderTree, EyeOff, Smartphone } from 'lucide-react';
import { ROUTES } from '@/router/routes.constants';
import { CategoriaAdminDTO, ResumenCategoriasDTO } from '@/types/admin';
import { Button, FilaDesplazable, PageHeader } from '@/components/ui';

interface CategoriasHeaderProps {
  resumen: ResumenCategoriasDTO;
  categorias: CategoriaAdminDTO[];
  onAbrirNuevaCategoria: () => void;
}

export const CategoriasHeader: React.FC<CategoriasHeaderProps> = ({ resumen, categorias, onAbrirNuevaCategoria }) => {
  const navigate = useNavigate();
  const ocultas = resumen.categorias_ocultas;
  const visibles = categorias.filter((c) => c.activa);
  const noVisibles = categorias.filter((c) => !c.activa);
  const mayor = resumen.categoria_con_mas_platos;
  const cifras = [
    { icono: Layers, etiqueta: 'Secciones', valor: resumen.total_categorias, detalle: 'en la carta' },
    { icono: Eye, etiqueta: 'Visibles', valor: resumen.categorias_activas, detalle: ocultas > 0 ? `${ocultas} oculta${ocultas > 1 ? 's' : ''}` : 'ninguna oculta' },
    { icono: UtensilsCrossed, etiqueta: 'Platos', valor: resumen.total_productos_asociados, detalle: 'y bebidas' },
    { icono: TrendingUp, etiqueta: 'Con más platos', valor: mayor?.nombre ?? 'Sin datos', detalle: mayor ? `${mayor.cantidad} en la sección` : 'sin platos aún' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icono={FolderTree}
        titulo="Categorías de la carta"
        descripcion="Organiza las secciones del menú, su visibilidad en salón y carta QR, y el orden de las pestañas en la comanda de los mozos."
        acciones={
          <>
            <Button
              variant="outline"
              onClick={() => navigate(ROUTES.ADMIN_CARTA)}
              leftIcon={<UtensilsCrossed className="w-4 h-4 text-aurea-copper" aria-hidden="true" />}
            >
              Productos
            </Button>
            <Button
              onClick={onAbrirNuevaCategoria}
              leftIcon={<Plus className="w-4 h-4 text-aurea-champagne" aria-hidden="true" />}
            >
              Nueva categoría
            </Button>
          </>
        }
      />

      <section aria-label="Resumen de categorías" className="rounded-2xl overflow-hidden border border-aurea-champagne shadow-sm bg-white">
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-aurea-champagne/60">
          {cifras.map(({ icono: Icono, etiqueta, valor, detalle }) => (
            <div key={etiqueta} className="bg-white flex items-center gap-3 px-4 py-3.5 min-w-0">
              <span className="hidden sm:flex w-10 h-10 shrink-0 rounded-xl bg-aurea-champagne/40 items-center justify-center text-cobre-600">
                <Icono className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs font-semibold uppercase tracking-wider text-aurea-navy/60">{etiqueta}</dt>
                <dd className="flex flex-wrap items-baseline gap-x-1.5 min-w-0">
                  <span className={`font-serif font-bold text-aurea-navy tabular-nums break-words max-w-full ${typeof valor === 'number' ? 'text-2xl' : 'text-base leading-snug'}`}>{valor}</span>
                  <span className="text-xs text-aurea-navy/60">{detalle}</span>
                </dd>
              </div>
            </div>
          ))}
        </dl>

        {categorias.length > 0 && (
          <div className="bg-aurea-navy text-white px-4 sm:px-5 py-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-aurea-champagne">
              <Smartphone className="w-4 h-4" aria-hidden="true" />
              Así ven las pestañas los mozos
            </p>
            <FilaDesplazable fondo="oscuro" className="mt-3">
              <ol className="flex gap-2">
                <li className="shrink-0 flex items-center gap-2 rounded-full bg-aurea-champagne text-aurea-navy px-4 py-1.5 text-sm font-semibold">
                  Todas
                </li>
                {visibles.map((c, i) => (
                  <li key={c.id} className="shrink-0 flex items-center gap-2 rounded-full bg-white/10 border border-white/20 pl-1.5 pr-3.5 py-1.5 text-sm font-semibold whitespace-nowrap">
                    <span className="w-6 h-6 rounded-full bg-aurea-champagne text-aurea-navy text-xs font-bold flex items-center justify-center tabular-nums">{i + 1}</span>
                    {c.nombre}
                  </li>
                ))}
              </ol>
            </FilaDesplazable>
            {noVisibles.length > 0 && (
              <p className="flex items-start gap-1.5 mt-2.5 text-xs text-white/70">
                <EyeOff className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span>No aparecen: {noVisibles.map((c) => c.nombre).join(', ')}</span>
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
