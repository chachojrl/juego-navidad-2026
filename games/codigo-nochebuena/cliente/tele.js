import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, marcador, tableros, laPista, casilla, estilo, sonido, plural } from './comun.js';

export function crearVista(api) {
  function cuerpo(p) {
    if (p.fase === 'capitanes') return [h('p', { class: 'cod-explica' }, 'El capitán ve de quién es cada palabra y da pistas de una sola palabra. Los demás adivinan.'), h('div', { class: 'cod-caps' }, LISTA.map((e) => h('p', { 'data-k': e, class: `eq-${e}` }, icono(EQ[e].icono), h('strong', null, p.capitanes[e] || 'Sin capitán')))), tableros(p)];
    if (p.fase === 'podio') { const c = p.podio.capitan; return [h('div', { class: 'cod-caps' }, LISTA.map((e) => h('p', { 'data-k': e, class: `eq-${e}` }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre), h('span', null, `${plural(p.podio.palabras[e], 'palabra', 'palabras')}, ${plural(p.ganados[e], 'tablero', 'tableros')}`)))), c.length > 0 && h('p', { class: 'cod-premio' }, h('span', null, 'Mejores pistas'), h('strong', null, c.map((x) => x.nombre).join(' y ')), h('span', null, plural(c[0].pistas, 'palabra acertada', 'palabras acertadas')))]; }
    return h('ul', { class: 'cod-tablero', 'data-k': 'tablero', 'aria-label': 'Palabras' }, p.casillas.map((c) => h('li', { 'data-k': c.texto }, h('div', { class: estilo(c) }, casilla(c)))));
  }
  return {
    pintar(estado) {
      const p = estado.juego;
      return h('div', { class: 'cod-tele', 'data-k': 'tele' }, marcador(p), h('div', { class: 'cod-titulo', 'data-k': 'tit' }, h('div', null, h('h1', { 'aria-live': 'polite' }, p.instruccion), h('p', { class: 'cod-relato' }, p.relato || (p.pistas.length > 1 && p.fase !== 'finTablero' ? `Antes: ${p.pistas.slice(p.pista ? -4 : -3, p.pista ? -1 : undefined).map((x) => `${x.texto}, ${x.numero}`).join('; ')}` : ''))), p.fase !== 'podio' && laPista(p)), h('div', { class: 'cod-tele-cuerpo', 'data-k': `f${p.fase}${p.tablero}` }, cuerpo(p)));
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); else if (e.bien) api.confeti({ ms: 1200, cantidad: 30 }); },
  };
}
