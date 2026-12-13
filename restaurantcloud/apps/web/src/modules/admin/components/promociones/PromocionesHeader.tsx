import React from 'react';
import { CalendarClock, Plus, ReceiptText, Tag, TicketPercent, Zap } from 'lucide-react';
import { PromocionKPIsDTO } from '@/types/admin';
import { Button, PageHeader, TarjetaIndicador } from '@/components/ui';

interface PromocionesHeaderProps {
  kpis: PromocionKPIsDTO;
  onNuevaPromocion: () => void;
}

export const PromocionesHeader: React.FC<PromocionesHeaderProps> = ({ kpis, onNuevaPromocion }) => (
  <div className="space-y-6">
    <PageHeader
      titulo="Promociones y descuentos"
      icono={Tag}
      descripcion="Descuentos que caja y salón aplican solos cuando la cuenta cumple las condiciones."
      acciones={
        <Button onClick={onNuevaPromocion} leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}>
          Nueva promoción
        </Button>
      }
    />
    <section aria-label="Resumen de promociones" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <TarjetaIndicador icono={Zap} tono="ok" etiqueta="Vigentes hoy" valor={kpis.vigentes_hoy} detalle="Se aplican en caja" />
      <TarjetaIndicador icono={CalendarClock} etiqueta="Programadas" valor={kpis.campanas_programadas} detalle="Aún no empiezan" />
      <TarjetaIndicador
        icono={TicketPercent}
        tono="cobre"
        etiqueta="Descontado"
        valor={`S/ ${kpis.descuentos_mes.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`}
        detalle="En este mes"
      />
      <TarjetaIndicador icono={ReceiptText} etiqueta="Cuentas" valor={kpis.cuentas_beneficiadas} detalle="Con descuento" />
    </section>
  </div>
);
