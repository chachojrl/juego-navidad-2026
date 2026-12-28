import { h } from '/js/dom.js';
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const juntar = (l) => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
/** Muchos nombres se resumen: «Ana, Leo, Eva y 5 más». */
export const quienes = (l, max = 6) => (l.length > max ? `${l.slice(0, max - 1).join(', ')} y ${l.length - max + 1} más` : juntar(l));
export const pregunta = (p) => h('p', { class: 'men-pregunta', 'data-k': `q${p.n}` }, p.pregunta);
export function destapada(o, max) {
  return [h('span', { class: 'men-autor' }, o.verdad ? 'Verdad' : o.autor ? `Mentira de ${o.autor}` : 'Mentira del juego'), h('span', { class: 'men-pican' }, o.pican.length ? `${o.verdad ? 'La han visto' : o.pican.length === 1 ? 'Ha picado' : 'Han picado'}: ${quienes(o.pican, max)}` : o.verdad ? 'No la ha visto nadie' : 'No ha picado nadie')];
}
export const sonido = (api, e) => api.sonidos.tocar({ final: 'final', verdad: 'conquista' }[e.tipo] || 'robo');
