import { h } from '/js/dom.js';
import { avatar } from '/js/avatares.js';
import { plural, sonido, dibujoDe, corona } from './comun.js';

export function crearVista(api) {
  let fase = null, marcado = null;
  async function votar(p, id) { if (marcado === id) return; marcado = id; api.sonidos.tocar('toque'); api.repintar(); const r = await api.enviar('elegir', { n: p.nFase, valor: id }); if (r && !r.ok && fase === p.nFase) { marcado = null; api.repintar(); } }
  function cuerpo(p, y, e) {
    const cara = (id) => avatar(dibujoDe(e, id));
    if (p.fase === 'elige') { const v = marcado || y.voto;
      return [h('ul', { class: `qdn-caras ${p.caras.length > 6 ? 'muchas' : ''}`, 'data-k': 'l' }, p.caras.map((c) => h('li', { 'data-k': c.id }, h('button', { type: 'button', class: `qdn-cara ${v === c.id ? 'elegido' : v ? 'otra' : ''}`, 'aria-pressed': String(v === c.id), onclick: () => votar(p, c.id) }, cara(c.id), h('span', null, c.id === e.yo.id ? `${c.nombre} (tú)` : c.nombre))))),
        h('p', { class: 'nota', role: 'status', 'data-k': 'n' }, v ? `Votado. Puedes cambiarlo. Van ${p.progreso.hechos} de ${p.progreso.total}.` : 'El voto es secreto.')]; }
    if (p.fase === 'sale') { const r = p.resultado; const l = [...p.caras].sort((a, b) => r.votos[b.id] - r.votos[a.id]).filter((c) => r.votos[c.id]).slice(0, 5);
      return [h('p', { class: `qdn-mio ${y.gana ? 'bien' : ''}`, 'data-k': 'm' }, y.soyYo ? '¡Eres tú! ' : '', y.gana ? `Sumas ${y.gana} puntos.` : y.hecho ? 'Esta vez no sumas.' : 'No has votado.'),
        h('ol', { class: 'qdn-votos', 'data-k': 'v' }, l.map((c) => h('li', { 'data-k': c.id, class: r.primeros.includes(c.id) ? 'primera' : '' }, cara(c.id), h('span', null, c.nombre), h('strong', null, plural(r.votos[c.id], 'voto', 'votos')))))]; }
    if (p.fase === 'podio') return [y.titulos && y.titulos.length > 0 && h('section', { class: 'qdn-titulos', 'data-k': 'ti' }, h('h2', null, 'Según la familia, eres tú:'), h('ul', null, y.titulos.map((t, i) => h('li', { 'data-k': String(i) }, corona(), h('span', null, t))))),
      h('ol', { class: 'qdn-tabla', 'data-k': 'tabla' }, p.podio.gente.map((g, i) => h('li', { 'data-k': g.id, class: g.id === e.yo.id ? 'yo' : '' }, h('span', null, `${i + 1}. ${g.nombre}`), h('strong', null, String(g.puntos)))))];
    return null;
  }
  return {
    pintar(e) {
      const p = e.juego, y = e.yo.juego; if (fase !== p.nFase) { fase = p.nFase; marcado = null; window.scrollTo(0, 0); }
      return h('div', { class: 'qdn-movil', 'data-k': 'qdn' }, p.fase !== 'podio' && h('p', { class: 'qdn-datos', 'data-k': 'd' }, h('span', null, `Pregunta ${p.n} de ${p.total}`), p.doble && h('span', { class: 'qdn-doble' }, 'Vale doble'), h('strong', null, plural(y.puntos, 'punto', 'puntos'))),
        p.pregunta && h('h1', { class: 'qdn-pregunta', 'data-k': `p${p.n}` }, p.pregunta), p.fase !== 'elige' && h('p', { class: 'qdn-sale', 'data-k': 't', 'aria-live': 'polite' }, p.titulo), h('div', { class: 'qdn-cuerpo', 'data-k': `f${p.nFase}` }, cuerpo(p, y, e)));
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); },
  };
}
