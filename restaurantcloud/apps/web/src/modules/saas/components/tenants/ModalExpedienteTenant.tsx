import React from 'react';
import {
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Gauge,
  History,
  LayoutGrid,
  Mail,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  ShieldAlert,
  Store,
  User,
  UserCheck,
  UserX,
  Users,
  XCircle,
  Archive,
  type LucideIcon,
} from 'lucide-react';
import { Button, EstadoBadge, Modal, Skeleton, type TonoEstado } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { EstadoPagoSaaS, TenantDetailResponseDTO } from '@/types/saasTenants';
import { NOTA_COBRO, formatearFecha } from './tenantFormato';
import { InsigniaPrueba } from './tenantVisual';

interface ModalExpedienteTenantProps {
  expediente: TenantDetailResponseDTO | null;
  /** true mientras se obtiene el expediente: muestra la forma del contenido */
  cargando?: boolean;
  onClose: () => void;
  onReenviarNotificacion: (empresaId: string) => void;
  onSuspenderPreventivo: (empresaId: string) => void;
  onReactivar: (empresaId: string) => void;
  cargandoAccion?: boolean;
}

const DIAS_GRACIA = 5;

const ESTADO_PAGO: Record<EstadoPagoSaaS, { texto: string; tono: TonoEstado; icono: LucideIcon }> = {
  exitoso: { texto: 'Exitoso', tono: 'ok', icono: CheckCircle2 },
  fallido: { texto: 'Fallido', tono: 'error', icono: XCircle },
  reembolsado: { texto: 'Reembolsado', tono: 'alerta', icono: RotateCcw },
};

const fecha = (iso?: string | null) => (iso ? formatearFecha(iso) : '—');

const PagoBadge: React.FC<{ estado: EstadoPagoSaaS }> = ({ estado }) => {
  const { texto, tono, icono } = ESTADO_PAGO[estado];
  return (
    <EstadoBadge tono={tono} icono={icono}>
      {texto}
    </EstadoBadge>
  );
};

/** Aviso fijo bajo la cabecera; una cuenta al día no muestra ninguno. */
const AvisoSuscripcion: React.FC<{ expediente: TenantDetailResponseDTO }> = ({ expediente }) => {
  const { estado_suscripcion: estado, dias_gracia_restantes: restantes } = expediente;

  if (estado === 'periodo_gracia') {
    const dia = expediente.dia_gracia_actual ?? DIAS_GRACIA + 1 - restantes;
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 sm:px-6 py-3 bg-estado-alerta-50 border-l-4 border-l-estado-alerta-500">
        <span className="w-9 h-9 rounded-full bg-estado-alerta-500 text-white flex items-center justify-center shrink-0" aria-hidden="true">
          <Clock className="w-4 h-4" />
        </span>
        <div className="flex-1 min-w-[180px] text-estado-alerta-800">
          <p className="font-bold text-sm">
            En período de gracia · día {dia} de {DIAS_GRACIA}
          </p>
          <p className="text-xs">
            {restantes === 1 ? 'Queda 1 día.' : `Quedan ${restantes} días.`}
            {expediente.fecha_corte_gracia && ` El acceso se corta el ${fecha(expediente.fecha_corte_gracia)}.`}
          </p>
        </div>
        <span className="flex gap-1" aria-hidden="true">
          {Array.from({ length: DIAS_GRACIA }, (_, i) => (
            <span key={i} className={cn('h-2 w-8 rounded-full', i < dia ? 'bg-estado-alerta-500' : 'bg-estado-alerta-100')} />
          ))}
        </span>
      </div>
    );
  }

  if (estado === 'activa') return null;

  const suspendida = estado === 'suspendida';
  const Icono = suspendida ? Ban : Archive;
  return (
    <div
      className={cn(
        'flex items-center gap-4 px-4 sm:px-6 py-3 border-l-4',
        suspendida ? 'bg-estado-error-50 border-l-estado-error-600 text-estado-error-800' : 'bg-tinta-50 border-l-tinta-400 text-tinta-700'
      )}
    >
      <Icono className="w-6 h-6 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold text-sm">
          {suspendida ? 'Cuenta suspendida' : estado === 'eliminada' ? 'Cuenta eliminada' : 'Baja solicitada'}
        </p>
        <p className="text-xs">
          {suspendida ? 'El acceso del restaurante está cortado.' : 'La suscripción no se renovará.'}
        </p>
      </div>
    </div>
  );
};

