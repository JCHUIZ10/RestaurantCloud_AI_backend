const PATRON_CODIGO = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * Obtiene el código de un comprobante a partir de lo que escribe o pega el comensal:
 * el código solo, o el enlace completo del ticket (`…/c/{código}`).
 */
export function extraerCodigoComprobante(texto: string): string {
  const limpio = texto.trim();
  const codigo = limpio.match(PATRON_CODIGO);
  if (codigo) return codigo[0].toLowerCase();
  return limpio.split(/[\s/?#]+/).filter(Boolean).pop() ?? limpio;
}
