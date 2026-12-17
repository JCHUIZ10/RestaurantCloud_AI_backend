import {
  Banknote,
  Building2,
  CreditCard,
  NotebookPen,
  Receipt,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type TipoComprobanteVista = 'boleta' | 'factura' | 'nota_venta';

export interface EstiloComprobante {
  etiqueta: string;
  icono: LucideIcon;
  /** Franja superior de la tarjeta. */
  franja: string;
  /** Insignia con texto (el tipo nunca se comunica solo por color). */
  insignia: string;
  /** Punto de color de las pestañas. */
  acento: string;
}

export const ESTILOS_COMPROBANTE: Record<TipoComprobanteVista, EstiloComprobante> = {
  boleta: {
    etiqueta: 'Boleta',
    icono: Receipt,
    franja: 'bg-cobre-500',
    insignia: 'bg-cobre-100 text-cobre-800 border-cobre-300',
    acento: 'bg-cobre-500',
  },
  factura: {
    etiqueta: 'Factura',
    icono: Building2,
    franja: 'bg-aurea-navy',
    insignia: 'bg-aurea-navy text-aurea-ivory border-aurea-navy',
    acento: 'bg-aurea-navy',
  },
  nota_venta: {
    etiqueta: 'Nota de venta',
    icono: NotebookPen,
    franja: 'bg-tinta-500',
    insignia: 'bg-tinta-100 text-tinta-700 border-tinta-300',
    acento: 'bg-tinta-500',
  },
};

export const estiloComprobante = (tipo?: string | null): EstiloComprobante =>
  ESTILOS_COMPROBANTE[(tipo ?? 'boleta').toLowerCase() as TipoComprobanteVista] ??
  ESTILOS_COMPROBANTE.boleta;

export interface EstiloMedioPago {
  etiqueta: string;
  icono: LucideIcon;
  esBilletera: boolean;
}

export const estiloMedioPago = (codigo?: string | null): EstiloMedioPago => {
  switch ((codigo ?? '').toLowerCase()) {
    case 'efectivo':
      return { etiqueta: 'Efectivo', icono: Banknote, esBilletera: false };
    case 'tarjeta':
      return { etiqueta: 'Tarjeta', icono: CreditCard, esBilletera: false };
    case 'yape':
      return { etiqueta: 'Yape', icono: Smartphone, esBilletera: true };
    case 'plin':
      return { etiqueta: 'Plin', icono: Smartphone, esBilletera: true };
    case 'billetera_digital':
      return { etiqueta: 'Yape / Plin', icono: Smartphone, esBilletera: true };
    case '':
      return { etiqueta: 'Pago por definir', icono: Wallet, esBilletera: false };
    default:
      return { etiqueta: codigo as string, icono: Wallet, esBilletera: false };
  }
};

export const formatearSoles = (monto: number | string | null | undefined): string =>
  `S/ ${Number(monto ?? 0).toFixed(2)}`;
