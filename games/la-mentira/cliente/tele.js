import { h } from '/js/dom.js';
import { avatar } from '/js/avatares.js';
import { pregunta, destapada, quienes, sonido, plural } from './comun.js';

export function crearVista(api) {
  function cuerpo(p, e) {
    const cara = (id) => avatar((e.sala.jugadores.find((j) => j.id === id) || {}).avatar);
    if (p.fase === 'inventar') return [pregunta(p), h('p', { class: 'men-quien', 'data-k': 'qu' }, 'Esta vez mienten:'), h('ul', { class: 'men-autores', 'data-k': 'au' }, p.autores.map((a) => h('li', { 'data-k': a.id, class: a.listo ? 'listo' : '' }, cara(a.id), h('span', null, a.nombre), h('span', { class: 'men-listo' }, a.listo ? 'Ya la tiene' : 'Pensando…')))), h('p', { 'data-k': 'n' }, `Los demás: si sabéis la respuesta, escribidla. Han terminado ${p.progreso.hechos} de ${p.progreso.total}.`)];
    if (p.fase === 'podio') return h('ol', { class: 'men-tabla', 'data-k': 'tabla' }, p.podio.gente.slice(0, 10).map((g, i) => h('li', { 'data-k': g.id, class: p.ganadores.includes(g.id) ? 'yo' : '' }, h('span', null, cara(g.id), `${i + 1}. ${g.nombre}`, h('small', null, `${plural(g.verdades, 'verdad', 'verdades')}, ${plural(g.engana, 'engañado', 'engañados')}`)), h('strong', null, String(g.puntos)))));
    if (!p.opciones) return null;
    return [pregunta(p), h('ul', { class: `men-lista ${p.opciones.length > 6 ? 'muchas' : ''}`, 'data-k': 'l' }, p.opciones.map((o, i) => h('li', { 'data-k': `o${i}`, class: `${o.abierta ? (o.verdad ? 'verdad' : 'mentira') : ''} ${p.ahora === i ? 'ahora' : ''}` }, h('strong', null, o.texto), o.abierta && destapada(o, p.opciones.length > 6 ? 4 : 7)))),
      p.fase === 'picar' ? h('p', { 'data-k': 'v' }, `Han votado ${p.progreso.hechos} de ${p.progreso.total}.`) : h('p', { class: 'men-explica', 'data-k': 'x' }, p.fin ? `${p.explica}${p.saben.length ? ` Ya lo ${p.saben.length === 1 ? 'sabía' : 'sabían'} ${quienes(p.saben, 4)}.` : ''}` : ' ')];
  }
  return {
    pintar(e) { const p = e.juego; return h('div', { class: 'men-tele', 'data-k': 'tele' }, h('div', { class: 'men-cabeza', 'data-k': 'c' }, h('h1', { 'aria-live': 'polite' }, p.titulo), p.fase !== 'podio' && h('p', null, `Pregunta ${p.n} de ${p.total}`)), h('div', { class: 'men-cuerpo', 'data-k': p.fase === 'descubrir' || p.fase === 'picar' ? `v${p.n}` : `f${p.nFase}` }, cuerpo(p, e))); },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); },
  };
}
