// Las cuentas de la medianoche, sin pantalla: qué toca según lo que falte para el año nuevo (en milisegundos; negativo, antes de las doce).
export const CUARTOS = [-16000, -12000, -8000, -4000], ENTRE_UVAS = 3000, FIN = 12 * ENTRE_UVAS, ANTES = 20000;
export function momento(dif) {
  if (dif < -ANTES) return { fase: 'espera', cuartos: 0, uvas: 0 };
  if (dif < 0) return { fase: 'cuartos', cuartos: CUARTOS.filter((c) => dif >= c).length, uvas: 0 };
  if (dif < FIN) return { fase: 'uvas', cuartos: 4, uvas: Math.floor(dif / ENTRE_UVAS) + 1 };
  return { fase: 'feliz', cuartos: 4, uvas: 12 };
}
const dos = (n) => String(n).padStart(2, '0');
/** «3 días» y «04:12:45». */
export function cuenta(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400); return { dias: d ? `${d} ${d === 1 ? 'día' : 'días'}` : '', reloj: `${dos(Math.floor(s / 3600) % 24)}:${dos(Math.floor(s / 60) % 60)}:${dos(s % 60)}` };
}
/** En corto, para el pie de la tele. */
export function faltan(ms) {
  const m = Math.ceil(ms / 60000), hs = Math.floor(m / 60), d = Math.floor(hs / 24); if (m <= 1) return 'menos de un minuto';
  if (d) return `${d} ${d === 1 ? 'día' : 'días'}${hs % 24 ? ` y ${hs % 24} h` : ''}`; return hs ? `${hs} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}
/** Avisos en la tele al pasar por cada marca. Si la página se abre más tarde, no salen los atrasados. */
export function aviso(antes, ahora) {
  for (const m of [5, 15, 30, 60]) if (antes < -m * 60000 && ahora >= -m * 60000 && ahora < -m * 60000 + 30000) return m === 60 ? 'Falta una hora para las campanadas.' : m === 5 ? 'Quedan 5 minutos para las campanadas. ¡Todos a por las uvas!' : `Quedan ${m} minutos para las campanadas.`;
  return null;
}
