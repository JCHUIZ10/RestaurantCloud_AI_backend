import React, { useMemo } from 'react';
import type { DesgloseSUNATMozoDTO, PrecuentaMozoResponseDTO } from '../../../../../types/mozo';
import { DIVISOR_IGV } from '@/shared/constants/tributario';
import { calcularDescuentoPromocion } from '../../../utils/descuentoPromocion';
import { ConsumoPedida } from './ConsumoPedida';
import { ResumenCuentaPedida } from './ResumenCuentaPedida';
import { TarjetaCuentaRegistrada } from './TarjetaCuentaRegistrada';

interface VistaCuentaUnicaProps {
  data: PrecuentaMozoResponseDTO;
}

export const VistaCuentaUnica: React.FC<VistaCuentaUnicaProps> = ({ data }) => {
  // Aplica la promoción con la que quedó registrada la cuenta, igual que al pedirla
  const desglose = useMemo<DesgloseSUNATMozoDTO>(() => {
    const consumoBruto = data.items.reduce((acc, it) => acc + it.subtotal, 0);
    const descuento = calcularDescuentoPromocion(data.promocion_activa, consumoBruto);
    const totalNeto = Math.round((consumoBruto - descuento) * 100) / 100;
    const base = Math.round((totalNeto / DIVISOR_IGV) * 100) / 100;

    return {
      consumo_bruto: consumoBruto,
      descuento_comercial: descuento,
      total_neto: totalNeto,
      base_imponible: base,
      igv: Math.round((totalNeto - base) * 100) / 100,
      tasa_igv: 0.18,
    };
  }, [data.items, data.promocion_activa]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_19rem] gap-4 items-start">
      <div className="min-w-0">
        <ConsumoPedida items={data.items} />
      </div>

      <div className="space-y-3">
        {data.cuenta_registrada && (
          <TarjetaCuentaRegistrada
            cuenta={data.cuenta_registrada}
            promocion={data.promocion_activa}
          />
        )}
        <ResumenCuentaPedida desglose={desglose} />
      </div>
    </div>
  );
};
