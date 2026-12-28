import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, COLORES, GROSORES, marcador, lienzo, cuadernos, intento, podio, sonido } from './comun.js';
import { crearPincel } from './pincel.js';

export function crearVista(api) {
  let ocupado = false, fase = null, mio = null, yo = null; const cuadros = cuadernos(); const pincel = crearPincel(api, () => api.repintar());
  const enviar = async (t, d) => { if (ocupado) return null; ocupado = true; api.sonidos.tocar('toque'); try { return await api.enviar(t, d); } finally { ocupado = false; } };
  const rival = (e) => LISTA.find((x) => x !== e);
  const nombre = (p, e) => (p.dibuja && p.dibuja[e] ? p.dibuja[e].nombre : null);
  function lapices(p, y) {
    if (y.dibuja) return h('section', { class: 'pin-caja', 'data-k': 'mio' }, h('p', null, 'Te toca dibujar esto:'), h('p', { class: 'pin-palabra' }, y.palabra), h('p', { class: 'nota' }, 'Que no la vea nadie. No valen letras, números ni gestos.'), y.hecho ? h('p', { role: 'status' }, 'Esperando a la otra persona…') : h('button', { type: 'button', class: 'boton grande', onclick: () => enviar('listo', { n: p.nFase }) }, 'Ya estoy'));
    return h('section', { class: 'pin-caja', 'data-k': 'otros' }, h('ul', { class: 'pin-salen' }, LISTA.map((e) => h('li', { 'data-k': e, class: `eq-${e}` }, icono(EQ[e].icono), h('strong', null, nombre(p, e) || 'Falta gente'), h('span', null, p.dibuja[e] && p.dibuja[e].listo ? 'Ya está' : 'Preparándose')))), h('p', null, 'Prepárate para escribir lo que veas. Gana quien lo adivine antes.'));
  }
  function pintarYo(p, y) {
    return h('section', { class: 'pin-caja', 'data-k': 'pinto' }, h('p', { class: 'pin-tema' }, 'Dibuja: ', h('strong', null, y.palabra)), lienzo(y.equipo, 'tu mano', pincel.eventos),
      h('div', { class: 'pin-colores', role: 'group', 'aria-label': 'Color', 'data-k': 'col' }, COLORES.map(([t, c], i) => h('button', { type: 'button', 'data-k': t, class: pincel.color === i ? 'elegido' : '', 'aria-pressed': String(pincel.color === i), 'aria-label': t, title: t, vars: { '--c': c }, onclick: () => pincel.poner(i, null) }, t === 'Goma' && 'Goma'))),
      h('div', { class: 'pin-ajustes', 'data-k': 'aj' }, GROSORES.map(([t], i) => h('button', { type: 'button', 'data-k': t, class: `mini ${pincel.grosor === i ? 'elegido' : ''}`, 'aria-pressed': String(pincel.grosor === i), onclick: () => pincel.poner(null, i) }, t)), h('button', { type: 'button', class: 'mini', 'data-k': 'd', disabled: pincel.vacio, onclick: () => pincel.deshacer() }, 'Deshacer'), h('button', { type: 'button', class: 'mini peligro', 'data-k': 'b', disabled: pincel.vacio, onclick: () => pincel.borrar() }, 'Borrar')),
      pincel.lleno && h('p', { class: 'nota', role: 'status', 'data-k': 'll' }, 'No cabe más. Deshaz o borra para seguir.'));
  }
  function adivinar(p, y) {
    const otro = rival(y.equipo); const mios = cuadros.intentos.filter((x) => x.equipo === y.equipo).slice(-3);
    return h('section', { class: 'pin-caja', 'data-k': 'adivino' }, h('p', { class: `pin-pie eq-${y.equipo}`, 'data-k': 'p1' }, icono(EQ[y.equipo].icono), `Dibuja ${nombre(p, y.equipo) || '…'}, de tu equipo`), lienzo(y.equipo, nombre(p, y.equipo)),
      h('form', { class: 'pin-forma', 'data-k': 'forma', onsubmit: async (ev) => { ev.preventDefault(); const c = ev.currentTarget.elements.texto; if (!c.value.trim()) return; const r = await enviar('intentar', { n: p.nFase, texto: c.value }); if (r && r.ok) c.value = ''; c.focus(); } }, h('label', null, h('span', { class: 'solo-lector' }, '¿Qué es?'), h('input', { name: 'texto', maxlength: 32, autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'send', placeholder: '¿Qué es?' })), h('button', { type: 'submit', class: 'boton' }, 'Probar')),
      h('ul', { class: 'pin-intentos', 'data-k': 'int', 'aria-label': 'Intentos de tu equipo' }, mios.map(intento)), h('p', { class: `pin-pie eq-${otro}`, 'data-k': 'p2' }, icono(EQ[otro].icono), `El del rival, ${nombre(p, otro) || '…'}`), lienzo(otro, nombre(p, otro)));
  }
  function cuadrosFin(p) {
    const r = p.resultado; return h('section', { class: 'pin-caja', 'data-k': 'fin' }, h('p', null, 'Era ', h('strong', { class: 'pin-era' }, r.palabra)), r.equipo && h('p', { class: `pin-punto eq-${r.equipo}` }, icono(EQ[r.equipo].icono), `Punto para ${EQ[r.equipo].nombre}`),
      LISTA.map((e) => [h('p', { class: `pin-pie eq-${e}`, 'data-k': `n${e}` }, icono(EQ[e].icono), nombre(p, e)), lienzo(e, nombre(p, e))]));
  }
  function cuerpo(p, y) {
    if (p.fase === 'lapices') return lapices(p, y); if (p.fase === 'pintar') return y.dibuja ? pintarYo(p, y) : adivinar(p, y); if (p.fase === 'cuadros') return cuadrosFin(p); if (p.fase === 'podio') return podio(p, yo); return null;
  }
  return {
    pintar(e) {
      const p = e.juego, y = e.yo.juego; yo = e.yo.id; if (fase !== p.nFase) { fase = p.nFase; window.scrollTo(0, 0); }
      mio = p.fase === 'pintar' && y && y.dibuja ? y.equipo : null; cuadros.estado(p, mio); if (mio) pincel.ronda(p.nFase, p.trazos[mio]); else pincel.parar(); cuadros.volcar(mio); if (mio) queueMicrotask(() => pincel.montar(document.getElementById(`pin-${mio}`)));
      if (!y || !y.equipo) return h('section', { class: 'pin-caja', 'data-k': 'sin' }, h('h1', null, 'La partida ya ha empezado'), h('p', null, 'Elige equipo para entrar.'), h('div', { class: 'equipos' }, LISTA.map((q) => h('button', { type: 'button', 'data-k': q, class: `equipo eq-${q}`, onclick: () => api.elegirEquipo(q) }, icono(EQ[q].icono), h('strong', null, EQ[q].nombre)))));
      const pintando = p.fase === 'pintar';
      return h('div', { class: 'pin', 'data-k': 'pin' }, !pintando && marcador(p), h('h1', { 'data-k': 't', class: pintando ? 'solo-lector' : '', 'aria-live': 'polite' }, y.dibuja && p.fase === 'lapices' ? 'Te toca dibujar' : p.titulo), !pintando && p.fase !== 'podio' && h('p', { class: 'nota', 'data-k': 'r' }, `Palabra ${p.n} de ${p.total}`), h('div', { 'data-k': `f${p.nFase}-${mio ? 'yo' : ''}` }, cuerpo(p, y)));
    },
    efecto(e) { const era = cuadros.efecto(e, mio); if (e.tipo === 'intento') api.repintar(); if (!era) { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); } },
    desmontar() { pincel.parar(); },
  };
}
