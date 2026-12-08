import React from 'react';
import { WifiOff } from 'lucide-react';

interface BannerSinConexionProps {
  onReintentar: () => void;
}

/** Aviso de pantallas operativas cuando el polling lleva varios fallos seguidos: los datos pueden no estar al día. */
export const BannerSinConexion: React.FC<BannerSinConexionProps> = ({ onReintentar }) => (
  <div
    role="status"
    className="mx-3 mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center justify-between gap-3"
  >
    <span className="flex items-center gap-2">
      <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
      Sin conexión con el servidor · reintentando. Lo que ves puede no estar al día.
    </span>
    <button
      type="button"
      onClick={onReintentar}
      className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-500"
    >
      Reintentar ahora
    </button>
  </div>
);
