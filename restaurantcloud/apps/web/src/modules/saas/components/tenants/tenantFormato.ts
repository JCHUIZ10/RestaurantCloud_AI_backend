import type { EstadoEmpresaSaaS, TenantItemDTO } from '@/types/saasTenants';

export const esEnGracia = (tenant: TenantItemDTO) => tenant.estado_suscripcion === 'periodo_gracia';

export const formatearFecha = (iso: string) => {
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime())
    ? iso
    : fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const textoSedes = (total: number) => `${total} ${total === 1 ? 'sede' : 'sedes'}`;

export const NOTA_COBRO: Record<EstadoEmpresaSaaS, { texto: string; clase: string }> = {
  activa: { texto: 'Al día', clase: 'text-aurea-navy/60' },
  periodo_gracia: { texto: 'Cobro en reintento', clase: 'text-estado-alerta-700 font-semibold' },
  suspendida: { texto: 'Acceso cortado', clase: 'text-estado-error-700 font-semibold' },
  pendiente_baja: { texto: 'No se renueva', clase: 'text-aurea-navy/60' },
  eliminada: { texto: 'No se renueva', clase: 'text-aurea-navy/60' },
};
