import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Modal } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { EnlaceMenu } from './menuConsola';

export interface SeccionBuscable extends EnlaceMenu {
  grupo?: string;
}

// Ignora mayúsculas y tildes: «metodos» encuentra «Métodos de pago»
const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

interface Props {
  secciones: SeccionBuscable[];
  onCerrar: () => void;
}

/** Buscador de secciones del menú (Ctrl K). Se monta solo mientras está abierto. */
export const BuscadorSecciones: React.FC<Props> = ({ secciones, onCerrar }) => {
  const [consulta, setConsulta] = useState('');
  const [marcada, setMarcada] = useState(0);
  const navigate = useNavigate();

  const buscado = normalizar(consulta.trim());
  const resultados = secciones.filter((s) => normalizar(`${s.label} ${s.grupo ?? ''}`).includes(buscado));

  const ir = (href: string) => {
    onCerrar();
    navigate(href);
  };

  const alPulsar = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      setMarcada((m) => (m + paso + resultados.length) % Math.max(resultados.length, 1));
    } else if (e.key === 'Enter' && resultados[marcada]) {
      e.preventDefault();
      ir(resultados[marcada].href);
    }
  };

  return (
    <Modal abierto onCerrar={onCerrar} titulo="Buscar sección" icono={Search}>
      <input
        autoFocus
        type="search"
        value={consulta}
        onChange={(e) => {
          setConsulta(e.target.value);
          setMarcada(0);
        }}
        onKeyDown={alPulsar}
        aria-label="Nombre de la sección"
        placeholder="Escribe el nombre de una sección"
        className="w-full min-h-tactil rounded-xl border border-aurea-champagne bg-aurea-ivory px-3 text-base text-aurea-navy placeholder:text-aurea-navy/50"
      />
      <ul className="mt-3 space-y-1">
        {resultados.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.href}>
              <button
                type="button"
                onClick={() => ir(s.href)}
                aria-current={i === marcada ? 'true' : undefined}
                className={cn(
                  'w-full min-h-tactil flex items-center gap-3 px-3 rounded-xl text-left text-sm transition-colors',
                  i === marcada ? 'bg-cobre-100 font-semibold' : 'hover:bg-cobre-50'
                )}
              >
                <Icon className="w-4 h-4 shrink-0 text-cobre-600" />
                <span className="flex-1 min-w-0 truncate">{s.label}</span>
                {s.grupo && <span className="text-xs text-aurea-navy/60">{s.grupo}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {resultados.length === 0 && (
        <p className="py-4 text-center text-sm text-aurea-navy/70">Ninguna sección coincide.</p>
      )}
    </Modal>
  );
};
