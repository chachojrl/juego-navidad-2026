import { h } from '/js/dom.js';
import { casa } from '/js/pueblo.js';
import { avatar } from '/js/avatares.js';
import { signo, cronica, finManga, sonido, plural } from './comun.js';

export function crearVista(api) {
  let nieve = [], fase = null;
  function pueblo(p, gente) {
    const caen = p.resultado ? p.resultado.caen.map((x) => x.id) : [];
    return h('section', { class: `pueblo ${gente.length > 18 ? 'chico' : gente.length > 9 ? 'medio' : ''}`, 'data-k': 'pueblo', 'aria-label': 'Quién sigue en pie' }, h('div', { class: 'barrio', 'data-k': 'b', vars: { '--n': '2' } }, h('ul', null, gente.map((j) => {
      const c = casa({ ...j, conectado: !!p.vidas[j.id] }, 'ha caído'); if (p.contestado.includes(j.id)) c.classList.add('pie-listo'); if (caen.includes(j.id)) c.classList.add('pie-cae'); if (nieve.some((x) => x.a === j.id)) c.classList.add('pie-tocada'); if (p.fin && p.fin.ganan.some((x) => x.id === j.id)) c.classList.add('pie-gana');
      return c;
    }))));
  }
  function cuerpo(p, gente) {
    if (p.fase === 'podio') { const l = p.podio.gente.slice(0, 10); return h('ol', { class: 'pie-tabla', 'data-k': 'tabla' }, l.map((g, i) => h('li', { 'data-k': g.id, class: p.ganadores.includes(g.id) ? 'yo' : '' }, h('span', null, avatar(gente.find((j) => j.id === g.id)?.avatar), `${i + 1}. ${g.nombre}`), h('span', null, plural(g.mangas, 'manga', 'mangas')), h('strong', null, String(g.puntos))))); }
    const r = p.resultado;
    return [h('p', { class: 'pie-frase', 'data-k': `fr${p.manga}-${p.n}` }, p.frase),
      r ? h('div', { class: 'pie-sale', 'data-k': 'sale' }, h('p', { class: `pie-veredicto ${r.verdad ? 'si' : 'no'}` }, signo(r.verdad), h('strong', null, p.titulo)), h('div', null, h('p', null, r.explica), h('p', null, h('strong', null, cronica(p)), ` Verdadero: ${r.si}. Falso: ${r.no}.`)))
        : h('p', { class: 'pie-estado', 'data-k': 'estado' }, `Han contestado ${p.progreso.hechos} de ${p.progreso.total}.`, nieve.length > 0 && h('span', null, ` ${nieve.at(-1).de} le tira nieve a ${nieve.at(-1).para}.`)),
      finManga(p), pueblo(p, gente)];
  }
  return {
    pintar(e) {
      const p = e.juego; if (fase !== p.nFase) { fase = p.nFase; nieve = []; }
      return h('div', { class: 'pie-tele', 'data-k': 'tele' }, h('div', { class: 'pie-cabeza', 'data-k': 'c' }, h('h1', { 'aria-live': 'polite', class: p.fase === 'veredicto' ? 'solo-lector' : '' }, p.titulo), p.fase !== 'podio' && h('p', null, `Manga ${p.manga} de ${p.mangas}. ${p.quedan === 1 ? 'Queda 1' : `Quedan ${p.quedan}`} en pie`)), h('div', { class: 'pie-cuerpo', 'data-k': p.fase === 'podio' ? 'podio' : 'juego' }, cuerpo(p, e.sala.jugadores)));
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'bola') { nieve.push(e); setTimeout(() => { nieve = nieve.filter((x) => x !== e); api.repintar(); }, 1700); api.repintar(); } if (e.tipo === 'manga') api.confeti({ cantidad: 120 }); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); },
  };
}
