import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, TIPO, marcador, tableros, laPista, casilla, estilo, sonido, plural } from './comun.js';

export function crearVista(api) {
  let ocupado = false, fase = null, elegida = null, numero = 2, paso = null;
  const enviar = async (t, d) => { if (ocupado) return null; ocupado = true; api.sonidos.tocar('toque'); try { return await api.enviar(t, d); } finally { ocupado = false; } };
  const elegir = (v) => { elegida = elegida === v ? null : v; api.repintar(); };
  const votar = async (p, valor) => { const r = await enviar('votar', { n: p.n, valor }); if (r) { elegida = null; api.repintar(); } };
  function capitanes(p, y) {
    const cap = p.capitanes[y.equipo];
    return h('section', { class: 'cod-caja', 'data-k': 'caps' }, h('p', null, cap ? `Vuestro capitán: ${cap}.` : 'El capitán ve la clave y da las pistas. Los demás adivinan.'), (!cap || y.capitan) && h('button', { type: 'button', class: `boton grande ${y.capitan ? 'claro' : ''}`, onclick: () => enviar('capitan') }, y.capitan ? 'Mejor que sea otro' : 'Yo soy el capitán'), h('p', { class: 'nota' }, 'Si nadie se ofrece, se elige al azar.'));
  }
  const rejilla = (p, y) => h('ul', { class: 'cod-tablero', 'data-k': 'tablero', 'aria-label': 'Palabras' }, p.casillas.map((c, i) => { const clave = y.clave && y.clave[i]; const jugable = p.fase === 'adivinar' && y.puede && !c.vista;
    return h('li', { 'data-k': c.texto }, jugable ? h('button', { type: 'button', class: `${estilo(c, clave)} ${elegida === i ? 'elegida' : ''} ${y.voto === i ? 'mia' : ''}`, 'aria-pressed': String(elegida === i || y.voto === i), onclick: () => elegir(i) }, casilla(c, clave)) : h('div', { class: estilo(c, clave) }, casilla(c, clave))); }));
  const formulario = () => h('form', { class: 'cod-dar', 'data-k': 'dar', onsubmit: (ev) => { ev.preventDefault(); enviar('pista', { texto: ev.currentTarget.elements.texto.value, numero }); } },
    h('label', null, 'Tu pista, una sola palabra', h('input', { name: 'texto', maxlength: 20, autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'send' })),
    h('fieldset', { class: 'cod-numero' }, h('legend', null, '¿Para cuántas palabras?'), h('div', null, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => h('button', { type: 'button', 'data-k': String(n), 'aria-pressed': String(numero === n), class: `cod-n ${numero === n ? 'elegida' : ''}`, onclick: () => { numero = n; api.repintar(); } }, String(n))))),
    h('button', { type: 'submit', class: 'boton grande' }, 'Dar la pista'));
  function voto(p, y) {
    const v = p.votacion; const donde = elegida === 'plantarse' ? 'plantarse' : elegida !== null && p.casillas[elegida] && !p.casillas[elegida].vista ? elegida : null; const mio = donde !== null && y.voto === donde;
    return h('div', { class: 'cod-votar', 'data-k': 'votar' }, h('p', { class: 'nota', role: 'status' }, `Se destapa con ${plural(v.hacenFalta, 'voto', 'votos')}. ${p.intentos === 1 ? 'Os queda 1 intento.' : `Os quedan ${p.intentos} intentos.`}`), h('div', { class: 'cod-dos' },
      h('button', { type: 'button', class: 'boton', 'data-k': 'si', disabled: donde === null || donde === 'plantarse', onclick: () => votar(p, donde) }, donde === null || donde === 'plantarse' ? 'Toca una palabra' : mio ? 'Quitar mi voto' : `Votar «${p.casillas[donde].texto}»`),
      h('button', { type: 'button', class: 'boton claro', 'data-k': 'no', 'aria-pressed': String(y.voto === 'plantarse'), onclick: () => votar(p, 'plantarse') }, y.voto === 'plantarse' ? 'No plantarse' : 'Plantarse', v.plantarse > 0 && ` (${v.plantarse})`)));
  }
  const leyenda = () => h('ul', { class: 'cod-leyenda', 'data-k': 'ley', 'aria-label': 'Qué significa cada color' }, Object.entries(TIPO).map(([t, x]) => h('li', { 'data-k': t }, h('span', { class: `cod-muestra s-${t}` }, icono(x.icono)), x.nombre)));
  function podio(p) { const c = p.podio.capitan; return h('section', { class: 'cod-caja', 'data-k': 'podio' }, LISTA.map((e) => h('p', { 'data-k': e, class: `cod-total eq-${e}` }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre), h('span', null, `${plural(p.podio.palabras[e], 'palabra', 'palabras')}, ${plural(p.ganados[e], 'tablero', 'tableros')}`))), c.length > 0 && h('p', { class: 'cod-premio' }, h('span', null, 'Mejores pistas'), h('strong', null, c.map((x) => x.nombre).join(' y ')), h('span', null, plural(c[0].pistas, 'palabra acertada', 'palabras acertadas')))); }
  return {
    pintar(estado) {
      const p = estado.juego, y = estado.yo.juego; if (fase !== p.nFase) { fase = p.nFase; window.scrollTo(0, 0); } if (paso !== p.n) { paso = p.n; elegida = null; }
      if (!y || !y.equipo) return h('section', { class: 'cod-caja', 'data-k': 'sin' }, h('h1', null, 'La partida ya ha empezado'), h('p', null, 'Elige equipo para entrar.'), h('div', { class: 'equipos' }, LISTA.map((e) => h('button', { type: 'button', 'data-k': e, class: `equipo eq-${e}`, onclick: () => api.elegirEquipo(e) }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre)))));
      const cabeza = [marcador(p), h('div', { class: `cod-consigna eq-${y.equipo}`, 'data-k': 'consigna' }, h('p', null, icono(EQ[y.equipo].icono), `Vas con ${EQ[y.equipo].nombre}${y.capitan ? ', eres el capitán' : ''}`), h('h1', { 'aria-live': 'polite' }, y.instruccion), p.relato && h('p', { class: 'cod-relato', role: 'status', 'data-k': 'rel' }, p.relato), y.sabe && h('p', { class: 'nota' }, 'Has visto la clave: en este tablero no votas.'))];
      if (p.fase === 'capitanes') return [cabeza, capitanes(p, y), h('div', { class: 'cod-caja', 'data-k': 't' }, tableros(p))];
      if (p.fase === 'podio') return [cabeza, podio(p)];
      return [cabeza, h('section', { class: 'cod-caja', 'data-k': 'juego' }, laPista(p), p.fase === 'pista' && y.puede && formulario(), rejilla(p, y), y.clave && leyenda(), p.fase === 'finTablero' && leyenda(), tableros(p)), p.fase === 'adivinar' && y.puede && voto(p, y)];
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); },
  };
}
