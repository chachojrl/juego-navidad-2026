import { h } from '/js/dom.js';

export function crearVista() {
  return {
    pintar(estado) {
      const p = estado.juego;
      const nombre = (id) => (estado.sala.jugadores.find((j) => j.id === id) || {}).nombre;
      if (p.fase === 'final') return h('section', { class: 'centrado' }, h('h1', null, 'Resultado'), h('ol', { class: 'ranking' }, Object.entries(p.puntos).sort((a, b) => b[1] - a[1]).map(([id, n]) => h('li', null, h('span', null, nombre(id)), h('strong', null, String(n))))));
      return h('section', { class: 'centrado' }, h('h1', null, p.texto), h('p', null, p.fase === 'resultado' && p.ganadora !== null ? `Gana «${p.opciones[p.ganadora]}»` : `Han votado ${p.votos}`));
    },
  };
}
