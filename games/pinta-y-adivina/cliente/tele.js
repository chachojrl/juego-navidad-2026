import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { avatar } from '/js/avatares.js';
import { EQ, LISTA, marcador, lienzo, cuadernos, intento, podio, sonido } from './comun.js';

export function crearVista(api) {
  const cuadros = cuadernos();
  function cuerpo(p, e) {
    if (p.fase === 'podio') return podio(p, null, 10);
    const cara = (id) => avatar((e.sala.jugadores.find((j) => j.id === id) || {}).avatar); const r = p.resultado;
    return [h('div', { class: 'pin-caballetes', 'data-k': 'cab' }, LISTA.map((q) => { const d = p.dibuja[q]; return h('section', { 'data-k': q, class: `pin-caballete eq-${q} ${r && r.equipo === q ? 'gana' : ''}` }, h('p', null, d ? cara(d.id) : icono(EQ[q].icono), h('strong', null, d ? d.nombre : 'Falta gente')),
      p.fase === 'lapices' ? h('div', { class: 'pin-vacio', 'data-k': 'v' }, d && d.listo ? '¡Lápiz en mano!' : 'Mirando la palabra…') : lienzo(q, d && d.nombre)); })),
      p.fase === 'pintar' ? h('ul', { class: 'pin-intentos', 'data-k': 'int', 'aria-label': 'Intentos' }, cuadros.intentos.length ? cuadros.intentos.slice(-3).map(intento) : h('li', { class: 'pin-pista', 'data-k': 'pista' }, 'Escribid en el móvil lo que veáis')) : r ? h('p', { class: 'pin-resuelto', 'data-k': 'res' }, 'Era ', h('strong', null, r.palabra)) : h('p', { class: 'pin-resuelto', 'data-k': 'esp' }, 'Los dos tienen la misma palabra')];
  }
  return {
    pintar(e) { const p = e.juego; cuadros.estado(p); cuadros.volcar(); return h('div', { class: 'pin-tele', 'data-k': 'tele' }, marcador(p), h('div', { class: 'pin-cabeza', 'data-k': 'c' }, h('h1', { 'aria-live': 'polite' }, p.titulo), p.fase !== 'podio' && h('p', null, `Palabra ${p.n} de ${p.total}`)), h('div', { class: 'pin-cuerpo', 'data-k': p.fase === 'podio' ? 'podio' : `r${p.n}` }, cuerpo(p, e))); },
    efecto(e) { cuadros.efecto(e); sonido(api, e); if (e.tipo === 'intento') api.repintar(); if (e.tipo === 'acierto') api.confeti({ cantidad: 120 }); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); },
  };
}
