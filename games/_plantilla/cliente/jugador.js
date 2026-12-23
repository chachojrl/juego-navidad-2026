import { h } from '/js/dom.js';

/** `pintar` describe la pantalla completa; el núcleo cambia solo lo necesario. */
export function crearVista(api) {
  return {
    pintar(estado) {
      const p = estado.juego, yo = estado.yo.juego;
      if (p.fase === 'final') return h('section', { class: 'centrado' }, h('h1', null, `Has conseguido ${yo.puntos} puntos`));
      return h('section', { class: 'mi-juego' }, h('h1', { 'aria-live': 'polite' }, p.texto),
        p.opciones.map((texto, i) => h('button', { type: 'button', class: `boton grande ${yo.voto === i ? '' : 'claro'}`, disabled: p.fase !== 'pregunta' || yo.voto !== null, onclick: () => api.enviar('votar', { opcion: i }) }, texto)),
        p.fase === 'resultado' && h('p', null, p.ganadora === null ? 'Empate: nadie puntúa.' : `La mayoría ha elegido «${p.opciones[p.ganadora]}».`));
    },
  };
}
