import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, marcador, cita, reparto, aciertan, premios, sonido, plural } from './comun.js';

export function crearVista(api) {
  function cuerpo(p) {
    switch (p.fase) {
      case 'secretos': return [h('p', { class: 'dijo-grande' }, `${p.progreso.hechos} de ${p.progreso.total} han terminado`), h('p', null, 'Decid la verdad, pero sin dar pistas. ¡Y no miréis el móvil de al lado!')];
      case 'votar': return [cita(p), h('ul', { class: 'dijo-nombres', 'data-k': 'noms' }, p.carta.opciones.map((o) => h('li', { 'data-k': o.id }, o.nombre))), h('p', { 'data-k': 'v' }, `Han votado ${p.progreso.hechos} de ${p.progreso.total}`)];
      case 'revelar': { const r = p.resultado; return [cita(p), h('ul', { class: 'dijo-nombres', 'data-k': 'noms' }, p.carta.opciones.map((o, i) => h('li', { 'data-k': o.id, class: o.id === r.autor.id ? 'autor' : 'no' }, o.nombre, h('span', null, plural(r.recuento[i], 'voto', 'votos'))))), aciertan(p), reparto(p)]; }
      case 'podio': return [p.ganador && h('p', { class: `dijo-gana eq-${p.ganador}`, 'data-k': 'g' }, icono(EQ[p.ganador].icono), EQ[p.ganador].nombre), premios(p)];
      default: return null;
    }
  }
  return {
    pintar(estado) { const p = estado.juego; return h('div', { class: 'dijo-tele', 'data-k': 'tele' }, marcador(p), h('div', { class: 'dijo-titulo', 'data-k': 'tit' }, h('h1', { 'aria-live': 'polite' }, p.instruccion), p.n > 0 && p.fase !== 'podio' && h('p', null, `${p.n} de ${p.total}`)), h('div', { class: 'dijo-tele-cuerpo', 'data-k': `f${p.nFase}` }, cuerpo(p))); },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); },
  };
}
