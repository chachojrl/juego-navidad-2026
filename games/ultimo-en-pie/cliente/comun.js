import { h, s } from '/js/dom.js';
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const juntar = (l) => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
export const signo = (v) => s('svg', { viewBox: '0 0 24 24', class: 'pie-signo', 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: v ? 'M4 13l5 5L20 6' : 'M5 5l14 14M19 5L5 19' }));
export const quienes = (l, max = 6) => (l.length > max ? `${l.length} personas` : juntar(l));
export function cronica(p) {
  const r = p.resultado; if (!r) return null; const caen = r.caen.map((x) => x.nombre);
  return [r.salvados ? 'Han fallado todos, así que se salvan todos.' : caen.length ? `${caen.length === 1 ? 'Cae' : 'Caen'} ${quienes(caen)}.` : r.tocados.length ? null : 'No cae nadie.', r.tocados.length > 0 && `${r.tocados.length === 1 ? 'Pierde' : 'Pierden'} una vida ${quienes(r.tocados)}.`].filter(Boolean).join(' ');
}
export function finManga(p) {
  const f = p.fin; if (!f) return null; const g = f.ganan.map((x) => x.nombre);
  return h('div', { class: 'pie-fin', 'data-k': 'fin' }, h('strong', null, g.length ? `${g.length === 1 ? 'Gana' : 'Ganan'} la manga ${quienes(g, 4)}` : 'Esta manga no la gana nadie'), f.videntes.length > 0 && h('span', null, `${f.videntes.length === 1 ? 'Había apostado bien' : 'Habían apostado bien'} ${quienes(f.videntes, 4)}.`));
}
export const sonido = (api, e) => api.sonidos.tocar({ final: 'final', manga: 'conquista', bola: 'robo' }[e.tipo] || (e.caen ? 'fallo' : 'comodin'));
