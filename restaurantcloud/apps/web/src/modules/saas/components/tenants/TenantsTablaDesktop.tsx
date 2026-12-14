import { CreditCard, Eye, Store } from 'lucide-react';
import { Button, type ColumnaTabla } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { TenantItemDTO } from '@/types/saasTenants';
import {
  AvatarEmpresa,
  EstadoSuscripcion,
  PlanChip,
} from './tenantVisual';
import { NOTA_COBRO, formatearFecha, textoSedes } from './tenantFormato';

/** Columnas de la tabla de escritorio (ver `ListaResponsive`). */
export const columnasTenants = (
  onVerExpediente: (empresaId: string) => void
): ColumnaTabla<TenantItemDTO>[] => [
  {
    id: 'empresa',
    cabecera: 'Empresa',
    className: 'w-full 2xl:w-auto',
    celda: (t) => (
      <div className="flex items-center gap-3">
        <AvatarEmpresa nombre={t.razon_social} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{t.razon_social}</span>
            {t.origen_alta === 'manual_admin' && (
              <span className="text-xs px-1.5 rounded-md bg-champan-100 border border-aurea-copper/40 font-medium whitespace-nowrap">
                B2B manual
              </span>
            )}
          </div>
          <div className="text-xs text-aurea-navy/60">
            <span className="font-mono">RUC {t.ruc}</span> · {t.nombre_comercial_sede || 'Sede principal'}
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'plan',
    cabecera: 'Plan y sedes',
    className: 'px-2 whitespace-nowrap',
    celda: (t) => (
      <div className="space-y-1">
        <PlanChip nombre={t.plan_nombre} />
        <div className="flex items-center gap-1 text-xs text-aurea-navy/70 whitespace-nowrap">
          <Store className="w-3.5 h-3.5 text-cobre-500" aria-hidden="true" />
          {textoSedes(t.locales_activos)}
        </div>
      </div>
    ),
  },
  { id: 'estado', cabecera: 'Estado', className: 'px-2', celda: (t) => <EstadoSuscripcion tenant={t} /> },
  {
    id: 'cobro',
    cabecera: 'Próximo cobro',
    className: 'px-2 2xl:whitespace-nowrap',
    celda: (t) => (
      <>
        <div className="font-semibold tabular-nums">{formatearFecha(t.fecha_proximo_cobro)}</div>
        <div className={cn('text-xs', NOTA_COBRO[t.estado_suscripcion]?.clase)}>
          {t.es_prueba && t.estado_suscripcion === 'activa' ? 'Fin de la prueba' : NOTA_COBRO[t.estado_suscripcion]?.texto}
        </div>
      </>
    ),
  },
  {
    id: 'pago',
    cabecera: 'Medio de pago',
    className: 'px-2 2xl:whitespace-nowrap',
    celda: (t) => (
      <span className="flex items-center gap-1.5 text-aurea-navy/80">
        <CreditCard className="w-4 h-4 text-cobre-500 shrink-0" aria-hidden="true" />
        {t.metodo_pago_detalle}
      </span>
    ),
  },
  {
    id: 'acciones',
    cabecera: <span className="sr-only">Acciones</span>,
    alinear: 'derecha',
    className: 'pl-2',
    celda: (t) => (
      <Button
        variant="outline"
        size="sm"
        className="hover:bg-aurea-navy hover:border-aurea-navy hover:text-aurea-ivory [&:hover>svg]:text-aurea-champagne"
        onClick={() => onVerExpediente(t.empresa_id)}
        aria-label={`Ver expediente de ${t.razon_social}`}
        leftIcon={<Eye className="w-4 h-4 text-cobre-600" aria-hidden="true" />}
      >
        Expediente
      </Button>
    ),
  },
];
