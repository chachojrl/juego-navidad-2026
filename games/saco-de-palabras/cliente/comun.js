import { h, cifra } from '/js/dom.js';
import { icono } from '/js/iconos.js';
export const EQ = { estrellas: { nombre: 'Estrellas', icono: 'estrella' }, abetos: { nombre: 'Abetos', icono: 'abeto' } };
export const LISTA = ['estrellas', 'abetos'];
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const marcador = (p) => h('div', { class: 'saco-marcador', 'data-k': 'marcador' }, LISTA.map((e) => h('div', { 'data-k': e, class: `saco-marca eq-${e} ${p.equipo === e ? 'turno' : ''}` }, icono(EQ[e].icono), h('span', null, EQ[e].nombre), h('strong', null, cifra(p.puntos[e])))));
export const rondas = (p) => h('ol', { class: 'saco-rondas', 'data-k': 'rondas' }, p.reglas.slice(0, p.totalRondas).map((r, i) => h('li', { 'data-k': String(i), class: i === p.ronda ? 'actual' : i < p.ronda ? 'hecha' : '', 'aria-current': i === p.ronda ? 'step' : null }, h('strong', null, r.nombre), i === p.ronda && h('span', null, r.regla),
  i < p.ronda && p.porRonda[i] && h('span', null, `Estrellas ${p.porRonda[i].estrellas}, Abetos ${p.porRonda[i].abetos}`))));
export const saco = (p) => h('p', { class: 'saco-quedan', 'data-k': 'quedan' }, p.quedan ? `${p.quedan === 1 ? 'Queda' : 'Quedan'} ${plural(p.quedan, 'palabra', 'palabras')} en el saco` : 'El saco está vacío');
export const acertadas = (p) => h('ul', { class: 'saco-acertadas', 'data-k': 'ac', 'aria-label': 'Palabras acertadas' }, p.turno.aciertos.map((t, i) => h('li', { 'data-k': `${i}${t}` }, t)));
const nombres = (l) => (l.length > 3 ? `Empate entre ${l.length}` : l.map((g) => g.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1'));
export function premios(p) {
  const x = p.podio; const uno = (k, t, v, d) => h('li', { 'data-k': k }, h('span', null, t), h('strong', null, v), d && h('span', null, d));
  return h('ul', { class: 'saco-premios', 'data-k': 'premios' }, x.explicador.length > 0 && uno('e', 'Mejor explicando', nombres(x.explicador), plural(x.explicador[0].aciertos, 'palabra', 'palabras')), x.racha.length > 0 && uno('r', 'Mejor turno', nombres(x.racha), `${plural(x.racha[0].mejor, 'palabra', 'palabras')} en un turno`), x.dificil && uno('d', 'La que más se resistió', x.dificil));
}
export const tabla = (p) => h('table', { class: 'saco-tabla', 'data-k': 'tabla' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ronda'), LISTA.map((e) => h('th', { scope: 'col' }, EQ[e].nombre)))), h('tbody', null, p.podio.porRonda.map((r, i) => h('tr', null, h('th', { scope: 'row' }, p.reglas[i].nombre), LISTA.map((e) => h('td', null, String(r[e])))))));
export const sonido = (api, e) => api.sonidos.tocar({ acierto: 'comodin', falta: 'fallo', 'fin-turno': 'fase', final: 'final' }[e.tipo]);
