import { Banknote, CreditCard, Smartphone, type LucideIcon } from 'lucide-react';
import type { CuentaFiscalItem } from './cuentaFiscal';

export const MEDIOS_PAGO: Record<
  CuentaFiscalItem['medio_pago'],
  { nombre: string; icono: LucideIcon; tono: string }
> = {
  efectivo: { nombre: 'Efectivo', icono: Banknote, tono: 'bg-estado-ok-100 text-estado-ok-700' },
  billetera_digital: { nombre: 'Yape / Plin', icono: Smartphone, tono: 'bg-estado-info-100 text-estado-info-700' },
  tarjeta: { nombre: 'Tarjeta', icono: CreditCard, tono: 'bg-cobre-100 text-cobre-700' },
};
