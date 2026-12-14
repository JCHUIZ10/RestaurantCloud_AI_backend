/** Billetes y montos redondos con los que un cliente suele pagar un total dado (máximo tres). */
export const montosSugeridos = (total: number): number[] =>
  [...new Set([10, 20, 50, 100, 200].map((paso) => Math.ceil(total / paso) * paso))]
    .filter((monto) => monto > total)
    .sort((a, b) => a - b)
    .slice(0, 3);
