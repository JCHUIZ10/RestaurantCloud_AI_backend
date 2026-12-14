import React, { useState } from 'react';
import { Building2, User, CreditCard, ShieldCheck, Check, ChevronDown, FileText, Gift, Lock, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';
import type { AltaManualTenantRequestDTO } from '@/types/saasTenants';
import { esFinDePruebaValido, validarPaso1, validarPaso2, validarPaso3, validarPaso4 } from './validacionPasos';
import { diasHasta, textoDias } from '../prueba';

interface ResumenExpedienteStickyProps {
  pasoActual: number;
  pasoMaximo: number;
  formData: AltaManualTenantRequestDTO;
  /** Nombre del plan según el catálogo de la API (null mientras carga) */
  nombrePlan: string | null;
}

const MEDIOS: Record<string, string> = {
  transferencia_bancaria: 'Transferencia BCP',
  deposito_bancario: 'Depósito BBVA / Interbank',
  yape_empresa: 'Yape Empresa',
  efectivo: 'Efectivo',
};

/** AAAA-MM-DD a DD/MM/AAAA sin pasar por Date, que restaría un día en Perú. */
const fecha = (iso: string) => (iso ? iso.split('-').reverse().join('/') : 'sin fecha');

export const ResumenExpedienteSticky: React.FC<ResumenExpedienteStickyProps> = ({
  pasoActual,
  pasoMaximo,
  formData,
  nombrePlan,
}) => {
  const [abierto, setAbierto] = useState(false);
  const esPrueba = formData.tipo_alta === 'prueba';
  const total = esPrueba ? 0 : Number(formData.monto_cobrado_pen || 0);
  const monto = `S/ ${total.toLocaleString('es-PE', { minimumFractionDigits: 2 })}`;

  const bloques: { icono: LucideIcon; titulo: string; valido: boolean; dato: string; detalle: string }[] = [
    {
      icono: Building2,
      titulo: 'Empresa',
      valido: validarPaso1(formData),
      dato: formData.razon_social,
      detalle: formData.ruc ? `RUC ${formData.ruc}` : '',
    },
    {
      icono: User,
      titulo: 'Propietario',
      valido: validarPaso2(formData),
      dato: formData.propietario_nombre,
      detalle: [formData.propietario_email, formData.propietario_telefono].filter(Boolean).join(' · '),
    },
    {
      icono: CreditCard,
      titulo: 'Plan',
      valido: validarPaso3(formData),
      dato: `${nombrePlan ?? 'Plan sin confirmar'} · ${formData.ciclo_facturacion}`,
      detalle: `${fecha(formData.fecha_inicio)} al ${fecha(formData.fecha_fin_periodo)}`,
    },
    esPrueba
      ? {
          icono: Gift,
          titulo: 'Prueba',
          valido: validarPaso4(formData),
          dato: 'Sin pago',
          detalle: esFinDePruebaValido(formData.fecha_fin_periodo)
            ? `Hasta el ${fecha(formData.fecha_fin_periodo)} inclusive`
            : 'La fecha de fin debe ser posterior a hoy',
        }
      : {
          icono: ShieldCheck,
          titulo: 'Pago',
          valido: validarPaso4(formData),
          dato: formData.numero_operacion,
          detalle: formData.numero_operacion
            ? `${MEDIOS[formData.origen_pago] ?? formData.origen_pago} · ${fecha(formData.fecha_operacion)}`
            : '',
        },
  ];

  return (
    <aside aria-label="Resumen del alta" className="overflow-hidden rounded-2xl border border-aurea-champagne/70 bg-white shadow-sm">
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls="resumen-alta-detalle"
        onClick={() => setAbierto((v) => !v)}
        className="flex w-full min-h-11 items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-aurea-navy hover:bg-champan-100/60 cursor-pointer xl:hidden"
      >
        <span className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-cobre-500" aria-hidden="true" />
          Resumen del alta · {monto}
        </span>
        <ChevronDown className={cn('w-4 h-4 transition-transform', abierto && 'rotate-180')} aria-hidden="true" />
      </button>

      <div id="resumen-alta-detalle" className={cn(abierto ? 'block' : 'hidden', 'xl:block')}>
        <div className="bg-marino px-5 py-4 text-aurea-ivory">
          <p className="text-xs font-semibold uppercase tracking-wide text-aurea-copper">Resumen del alta</p>
          <p className="mt-1 text-xs text-aurea-ivory/75">Total a registrar</p>
          <p className="font-serif text-3xl tabular-nums">{monto}</p>
          {esPrueba && esFinDePruebaValido(formData.fecha_fin_periodo) && (
            <p className="text-xs text-aurea-ivory/75">Prueba gratuita · {textoDias(diasHasta(formData.fecha_fin_periodo))}</p>
          )}
        </div>

        <ul className="divide-y divide-aurea-champagne/50">
          {bloques.map(({ icono: Icono, titulo, valido, dato, detalle }, indice) => {
            const numero = indice + 1;
            const enCurso = numero === pasoActual;
            const listo = !enCurso && numero <= pasoMaximo && valido;
            const Marca = listo ? Check : Icono;
            return (
              <li key={titulo} className="flex gap-3 px-5 py-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full',
                    listo ? 'bg-estado-ok-100 text-estado-ok-800' : enCurso ? 'bg-aurea-navy text-white' : 'bg-tinta-100 text-tinta-400'
                  )}
                >
                  <Marca className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-aurea-navy/60">
                    {titulo}
                    {listo && <span className="sr-only"> (completo)</span>}
                  </p>
                  {dato ? (
                    <p className="text-sm font-semibold text-aurea-navy break-words">{dato}</p>
                  ) : (
                    <p className="text-sm text-aurea-navy/50">Pendiente</p>
                  )}
                  {detalle && <p className="text-xs text-aurea-navy/65 break-words">{detalle}</p>}
                </div>
              </li>
            );
          })}
        </ul>

        <p className="flex gap-2 border-t border-aurea-champagne/50 bg-aurea-ivory px-5 py-3 text-xs text-aurea-navy/70">
          <Lock className="w-4 h-4 shrink-0 text-cobre-500" aria-hidden="true" />
          Se guarda todo en una sola operación: si algo falla, no queda nada a medias.
        </p>
      </div>
    </aside>
  );
};
