import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, plural, marcador, rondas, saco, acertadas, premios, tabla, sonido } from './comun.js';

export function crearVista(api) {
  let ocupado = false, fase = null;
  const enviar = async (t, d) => { if (ocupado) return; ocupado = true; api.sonidos.tocar('toque'); try { await api.enviar(t, d); if (d && d.n) await new Promise((r) => setTimeout(r, 350)); } finally { ocupado = false; } }; // el respiro evita que un doble toque valga para la tarjeta siguiente
  function escribir(p, y) {
    const e = y.escribe;
    if (e.mias) return h('section', { class: 'saco-caja', 'data-k': 'hecho', role: 'status' }, h('p', null, 'Tus palabras ya están en el saco:'), h('ul', { class: 'saco-acertadas' }, e.mias.map((t) => h('li', null, t))), p.progreso && h('p', { class: 'nota' }, `${p.progreso.hechos} de ${p.progreso.total} listos`));
    return h('form', { class: 'saco-caja', 'data-k': 'form', onsubmit: (ev) => { ev.preventDefault(); enviar('escribir', { palabras: [...ev.currentTarget.querySelectorAll('input')].map((i) => i.value) }); } },
      Array.from({ length: e.cuantas }, (_, i) => h('label', { 'data-k': `l${i}` }, `Palabra ${i + 1}`, h('input', { name: `p${i}`, maxlength: 32, autocomplete: 'off' }))), h('p', { class: 'nota' }, 'Valen anécdotas y personas de la familia. ' + (p.distintas ? 'Se repartirán entre las tres rondas.' : 'Todas saldrán en las tres rondas.')), h('button', { type: 'submit', class: 'boton grande' }, 'Al saco'));
  }
  const tarjeta = (y) => h('p', { class: 'saco-tarjeta', 'data-k': `t${y.carta.n}`, 'aria-live': 'assertive' }, y.carta.texto);
  function turno(p, y) {
    if (y.papel === 'actor') { const n = y.carta.n; return h('section', { class: 'saco-caja', 'data-k': 'actor' }, tarjeta(y), h('button', { type: 'button', class: 'boton saco-si', 'data-k': 'si', onclick: () => enviar('acertada', { n }) }, '¡Acertada!'),
      h('div', { class: 'saco-dos', 'data-k': 'dos' }, h('button', { type: 'button', class: 'boton claro', 'data-k': 'pasar', disabled: y.ultima, onclick: () => enviar('pasar', { n }) }, 'Pasar'), h('button', { type: 'button', class: 'boton claro', 'data-k': 'des', disabled: !p.turno.aciertos.length, onclick: () => enviar('deshacer', { n }) }, 'Deshacer')), h('p', { class: 'nota' }, `Llevas ${plural(p.turno.aciertos.length, 'acierto', 'aciertos')}.`), saco(p)); }
    if (y.papel === 'rival') { const f = y.falta; return h('section', { class: 'saco-caja', 'data-k': 'rival' }, h('p', { class: 'nota' }, 'La palabra es:'), tarjeta(y), h('button', { type: 'button', class: `boton grande ${f.mia ? 'claro' : ''}`, 'data-k': 'falta', 'aria-pressed': String(f.mia), onclick: () => enviar('falta', { n: y.carta.n }) }, f.mia ? 'Retirar la falta' : '¡Falta!'), h('p', { class: 'nota', role: 'status' }, f.votos ? `${f.votos} de ${f.hacenFalta} votos para pitar falta` : `Ronda ${p.ronda + 1}: ${p.regla.regla}`), acertadas(p)); }
    return h('section', { class: 'saco-caja', 'data-k': 'equipo' }, h('p', { class: 'saco-grande' }, plural(p.turno.aciertos.length, 'acierto', 'aciertos')), acertadas(p), saco(p));
  }
  function cuerpo(p, y, estado) {
    switch (p.fase) {
      case 'escribir': return escribir(p, y);
      case 'ronda': return h('section', { class: 'saco-caja', 'data-k': 'ronda' }, rondas(p), saco(p));
      case 'preparar': return h('section', { class: 'saco-caja', 'data-k': 'prep' }, rondas(p), y.papel === 'actor' ? h('button', { type: 'button', class: 'boton grande', onclick: () => enviar('listo') }, 'Estoy listo') : h('p', { class: 'nota' }, `Empieza cuando ${p.actor.nombre} pulse «Estoy listo».`));
      case 'turno': return turno(p, y);
      case 'finTurno': return h('section', { class: 'saco-caja', 'data-k': 'fin' }, acertadas(p), saco(p));
      case 'podio': { const yo = p.podio.gente.find((g) => g.id === estado.yo.id); return h('section', { class: 'saco-caja', 'data-k': 'podio' }, yo && h('p', { class: `saco-tuya eq-${yo.equipo}` }, `${yo.nombre}, tu equipo acertó ${plural(yo.aciertos, 'palabra', 'palabras')} contigo explicando.`), premios(p), tabla(p)); }
      default: return null;
    }
  }
  return {
    pintar(estado) {
      const p = estado.juego, y = estado.yo.juego; if (fase !== p.nFase) { fase = p.nFase; window.scrollTo(0, 0); }
      if (!y || !y.equipo) return h('section', { class: 'saco-caja', 'data-k': 'sin' }, h('h1', null, 'La partida ya ha empezado'), h('p', null, 'Elige equipo para entrar.'), h('div', { class: 'equipos' }, LISTA.map((e) => h('button', { type: 'button', 'data-k': e, class: `equipo eq-${e}`, onclick: () => api.elegirEquipo(e) }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre)))));
      return [marcador(p), h('div', { class: `saco-consigna eq-${y.equipo}`, 'data-k': 'consigna' }, h('p', null, icono(EQ[y.equipo].icono), `Vas con ${EQ[y.equipo].nombre}`), h('h1', { 'aria-live': 'polite' }, y.instruccion)), h('div', { 'data-k': `f${p.nFase}` }, cuerpo(p, y, estado))];
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); },
  };
}
