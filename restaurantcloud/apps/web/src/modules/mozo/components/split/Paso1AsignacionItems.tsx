import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Check,
  CheckCircle2,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { ItemParaDividirDTO, SubcuentaConfigDTO } from '@/types/mozo';
import { Button, EstadoVacio, IconButton } from '@/components/ui';
import { subcuentaSinImporte } from './montosSubcuenta';
import { crearSubcuenta, desglosarUnidades, itemsPorRepartir, recalcularSubcuentas } from './repartoSubcuentas';
import { estiloCuenta } from './estiloCuenta';
import { TarjetaSeccion } from './TarjetaSeccion';

interface Paso1AsignacionItemsProps {
  items: ItemParaDividirDTO[];
  subcuentas: SubcuentaConfigDTO[];
  onActualizarItems: (items: ItemParaDividirDTO[]) => void;
  onActualizarSubcuentas: (subcuentas: SubcuentaConfigDTO[]) => void;
}

export const Paso1AsignacionItems: React.FC<Paso1AsignacionItemsProps> = ({
  items,
  subcuentas,
  onActualizarItems,
  onActualizarSubcuentas,
}) => {
  const [seleccionados, setSeleccionados] = useState<string[]>([]);

  const pendientes = itemsPorRepartir(items, subcuentas);
  const hayRepartidos = pendientes.length < items.length;
  const platos = seleccionados.length === 1 ? 'plato' : 'platos';

  const alternar = (id: string) =>
    setSeleccionados((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const aplicar = (nuevosItems: ItemParaDividirDTO[], cuentas = subcuentas) => {
    onActualizarItems(nuevosItems);
    onActualizarSubcuentas(recalcularSubcuentas(cuentas, nuevosItems));
  };

  const handleDesglosar = () => {
    aplicar(desglosarUnidades(items));
    setSeleccionados([]);
  };

  const asignarASubcuenta = (subcuentaId: string) => {
    if (seleccionados.length === 0) return;
    aplicar(items.map((i) => (seleccionados.includes(i.id) ? { ...i, subcuenta_asignada_id: subcuentaId } : i)));
    setSeleccionados([]);
  };

  const devolver = (itemId: string) =>
    aplicar(items.map((i) => (i.id === itemId ? { ...i, subcuenta_asignada_id: null } : i)));

  const reiniciar = () => {
    aplicar(items.map((i) => ({ ...i, subcuenta_asignada_id: null })));
    setSeleccionados([]);
  };

  // Solo se puede eliminar una cuenta vacía y mientras queden más de 2
  const eliminarSubcuenta = (subId: string) => {
    if (subcuentas.length <= 2) return;
    aplicar(
      items.map((i) => (i.subcuenta_asignada_id === subId ? { ...i, subcuenta_asignada_id: null } : i)),
      subcuentas.filter((s) => s.id !== subId).map((s, idx) => ({ ...s, numero_subcuenta: idx + 1 }))
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden flex flex-col [&>*]:shrink-0 md:grid md:grid-cols-2 md:grid-rows-[minmax(0,1fr)] gap-4 p-3 sm:p-4">
        <TarjetaSeccion
          icono={Utensils}
          titulo={`Por repartir (${pendientes.length})`}
          className="flex flex-col md:min-h-0"
          accion={
            items.some((i) => i.cantidad > 1) && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDesglosar}
                leftIcon={<Scissors className="w-4 h-4" aria-hidden="true" />}
                title="Separa los platos con más de una unidad en líneas de 1"
              >
                Separar por unidad
              </Button>
            )
          }
        >
          {pendientes.length === 0 ? (
            <EstadoVacio icono={CheckCircle2} titulo="Todo repartido" descripcion="Revisa las cuentas y continúa." />
          ) : (
            <ul className="p-2 flex flex-col gap-2 md:min-h-0 md:overflow-y-auto">
              {pendientes.map((item) => {
                const marcado = seleccionados.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={marcado}
                      onClick={() => alternar(item.id)}
                      className={`w-full min-h-14 text-left rounded-xl border px-3 py-2 flex items-center gap-3 transition-colors ${
                        marcado
                          ? 'border-aurea-navy bg-champan-100 ring-1 ring-aurea-navy'
                          : 'border-champan-200 bg-white hover:bg-aurea-ivory'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 shrink-0 rounded-md border grid place-items-center ${
                          marcado ? 'bg-aurea-navy border-aurea-navy text-aurea-champagne' : 'border-cobre-300 bg-white'
                        }`}
                        aria-hidden="true"
                      >
                        {marcado && <Check className="w-4 h-4" />}
                      </span>
                      <span className="mr-auto min-w-0">
                        <span className="block text-sm font-semibold text-aurea-navy">
                          <span className="inline-block rounded-md bg-champan-100 px-1.5 mr-1.5 text-cobre-700 tabular-nums">
                            {item.cantidad}×
                          </span>
                          {item.nombre}
                        </span>
                        {item.nota_cocina && <span className="block text-xs text-aurea-navy/70">{item.nota_cocina}</span>}
                      </span>
                      <span className="text-sm font-bold text-aurea-navy tabular-nums whitespace-nowrap">
                        S/ {item.subtotal.toFixed(2)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </TarjetaSeccion>

        <div className="flex flex-col gap-2 md:min-h-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-aurea-navy mr-auto">Cuentas ({subcuentas.length})</h3>
            {hayRepartidos && (
              <Button
                variant="ghost"
                size="sm"
                onClick={reiniciar}
                leftIcon={<RotateCcw className="w-4 h-4" aria-hidden="true" />}
              >
                Reiniciar
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onActualizarSubcuentas([...subcuentas, crearSubcuenta(subcuentas)])}
              leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              Agregar cuenta
            </Button>
          </div>

          <div className="flex flex-col gap-2 md:min-h-0 md:overflow-y-auto">
            {subcuentas.map((sub) => {
              const estilo = estiloCuenta(sub.numero_subcuenta);
              return (
                <section
                  key={sub.id}
                  aria-label={`Cuenta ${sub.numero_subcuenta}, ${sub.nombre_referencia}`}
                  className={`shrink-0 overflow-hidden rounded-2xl border border-cobre-200 border-l-4 ${estilo.filete} bg-white shadow-sm`}
                >
                  <div className={`flex items-center gap-2 px-3 min-h-12 ${estilo.cabecera}`}>
                    <span
                      className={`w-7 h-7 shrink-0 rounded-full grid place-items-center text-sm font-bold ${estilo.numero}`}
                    >
                      {sub.numero_subcuenta}
                    </span>
                    <p className="mr-auto text-sm font-bold text-aurea-navy truncate">{sub.nombre_referencia}</p>
                    <span className="font-serif font-bold text-lg text-aurea-navy tabular-nums whitespace-nowrap">
                      S/ {sub.subtotal_bruto.toFixed(2)}
                    </span>
                    {subcuentas.length > 2 && sub.items.length === 0 && (
                      <IconButton
                        etiqueta={`Eliminar cuenta ${sub.numero_subcuenta}`}
                        icono={Trash2}
                        variant="danger"
                        onClick={() => eliminarSubcuenta(sub.id)}
                      />
                    )}
                  </div>

                  {subcuentaSinImporte(sub) && (
                    <p className="mx-3 mt-2 flex items-start gap-2 rounded-xl border border-estado-alerta-300 bg-estado-alerta-50 px-3 py-2 text-sm text-estado-alerta-800">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      Solo productos de S/ 0.00: agrega un producto con precio a esta cuenta.
                    </p>
                  )}

                  {sub.items.length > 0 && (
                    <ul className="divide-y divide-champan-200">
                      {sub.items.map((it) => (
                        <li key={it.id} className="flex items-center gap-2 pl-3 pr-1 text-sm text-aurea-navy">
                          <span className="text-cobre-700 font-semibold tabular-nums">{it.cantidad}×</span>
                          <span className="mr-auto min-w-0 truncate">{it.nombre}</span>
                          <span className="tabular-nums whitespace-nowrap">S/ {it.subtotal.toFixed(2)}</span>
                          <IconButton etiqueta={`Quitar ${it.nombre}`} icono={X} onClick={() => devolver(it.id)} />
                        </li>
                      ))}
                    </ul>
                  )}

                  {seleccionados.length > 0 ? (
                    <div className="hidden md:block p-2">
                      <Button
                        className="w-full"
                        onClick={() => asignarASubcuenta(sub.id)}
                        leftIcon={<ArrowDownToLine className="w-4 h-4" aria-hidden="true" />}
                      >
                        Pasar {seleccionados.length} {platos} aquí
                      </Button>
                    </div>
                  ) : (
                    sub.items.length === 0 && (
                      <p className="px-3 py-3 text-sm text-aurea-navy/70 border-t border-champan-200">
                        Sin platos. Toca uno de la lista para pasarlo aquí.
                      </p>
                    )
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </div>

      {/* En móvil las cuentas quedan bajo la lista: los destinos se ofrecen siempre a la vista */}
      {seleccionados.length > 0 && (
        <div className="md:hidden shrink-0 border-t border-cobre-300 bg-white px-3 py-2">
          <p className="text-xs font-semibold text-aurea-navy mb-1.5">
            Pasar {seleccionados.length} {platos} a:
          </p>
          <div className="flex gap-2 overflow-x-auto">
            {subcuentas.map((sub) => (
              <Button key={sub.id} className="flex-1 whitespace-nowrap px-3" onClick={() => asignarASubcuenta(sub.id)}>
                Cuenta {sub.numero_subcuenta}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
