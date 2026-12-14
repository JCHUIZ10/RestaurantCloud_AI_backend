/** Fechas de la prueba gratuita. Trabajan sobre AAAA-MM-DD sin pasar por la zona horaria del navegador. */
import { hoyLocalStr } from '@/shared/utils';

const aUtc = (iso: string) => {
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
};

/** Días desde hoy hasta la fecha (0 si es hoy, negativo si ya pasó). */
export const diasHasta = (iso: string, hoy = hoyLocalStr()) => Math.round((aUtc(iso) - aUtc(hoy)) / 86_400_000);

/** AAAA-MM-DD (o ISO con hora) a DD/MM/AAAA. */
export const fechaCorta = (iso: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : 'sin fecha');

export const textoDias = (dias: number) => `${dias} ${dias === 1 ? 'día' : 'días'}`;
