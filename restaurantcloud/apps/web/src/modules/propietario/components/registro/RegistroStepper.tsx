import React from 'react';
import { ShieldCheck, Mail, CreditCard, Building2, Layers } from 'lucide-react';
import { PasosOnboarding, type PasoOnboarding } from '@/components/ui/PasosOnboarding';

interface RegistroStepperProps {
  pasoActual: number; // 1: Plan, 2: Datos, 3: OTP, 4: Pago, 5: Exito
  onSelectPaso?: (paso: number) => void;
  pasoMaximoAlcanzado: number;
}

const PASOS: PasoOnboarding[] = [
  { titulo: 'Plan SaaS', icono: Layers, descripcion: 'Selección de plan' },
  { titulo: 'Datos de Empresa', icono: Building2, descripcion: 'RUC y propietario' },
  { titulo: 'Verificar Correo', icono: Mail, descripcion: 'Código OTP' },
  { titulo: 'Pago Seguro', icono: CreditCard, descripcion: 'Suscripción Stripe' },
  { titulo: 'Activación', icono: ShieldCheck, descripcion: 'Restaurante activo' },
];

export const RegistroStepper: React.FC<RegistroStepperProps> = ({ pasoActual, onSelectPaso, pasoMaximoAlcanzado }) => (
  <PasosOnboarding pasos={PASOS} actual={pasoActual} onSelect={onSelectPaso} maximoAlcanzado={pasoMaximoAlcanzado} />
);