const Dato: React.FC<{ icono: LucideIcon; etiqueta: string; valor: React.ReactNode; detalle: React.ReactNode }> = ({
  icono: Icono,
  etiqueta,
  valor,
  detalle,
}) => (
  <div className="rounded-xl border border-aurea-champagne/70 p-3 min-w-0">
    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-aurea-navy/60">
      <Icono className="w-3.5 h-3.5 text-cobre-500" aria-hidden="true" />
      {etiqueta}
    </p>
    <p className="mt-1 font-serif text-xl leading-tight break-words">{valor}</p>
    <p className="text-xs text-aurea-navy/65">{detalle}</p>
  </div>
);

const TituloSeccion: React.FC<{ icono: LucideIcon; children: React.ReactNode; extra?: React.ReactNode }> = ({
  icono: Icono,
  children,
  extra,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
    <h3 className="flex items-center gap-2.5 font-serif text-lg">
      <span className="w-9 h-9 rounded-full bg-cobre-100 text-cobre-600 flex items-center justify-center shrink-0" aria-hidden="true">
        <Icono className="w-4 h-4" />
      </span>
      {children}
    </h3>
    {extra}
  </div>
);

const Linea: React.FC<{ icono: LucideIcon; etiqueta: string; children: React.ReactNode }> = ({
  icono: Icono,
  etiqueta,
  children,
}) => (
  <div className="flex gap-2.5">
    <Icono className="w-4 h-4 mt-0.5 text-cobre-500 shrink-0" aria-hidden="true" />
    <div className="min-w-0">
      <dt className="text-xs text-aurea-navy/60">{etiqueta}</dt>
      <dd className="text-sm font-semibold break-words">{children}</dd>
    </div>
  </div>
);

/** Barra de cupo: ámbar desde el 80 % y roja al llegar al límite. */
const Uso: React.FC<{ icono: LucideIcon; etiqueta: string; actual: number; limite: number }> = ({
  icono: Icono,
  etiqueta,
  actual,
  limite,
}) => {
  const porcentaje = limite > 0 ? Math.min(100, Math.round((actual / limite) * 100)) : 0;
  const lleno = porcentaje >= 100;
  const cerca = !lleno && porcentaje >= 80;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Icono className="w-4 h-4 text-cobre-500" aria-hidden="true" />
          {etiqueta}
        </p>
        <p className="tabular-nums">
          <span className="font-serif text-xl">{actual}</span>
          <span className="text-xs text-aurea-navy/60"> de {limite}</span>
        </p>
      </div>
      <div className="mt-1 h-2.5 rounded-full bg-champan-100 overflow-hidden" aria-hidden="true">
        <div
          className={cn('h-full rounded-full', lleno ? 'bg-estado-error-500' : cerca ? 'bg-estado-alerta-500' : 'bg-aurea-navy')}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
      <p
        className={cn(
          'mt-1 text-xs',
          lleno ? 'text-estado-error-700 font-semibold' : cerca ? 'text-estado-alerta-700 font-semibold' : 'text-aurea-navy/60'
        )}
      >
        {lleno ? 'Límite alcanzado' : cerca ? 'Cerca del límite' : `${porcentaje} % usado`}
      </p>
    </div>
  );
};

