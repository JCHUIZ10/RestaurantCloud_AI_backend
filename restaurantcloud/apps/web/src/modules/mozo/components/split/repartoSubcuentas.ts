import type { ItemParaDividirDTO, SubcuentaConfigDTO } from '@/types/mozo';
import {
  CONSUMIDOR_FINAL_DOC,
  CONSUMIDOR_FINAL_NOMBRE,
  LIMITE_BOLETA_CONSUMIDOR_FINAL,
  permiteConsumidorFinal,
} from './consumidorFinal';
import { MONTO_MINIMO_SUBCUENTA, subcuentaSinImporte } from './montosSubcuenta';

/** Líneas que no están en ninguna cuenta (incluye las que apuntan a una cuenta que ya no existe). */
export const itemsPorRepartir = (
  items: ItemParaDividirDTO[],
  subcuentas: SubcuentaConfigDTO[]
): ItemParaDividirDTO[] => items.filter((i) => !subcuentas.some((s) => s.id === i.subcuenta_asignada_id));

/** Vuelve a armar los ítems y subtotales de cada cuenta; promociones y recargos se aplican en el paso 2. */
export const recalcularSubcuentas = (
  subcuentas: SubcuentaConfigDTO[],
  items: ItemParaDividirDTO[]
): SubcuentaConfigDTO[] =>
  subcuentas.map((sub) => {
    const propios = items.filter((i) => i.subcuenta_asignada_id === sub.id);
    const subtotal = propios.reduce((acc, i) => acc + i.subtotal, 0);
    return { ...sub, items: propios, subtotal_bruto: subtotal, total_neto: subtotal };
  });

/** Separa en líneas de 1 unidad. Solo las líneas separadas vuelven a quedar sin repartir. */
export const desglosarUnidades = (items: ItemParaDividirDTO[]): ItemParaDividirDTO[] =>
  items.flatMap((item) =>
    item.cantidad > 1
      ? Array.from({ length: item.cantidad }, (_, idx) => ({
          ...item,
          id: `${item.id}-u${idx + 1}`,
          cantidad: 1,
          subtotal: item.precio_unitario,
          subcuenta_asignada_id: null,
        }))
      : [item]
  );

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

/** Cuenta nueva con identificador y nombre que no repitan los de otra (puede haberse eliminado una). */
export const crearSubcuenta = (subcuentas: SubcuentaConfigDTO[]): SubcuentaConfigDTO => {
  const numero = subcuentas.length + 1;

  let indiceId = numero;
  while (subcuentas.some((s) => s.id === `sub-${indiceId}`)) indiceId++;

  const letra = LETRAS.find((l) => !subcuentas.some((s) => s.nombre_referencia === `Comensal ${l}`)) ?? `${indiceId}`;

  return {
    id: `sub-${indiceId}`,
    numero_subcuenta: numero,
    nombre_referencia: `Comensal ${letra}`,
    items: [],
    tipo_comprobante: 'boleta',
    documento_cliente: CONSUMIDOR_FINAL_DOC,
    nombre_cliente: CONSUMIDOR_FINAL_NOMBRE,
    direccion_cliente: '',
    consumidor_final_sin_doc: true,
    medio_pago: 'efectivo',
    subtotal_bruto: 0,
    descuento: 0,
    monto_recargo: 0,
    total_neto: 0,
    base_imponible: 0,
    igv: 0,
  };
};

export const MENSAJE_SIN_IMPORTE = `Debe tener un importe mínimo de S/ ${MONTO_MINIMO_SUBCUENTA.toFixed(2)}. Los productos de S/ 0.00 deben acompañar a un producto con precio.`;

/** Lo que impide enviar una cuenta, o null si está lista. */
export const problemaDeSubcuenta = (
  sub: SubcuentaConfigDTO,
  metodosPagoActivos: string[] | null
): { etiqueta: string; mensaje: string } | null => {
  const problema = (etiqueta: string, mensaje: string) => ({
    etiqueta,
    mensaje: `Cuenta ${sub.numero_subcuenta}: ${mensaje}`,
  });
  const sinNombre = !sub.nombre_cliente || sub.nombre_cliente.trim().length === 0;

  if (subcuentaSinImporte(sub)) return problema('Sin importe', MENSAJE_SIN_IMPORTE);

  if (metodosPagoActivos && !metodosPagoActivos.includes(sub.medio_pago)) {
    return problema('Cambiar pago', 'El medio de pago seleccionado no está habilitado en esta sede.');
  }

  if (sub.medio_pago === 'billetera_digital' && (!sub.pago_verificado || !sub.numero_operacion)) {
    return problema('Verificar pago', 'Verifica el pago con Yape/Plin e ingresa el N° de operación.');
  }

  if (sub.tipo_comprobante === 'factura') {
    if (!sub.documento_cliente || sub.documento_cliente.length !== 11) {
      return problema('Falta RUC', 'Se requiere un RUC válido de 11 dígitos para Factura.');
    }
    if (sinNombre) return problema('Falta razón social', 'Consulta o ingresa la Razón Social de la empresa.');
  }

  if (sub.tipo_comprobante === 'boleta') {
    if (sub.consumidor_final_sin_doc) {
      if (!permiteConsumidorFinal(sub.total_neto)) {
        return problema(
          'Falta DNI',
          `Las boletas desde S/ ${LIMITE_BOLETA_CONSUMIDOR_FINAL.toFixed(2)} requieren identificar al cliente con DNI.`
        );
      }
    } else {
      if (!sub.documento_cliente || sub.documento_cliente.length !== 8) {
        return problema('Falta DNI', 'Se requiere un DNI válido de 8 dígitos para Boleta.');
      }
      if (sinNombre) return problema('Falta nombre', 'Consulta o ingresa el Nombre del comensal.');
    }
  }

  if (sub.tipo_comprobante === 'nota_venta' && (!sub.nombre_cliente || sub.nombre_cliente.trim().length < 3)) {
    return problema('Falta nombre', 'Ingresa el Nombre del Cliente (mínimo 3 caracteres) para Nota de Venta.');
  }

  return null;
};
