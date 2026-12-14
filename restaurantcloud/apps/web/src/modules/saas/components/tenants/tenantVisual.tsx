import React from 'react';
import { Archive, Ban, CheckCircle2, Clock, Gift } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { TenantItemDTO } from '@/types/saasTenants';
import { diasHasta, textoDias } from '../prueba';

/** Piezas visuales que comparten la tabla y las tarjetas de tenants. */

export const AvatarEmpresa: React.FC<{ nombre: string }> = ({ nombre }) => (
  <span
    aria-hidden="true"
    className="w-10 h-10 rounded-xl bg-aurea-navy text-aurea-champagne flex items-center justify-center font-serif text-lg shrink-0 ring-1 ring-aurea-copper/40"
  >
    {nombre.charAt(0)}
  </span>
);

export const PlanChip: React.FC<{ nombre: string }> = ({ nombre }) => {
  const plan = nombre.toLowerCase();
  return (
    <span
      className={cn(
        'inline-block px-2.5 py-0.5 rounded-lg border text-xs font-bold whitespace-nowrap',
        plan.includes('enterprise')
          ? 'bg-aurea-navy text-aurea-champagne border-aurea-navy'
          : plan.includes('pro')
            ? 'bg-champan-100 text-aurea-navy border-aurea-copper/50'
            : 'bg-white text-aurea-navy border-aurea-champagne'
      )}
    >
      {nombre}
    </span>
  );
};

/** Con esta antelación la prueba pasa a ámbar para que el equipo la siga. */
const DIAS_AVISO_PRUEBA = 7;

export const InsigniaPrueba: React.FC<{ fin: string }> = ({ fin }) => {
  const dias = diasHasta(fin);
  const porVencer = dias <= DIAS_AVISO_PRUEBA;
  return (
    <EstadoBadge tono={porVencer ? 'alerta' : 'info'} icono={porVencer ? Clock : Gift}>
      {dias > 0 ? `Prueba · quedan ${textoDias(dias)}` : 'Prueba · termina hoy'}
    </EstadoBadge>
  );
};

/** Estado de la suscripción; en gracia añade el avance de los 5 días de plazo. */
export const EstadoSuscripcion: React.FC<{ tenant: TenantItemDTO }> = ({ tenant }) => {
  switch (tenant.estado_suscripcion) {
    case 'activa':
      if (tenant.es_prueba) return <InsigniaPrueba fin={tenant.fecha_proximo_cobro} />;
      return (
        <EstadoBadge tono="ok" icono={CheckCircle2}>
          Activa
        </EstadoBadge>
      );
    case 'periodo_gracia': {
      const dia = tenant.dia_gracia_actual ?? 1;
      return (
        <div className="space-y-1.5">
          <EstadoBadge tono="alerta" icono={Clock}>
            En gracia · día {dia} de 5
          </EstadoBadge>
          <span className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((d) => (
              <span
                key={d}
                className={cn('h-1.5 w-5 rounded-full', d <= dia ? 'bg-estado-alerta-500' : 'bg-estado-alerta-100')}
              />
            ))}
          </span>
        </div>
      );
    }
    case 'suspendida':
      return (
        <EstadoBadge tono="error" icono={Ban}>
          Suspendida
        </EstadoBadge>
      );
    case 'pendiente_baja':
      return (
        <EstadoBadge tono="neutro" icono={Archive}>
          Baja solicitada
        </EstadoBadge>
      );
    case 'eliminada':
      return (
        <EstadoBadge tono="neutro" icono={Archive}>
          Eliminada
        </EstadoBadge>
      );
    default:
      return null;
  }
};
