import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, marcador, rondas, saco, acertadas, premios, tabla, sonido, plural } from './comun.js';

export function crearVista(api) {
  function cuerpo(p) {
    switch (p.fase) {
      case 'escribir': return p.progreso && h('p', { class: 'saco-grande' }, `${p.progreso.hechos} de ${p.progreso.total} listos`);
      case 'ronda': return [rondas(p), saco(p)];
      case 'preparar': return [h('p', { class: `saco-actor eq-${p.equipo}` }, icono(EQ[p.equipo].icono), p.actor.nombre), rondas(p), saco(p)];
      case 'turno': case 'finTurno': return [h('p', { class: `saco-actor eq-${p.equipo}` }, icono(EQ[p.equipo].icono), plural(p.turno.aciertos.length, 'acierto', 'aciertos')), p.fase === 'turno' && h('p', { class: 'saco-regla' }, h('strong', null, `${p.regla.nombre}. `), p.regla.regla), acertadas(p), saco(p)];
      case 'podio': return [premios(p), tabla(p)];
      default: return null;
    }
  }
  return {
    pintar(estado) { const p = estado.juego; return h('div', { class: 'saco-tele', 'data-k': 'tele' }, marcador(p), h('h1', { 'aria-live': 'polite', 'data-k': 'ins' }, p.instruccion), h('div', { class: 'saco-tele-cuerpo', 'data-k': `f${p.nFase}` }, cuerpo(p))); },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ ms: 7000, cantidad: 260 }); else if (e.tipo === 'fin-turno' && e.puntos > 2) api.confeti({ ms: 1800, cantidad: 50 }); },
  };
}
