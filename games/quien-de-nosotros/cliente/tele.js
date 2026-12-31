import { h } from '/js/dom.js';
import { avatar } from '/js/avatares.js';
import { plural, sonido, dibujoDe, corona } from './comun.js';

export function crearVista(api) {
  const columnas = (n) => (n <= 6 ? n : n <= 12 ? 6 : n <= 21 ? 7 : 10);
  function cuerpo(p, e) {
    const cara = (id) => avatar(dibujoDe(e, id));
    if (p.fase === 'podio') return h('div', { class: 'qdn-final', 'data-k': 'final' }, h('ol', { class: 'qdn-tabla', 'data-k': 'tabla' }, p.podio.gente.slice(0, 8).map((g, i) => h('li', { 'data-k': g.id, class: p.ganadores.includes(g.id) ? 'yo' : '' }, h('span', null, cara(g.id), `${i + 1}. ${g.nombre}`), h('strong', null, String(g.puntos))))),
      p.podio.claros.length > 0 && h('section', { class: 'qdn-claros', 'data-k': 'claros' }, h('h2', null, 'Lo que ha quedado claro'), h('ul', null, p.podio.claros.map((c, i) => h('li', { 'data-k': String(i) }, cara(c.id), h('div', null, h('p', null, c.pregunta), h('strong', null, `${c.nombre}, ${c.votos} de ${plural(c.total, 'voto', 'votos')}`)))))));
    const r = p.resultado, n = p.caras.length;
    return [h('p', { class: 'qdn-pregunta', 'data-k': `p${p.n}` }, p.pregunta),
      h('ul', { class: `qdn-galeria ${n > 21 ? 'gentio' : n > 12 ? 'tropa' : n > 6 ? 'grupo' : ''}`, 'data-k': `g${p.n}`, vars: { '--n': String(columnas(n)) } }, p.caras.map((c) => { const si = r && r.primeros.includes(c.id); return h('li', { 'data-k': c.id, class: r ? (si ? 'primera' : 'resto') : '' }, h('div', null, si && corona(), cara(c.id)), h('span', null, c.nombre), h('strong', null, r ? plural(r.votos[c.id], 'voto', 'votos') : '\u00a0')); })),
      h('p', { class: 'qdn-estado', 'data-k': 'e' }, r ? (r.aciertan ? `${r.aciertan === 1 ? 'Puntúa 1 persona' : `Puntúan ${r.aciertan} personas`}.` : 'No puntúa nadie.') : `Han votado ${p.progreso.hechos} de ${p.progreso.total}.`)];
  }
  return {
    pintar(e) { const p = e.juego; return h('div', { class: 'qdn-tele', 'data-k': 'tele' }, h('div', { class: 'qdn-cabeza', 'data-k': 'c' }, h('h1', { 'aria-live': 'polite', class: p.fase === 'elige' ? '' : 'sale' }, p.titulo), p.fase !== 'podio' && h('p', null, p.doble ? 'Última pregunta: vale doble' : `Pregunta ${p.n} de ${p.total}`)), h('div', { class: 'qdn-cuerpo', 'data-k': p.fase === 'podio' ? 'podio' : 'juego' }, cuerpo(p, e))); },
    efecto(e) { sonido(api, e); if (e.tipo === 'sale' && e.hay) api.confeti({ cantidad: 60 }); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); },
  };
}
