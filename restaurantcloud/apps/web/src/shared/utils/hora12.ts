/** Minutos desde medianoche como hora de 12 h («7:00 PM»); admite valores de la madrugada siguiente. */
export const minutosAHora12 = (minutos: number): string => {
  const h = Math.floor(minutos / 60) % 24;
  const m = minutos % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** «19:00» como «7:00 PM». Si el texto no es una hora, se devuelve tal cual. */
export const horaEn12 = (hora: string): string => {
  const [h, m] = hora.split(':').map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? hora : minutosAHora12(h * 60 + m);
};
