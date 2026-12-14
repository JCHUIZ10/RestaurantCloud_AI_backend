/** Cuenta que se cobra en el modal: la mesa completa o una de sus subcuentas. */
export interface CuentaFiscalItem {
  id: string;
  numero_subcuenta: number;
  titular: string;
  tipo_documento: 'DNI' | 'RUC' | 'SIN_DOC';
  numero_documento: string;
  tipo_comprobante: 'boleta' | 'factura' | 'nota_venta';
  serie_numero: string;
  total_neto: number;
  base_imponible: number;
  igv: number;
  medio_pago: 'efectivo' | 'billetera_digital' | 'tarjeta';
  numero_operacion: string;
  monto_recibido: number;
  vuelto: number;
  token_digital: string;
  url_publica: string;
  telefono_whatsapp: string;
  correo: string;
  pagado: boolean;
  cliente_encontrado_en_bd: boolean;
}

export const NOMBRE_COMPROBANTE: Record<CuentaFiscalItem['tipo_comprobante'], string> = {
  boleta: 'Boleta de venta electrónica',
  factura: 'Factura de venta electrónica',
  nota_venta: 'Nota de venta interna',
};
