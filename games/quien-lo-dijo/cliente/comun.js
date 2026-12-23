import { h, cifra } from '/js/dom.js';
import { icono } from '/js/iconos.js';
export const EQ = { estrellas: { nombre: 'Estrellas', icono: 'estrella' }, abetos: { nombre: 'Abetos', icono: 'abeto' } };
export const LISTA = ['estrellas', 'abetos'];
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const juntar = (l) => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
export const marcador = (p) => h('div', { class: 'dijo-marcador', 'data-k': 'marcador' }, LISTA.map((e) => h('div', { 'data-k': e, class: `dijo-marca eq-${e}` }, icono(EQ[e].icono), h('span', null, EQ[e].nombre), h('strong', null, cifra(p.puntos[e])))));
export const cita = (p) => h('figure', { class: 'dijo-cita', 'data-k': `c${p.n}` }, h('figcaption', null, p.carta.pregunta), h('blockquote', null, `«${p.carta.texto}»`));
export const reparto = (p) => { const r = p.resultado; return h('div', { class: 'dijo-reparto', 'data-k': 'reparto' }, LISTA.map((e) => h('p', { 'data-k': e, class: `eq-${e}` }, icono(EQ[e].icono), h('strong', null, `+${r.puntos[e]}`), h('span', null, EQ[e].nombre, r.bono === e && ', con 50 por despistar al rival')))); };
export const aciertan = (p) => { const l = p.resultado.aciertan; return h('p', { class: 'dijo-aciertan', 'data-k': 'ac' }, l.length ? (l.length > 12 ? `Lo han descubierto ${l.length} personas.` : `Lo ${l.length === 1 ? 'ha' : 'han'} descubierto ${juntar(l)}.`) : 'Nadie lo ha descubierto.'); };
export function premios(p) {
  const x = p.podio; const uno = (k, t, l, d) => l.length > 0 && h('li', { 'data-k': k }, h('span', null, t), h('strong', null, l.length > 3 ? `Empate entre ${l.length}` : juntar(l.map((g) => g.nombre))), h('span', null, d));
  return h('ul', { class: 'dijo-premios', 'data-k': 'premios' }, uno('d', 'Mejor detective', x.detective, x.detective[0] && plural(x.detective[0].aciertos, 'acierto', 'aciertos')), uno('l', 'Libro abierto', x.libro, 'Se le pilla enseguida'), uno('m', 'Un misterio', x.misterio, 'Quien mejor se esconde'));
}
export const sonido = (api, e) => api.sonidos.tocar(e.tipo === 'final' ? 'final' : e.acierto ? 'conquista' : 'fallo');