const HistorialPagos: React.FC<{ pagos: TenantDetailResponseDTO['historial_pagos'] }> = ({ pagos }) => (
  <section className="rounded-xl border border-aurea-champagne/70 overflow-hidden">
    <div className="px-4 pt-4">
      <TituloSeccion icono={History}>Historial de pagos</TituloSeccion>
    </div>
    {pagos.length === 0 ? (
      <p className="px-4 pb-4 text-sm text-aurea-navy/70">Aún no hay pagos registrados.</p>
    ) : (
      <>
        <div className="hidden md:block overflow-x-auto">
          <table aria-label="Historial de pagos" className="w-full text-sm text-left">
            <thead>
              <tr className="bg-champan-100/60 text-xs font-bold uppercase tracking-wider text-aurea-navy/70">
                {['Fecha', 'Comprobante', 'Monto', 'Medio', 'Estado', 'Nota'].map((titulo) => (
                  <th key={titulo} scope="col" className="py-2.5 px-3 first:pl-4">
                    {titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-aurea-champagne/50">
              {pagos.map((pago) => (
                <tr
                  key={pago.id}
                  className={pago.estado === 'fallido' ? 'bg-estado-error-50/60 hover:bg-estado-error-100/60' : 'hover:bg-champan-100/60'}
                >
                  <td className="py-2.5 px-3 pl-4 tabular-nums">{fecha(pago.fecha)}</td>
                  <td className="py-2.5 px-3 font-mono text-xs">{pago.comprobante_codigo}</td>
                  <td className="py-2.5 px-3 font-bold tabular-nums whitespace-nowrap">S/ {pago.monto_pen.toFixed(2)}</td>
                  <td className="py-2.5 px-3">{pago.medio_detalle}</td>
                  <td className="py-2.5 px-3">
                    <PagoBadge estado={pago.estado} />
                  </td>
                  <td className="py-2.5 px-3 text-xs text-aurea-navy/70">{pago.nota || 'Sin observaciones'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul aria-label="Historial de pagos" className="md:hidden divide-y divide-aurea-champagne/50">
          {pagos.map((pago) => (
            <li key={pago.id} className="px-4 py-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-sm tabular-nums">S/ {pago.monto_pen.toFixed(2)}</p>
                <p className="text-xs text-aurea-navy/60">
                  {fecha(pago.fecha)} · {pago.medio_detalle}
                </p>
                {pago.nota && <p className="text-xs text-aurea-navy/70">{pago.nota}</p>}
              </div>
              <PagoBadge estado={pago.estado} />
            </li>
          ))}
        </ul>
      </>
    )}
  </section>
);

export const ModalExpedienteTenant: React.FC<ModalExpedienteTenantProps> = ({
  expediente,
  cargando = false,
  onClose,
  onReenviarNotificacion,
  onSuspenderPreventivo,
  onReactivar,
  cargandoAccion = false,
}) => {
  if (!expediente) {
    return (
      <Modal abierto={cargando} onCerrar={onClose} titulo="Cargando expediente" tamano="xl" cabeceraMarina>
        <div role="status" aria-label="Cargando expediente" className="space-y-4">
          <Skeleton className="h-20" />
          <Skeleton className="h-56" />
          <Skeleton className="h-32" />
        </div>
      </Modal>
    );
  }

  const { plan, consumo, propietario_titular: titular } = expediente;
  const esGracia = expediente.estado_suscripcion === 'periodo_gracia';
  const esSuspendida = expediente.estado_suscripcion === 'suspendida';
  const altaManual = expediente.origen_alta === 'manual_admin';
  const notaCobro = NOTA_COBRO[expediente.estado_suscripcion];
  const pruebaVigente = Boolean(expediente.es_prueba) && expediente.estado_suscripcion === 'activa';

  return (
    <Modal
      abierto
      onCerrar={onClose}
      cerrable={!cargandoAccion}
      tamano="xl"
      cabeceraMarina
      etiqueta="Expediente"
      titulo={expediente.razon_social}
      descripcion={`${expediente.codigo_display} · Cliente desde ${fecha(expediente.fecha_registro)} · ${
        altaManual ? 'Alta manual B2B' : 'Alta por autoservicio'
      }`}
      emblema={
        <span
          aria-hidden="true"
          className="w-12 h-12 rounded-2xl bg-white/10 ring-1 ring-aurea-copper/50 text-aurea-champagne flex items-center justify-center font-serif text-2xl shrink-0"
        >
          {expediente.razon_social.charAt(0)}
        </span>
      }
      barra={
        pruebaVigente ? (
          <div className="px-4 sm:px-6 py-2.5">
            <InsigniaPrueba fin={expediente.fecha_proximo_cobro} />
          </div>
        ) : expediente.estado_suscripcion === 'activa' ? undefined : (
          <AvisoSuscripcion expediente={expediente} />
        )
      }
      pie={
        esSuspendida ? (
          <Button disabled={cargandoAccion} onClick={() => onReactivar(expediente.empresa_id)} className="hover:bg-tinta-700">
            Reactivar empresa
            <RotateCcw className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              className="sm:mr-auto border-estado-error-200 text-estado-error-700 hover:bg-estado-error-50 hover:border-estado-error-400"
              disabled={cargandoAccion}
              onClick={() => onSuspenderPreventivo(expediente.empresa_id)}
              leftIcon={<ShieldAlert className="w-4 h-4" aria-hidden="true" />}
            >
              Suspender preventivamente
            </Button>
            {esGracia && (
              <Button
                loading={cargandoAccion}
                onClick={() => onReenviarNotificacion(expediente.empresa_id)}
                className="hover:bg-tinta-700"
                leftIcon={<Mail className="w-4 h-4 text-aurea-copper" aria-hidden="true" />}
              >
                Reenviar aviso de cobro
              </Button>
            )}
          </>
        )
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Dato
            icono={Package}
            etiqueta="Plan"
            valor={plan.nombre}
            detalle={`S/ ${plan.precio_mensual.toFixed(2)} al mes${plan.ciclo === 'anual' ? ' · ciclo anual' : ''}`}
          />
          <Dato
            icono={CalendarDays}
            etiqueta={expediente.es_prueba ? 'Fin de la prueba' : 'Próximo cobro'}
            valor={fecha(expediente.fecha_proximo_cobro)}
            detalle={<span className={notaCobro?.clase}>{pruebaVigente ? 'Sin cobro automático' : notaCobro?.texto}</span>}
          />
          <Dato
            icono={CreditCard}
            etiqueta="Medio de pago"
            valor={expediente.metodo_pago_detalle}
            detalle={expediente.es_prueba ? 'Prueba gratuita' : altaManual ? 'Cobro registrado a mano' : 'Pasarela Stripe'}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-xl border border-aurea-champagne/70 p-4">
            <TituloSeccion
              icono={Building2}
              extra={
                <EstadoBadge tono={titular.activo ? 'ok' : 'neutro'} icono={titular.activo ? UserCheck : UserX}>
                  {titular.activo ? 'Titular activo' : 'Titular inactivo'}
                </EstadoBadge>
              }
            >
              Empresa y propietario
            </TituloSeccion>
            <dl className="space-y-3">
              <Linea icono={FileText} etiqueta={expediente.tipo_contribuyente_label}>
                <span className="font-mono">{expediente.ruc}</span>
              </Linea>
              <Linea icono={MapPin} etiqueta="Sede principal">
                {expediente.direccion_sede_principal}
              </Linea>
              <Linea icono={User} etiqueta="Propietario">
                {titular.nombre}
              </Linea>
              <Linea icono={Mail} etiqueta="Correo">
                {titular.correo}
              </Linea>
              <Linea icono={Phone} etiqueta="Teléfono">
                {expediente.telefono_contacto}
              </Linea>
            </dl>
          </section>

          <section className="rounded-xl border border-aurea-champagne/70 p-4">
            <TituloSeccion icono={Gauge}>Uso del plan {plan.nombre}</TituloSeccion>
            <div className="space-y-4">
              <Uso icono={Store} etiqueta="Sedes" actual={consumo.locales_actuales} limite={consumo.locales_limite} />
              <Uso icono={LayoutGrid} etiqueta="Mesas" actual={consumo.mesas_actuales} limite={consumo.mesas_limite} />
              <Uso icono={Users} etiqueta="Cuentas de personal" actual={consumo.usuarios_actuales} limite={consumo.usuarios_limite} />
            </div>
          </section>
        </div>

        <HistorialPagos pagos={expediente.historial_pagos} />
      </div>
    </Modal>
  );
};
