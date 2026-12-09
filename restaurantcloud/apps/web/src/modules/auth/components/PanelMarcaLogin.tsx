import React from 'react';
import { ChefHat, ClipboardList, Wallet } from 'lucide-react';

const BENEFICIOS = [
  { Icono: ClipboardList, titulo: 'Comandas en vivo', detalle: 'Del salón a la cocina sin papel' },
  { Icono: ChefHat, titulo: 'Cocina sincronizada', detalle: 'Tiempos visibles por plato' },
  { Icono: Wallet, titulo: 'Caja y arqueos', detalle: 'Cobros y cierre de turno claros' },
];

/** Panel de marca del login: cabecera compacta en celular, columna completa en escritorio. */
export const PanelMarcaLogin: React.FC = () => (
  <aside className="relative overflow-hidden bg-marino text-aurea-ivory px-6 py-8 lg:w-[44%] lg:px-16 lg:py-12 flex flex-col justify-center">
    {/* Adornos decorativos */}
    <div aria-hidden="true" className="absolute -top-36 -right-28 w-96 h-96 rounded-full border border-champan-200/20" />
    <div aria-hidden="true" className="absolute -top-20 -right-14 w-64 h-64 rounded-full border border-champan-200/20" />
    <div
      aria-hidden="true"
      className="absolute -bottom-44 -right-36 w-[28rem] h-[28rem] rounded-full bg-[radial-gradient(circle,rgba(213,160,111,0.5),transparent_68%)]"
    />

    <div className="relative w-full max-w-md mx-auto text-center lg:text-left">
      <p className="font-serif text-3xl lg:text-5xl leading-tight">
        Una experiencia <span className="block text-champan-200">para disfrutar</span>
      </p>
      <p className="hidden lg:block mt-4 text-base leading-relaxed text-tinta-200">
        Comandas, cocina y cobros para el día a día de tu restaurante.
      </p>

      <ul className="hidden lg:block mt-8 space-y-4">
        {BENEFICIOS.map(({ Icono, titulo, detalle }) => (
          <li
            key={titulo}
            className="flex items-center gap-4 rounded-2xl border border-champan-200/20 bg-white/[0.07] px-4 py-3.5"
          >
            <span className="grid place-items-center w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-champan-200 to-cobre-400 text-aurea-navy">
              <Icono aria-hidden="true" className="w-5 h-5" />
            </span>
            <span>
              <span className="block text-sm font-bold">{titulo}</span>
              <span className="block text-xs text-tinta-200">{detalle}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  </aside>
);
