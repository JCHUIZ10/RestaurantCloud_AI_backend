import React from 'react';
import { Building2, User, CreditCard, ShieldCheck } from 'lucide-react';
import { PasosOnboarding, type PasoOnboarding } from '@/components/ui/PasosOnboarding';

const PASOS: PasoOnboarding[] = [
  { titulo: 'Empresa', icono: Building2 },
  { titulo: 'Propietario', icono: User },
  { titulo: 'Plan', icono: CreditCard },
  { titulo: 'Acceso', icono: ShieldCheck },
];

interface OnboardingStepperProps {
  pasoActual: number;
  pasoMaximo: number;
  onSelectPaso: (paso: number) => void;
}

export const OnboardingStepper: React.FC<OnboardingStepperProps> = ({ pasoActual, pasoMaximo, onSelectPaso }) => (
  <div className="overflow-hidden rounded-2xl border border-cobre-100 bg-white">
    <PasosOnboarding pasos={PASOS} actual={pasoActual} onSelect={onSelectPaso} maximoAlcanzado={pasoMaximo} />
  </div>
);
