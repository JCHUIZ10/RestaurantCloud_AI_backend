import React from 'react';
import { Calendar, CreditCard, Eye, Store } from 'lucide-react';
import { Button } from '@/components/ui';
import type { TenantItemDTO } from '@/types/saasTenants';
import {
  AvatarEmpresa,
  EstadoSuscripcion,
  PlanChip,
} from './tenantVisual';
import { formatearFecha, textoSedes } from './tenantFormato';

interface TenantCardMobileProps {
  tenant: TenantItemDTO;
  onVerExpediente: (empresaId: string) => void;
}

/** Tarjeta que sustituye a la fila de la tabla en pantallas estrechas. */
export const TenantCardMobile: React.FC<TenantCardMobileProps> = ({ tenant, onVerExpediente }) => (
  <div className="h-full flex flex-col gap-3">
    <div className="flex items-center gap-3 min-w-0">
      <AvatarEmpresa nombre={tenant.razon_social} />
      <div className="min-w-0">
        <h3 className="font-semibold text-sm text-aurea-navy truncate">{tenant.razon_social}</h3>
        <p className="text-xs font-mono text-aurea-navy/60">RUC {tenant.ruc}</p>
      </div>
    </div>

    <div className="flex items-start justify-between gap-2">
      <EstadoSuscripcion tenant={tenant} />
      <PlanChip nombre={tenant.plan_nombre} />
    </div>

    <div className="grid grid-cols-2 gap-2 text-xs text-aurea-navy/80 pt-2 border-t border-aurea-champagne/50">
      <span className="flex items-center gap-1.5">
        <Calendar className="w-3.5 h-3.5 text-cobre-500 shrink-0" aria-hidden="true" />
        {tenant.es_prueba ? 'Prueba hasta' : 'Cobro'}: {formatearFecha(tenant.fecha_proximo_cobro)}
      </span>
      <span className="flex items-center gap-1.5">
        <Store className="w-3.5 h-3.5 text-cobre-500 shrink-0" aria-hidden="true" />
        {textoSedes(tenant.locales_activos)}
      </span>
      <span className="col-span-2 flex items-center gap-1.5 min-w-0">
        <CreditCard className="w-3.5 h-3.5 text-cobre-500 shrink-0" aria-hidden="true" />
        <span className="truncate">{tenant.metodo_pago_detalle}</span>
      </span>
    </div>

    <Button
      variant="outline"
      className="w-full mt-auto hover:bg-aurea-navy hover:border-aurea-navy hover:text-aurea-ivory [&:hover>svg]:text-aurea-champagne"
      onClick={() => onVerExpediente(tenant.empresa_id)}
      leftIcon={<Eye className="w-4 h-4 text-cobre-600" aria-hidden="true" />}
    >
      Ver expediente
    </Button>
  </div>
);
