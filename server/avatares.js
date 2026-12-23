import { randomInt } from 'node:crypto';
// Solo los identificadores: los dibujos están en public/js/avatares.js.
export const AVATARES = ['reno', 'muneco', 'papanoel', 'jengibre', 'pinguino', 'buho', 'oso', 'zorro', 'abeto', 'estrella', 'campana', 'regalo', 'baston', 'vela', 'calcetin', 'rey', 'turron', 'pandereta'];
/** Uno de los que menos se repiten en la sala. */
export function avatarLibre(jugadores) {
  const usos = (a) => jugadores.filter((j) => j.avatar === a).length; const min = Math.min(...AVATARES.map(usos)); const l = AVATARES.filter((a) => usos(a) === min);
  return l[randomInt(l.length)];
}
