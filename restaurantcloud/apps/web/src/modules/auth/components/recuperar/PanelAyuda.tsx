import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type TipoIlustracion = 'correo' | 'codigo' | 'clave' | 'listo';

export interface Consejo {
  icono: LucideIcon;
  titulo: string;
  detalle: React.ReactNode;
}

// [x, y, radio, color]
const DESTELLOS = [
  [30, 34, 4, '#F4D7B0'],
  [192, 28, 3, '#34d399'],
  [200, 108, 5, '#D5A06F'],
  [24, 112, 3, '#93c5fd'],
  [168, 134, 3, '#F4D7B0'],
] as const;

// [x, y, giro, color]
const CONFETI = [
  [50, 40, -35, '#F4D7B0'],
  [172, 52, 30, '#93c5fd'],
  [54, 102, 40, '#D5A06F'],
  [164, 108, -30, '#f9a8d4'],
  [108, 10, 15, '#F4D7B0'],
] as const;

const DIBUJOS: Record<TipoIlustracion, React.ReactNode> = {
  correo: (
    <>
      <rect x="62" y="48" width="96" height="66" rx="10" fill="#FFF9F0" />
      <path d="m64 54 46 34 46-34" fill="none" stroke="#1B416F" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="158" cy="48" r="17" fill="#D5A06F" />
      <text x="158" y="55" fontSize="20" fontWeight="700" textAnchor="middle" fill="#0B2340">?</text>
    </>
  ),
  codigo: (
    <>
      <rect x="68" y="20" width="84" height="116" rx="14" fill="#FFF9F0" />
      <rect x="96" y="28" width="28" height="5" rx="2.5" fill="#C9D0DB" />
      {[0, 1, 2].map((k) => (
        <g key={k}>
          <rect x={77 + k * 23} y="62" width="20" height="26" rx="6" fill="#0B2340" />
          <circle cx={87 + k * 23} cy="75" r="3.5" fill="#F4D7B0" />
        </g>
      ))}
      <rect x="82" y="104" width="56" height="12" rx="6" fill="#34d399" />
    </>
  ),
  clave: (
    <>
      <path d="M86 70V52a24 24 0 0 1 48 0v18" fill="none" stroke="#F4D7B0" strokeWidth="10" strokeLinecap="round" />
      <rect x="70" y="68" width="80" height="62" rx="14" fill="#FFF9F0" />
      <circle cx="110" cy="94" r="9" fill="#0B2340" />
      <rect x="106" y="98" width="8" height="18" rx="4" fill="#0B2340" />
    </>
  ),
  listo: (
    <>
      <circle cx="110" cy="76" r="44" fill="#10b981" />
      <path d="m90 77 14 14 28-30" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      {CONFETI.map(([x, y, giro, color]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="7" height="14" rx="3" fill={color} transform={`rotate(${giro} ${x} ${y})`} />
      ))}
    </>
  ),
};

const Ilustracion: React.FC<{ tipo: TipoIlustracion }> = ({ tipo }) => (
  <svg viewBox="0 0 220 150" aria-hidden="true" className="w-56 animate-pop motion-reduce:animate-none">
    <circle cx="110" cy="76" r="68" fill="#fff" opacity=".06" />
    <circle cx="110" cy="76" r="48" fill="#fff" opacity=".07" />
    {DESTELLOS.map(([x, y, r, color]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={color} />
    ))}
    {DIBUJOS[tipo]}
  </svg>
);

const ListaConsejos: React.FC<{ consejos: Consejo[] }> = ({ consejos }) => (
  <ul className="space-y-3">
    {consejos.map(({ icono: Icono, titulo, detalle }) => (
      <li key={titulo} className="flex gap-3 rounded-2xl bg-white/[0.07] px-3 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-aurea-ivory text-aurea-navy">
          <Icono aria-hidden="true" className="size-[18px]" />
        </span>
        <span className="text-xs leading-relaxed text-tinta-200">
          <span className="block text-sm font-bold text-white">{titulo}</span>
          {detalle}
        </span>
      </li>
    ))}
  </ul>
);

/** Columna azul de la tarjeta: ilustración y consejos del paso. En celular va debajo y plegada. */
export const PanelAyuda: React.FC<{ tipo: TipoIlustracion; titulo: string; consejos: Consejo[] }> = ({ tipo, titulo, consejos }) => (
  <aside className="order-last lg:order-first lg:w-[330px] shrink-0 bg-marino text-aurea-ivory px-6 py-4 lg:py-6">
    <div className="hidden lg:flex flex-col items-center">
      <Ilustracion tipo={tipo} />
      <p className="font-serif text-2xl text-champan-200 mt-3 mb-5">{titulo}</p>
      <div className="w-full">
        <ListaConsejos consejos={consejos} />
      </div>
    </div>
    <details className="lg:hidden">
      <summary className="cursor-pointer text-center text-sm font-bold text-champan-200 min-h-tactil content-center">{titulo}</summary>
      <div className="mt-3">
        <ListaConsejos consejos={consejos} />
      </div>
    </details>
  </aside>
);
