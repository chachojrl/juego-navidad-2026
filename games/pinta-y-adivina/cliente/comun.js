import { h, cifra } from '/js/dom.js';
import { icono } from '/js/iconos.js';
export const EQ = { estrellas: { nombre: 'Estrellas', icono: 'estrella' }, abetos: { nombre: 'Abetos', icono: 'abeto' } };
export const LISTA = ['estrellas', 'abetos'];
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const marcador = (p) => h('div', { class: 'pin-marcador', 'data-k': 'marcador' }, LISTA.map((e) => h('div', { 'data-k': e, class: `pin-marca eq-${e}` }, icono(EQ[e].icono), h('span', null, EQ[e].nombre), h('strong', null, cifra(p.puntos[e])))));
export const COLORES = [['Negro', '#14282b'], ['Rojo', '#d02c3c'], ['Amarillo', '#f2a900'], ['Verde', '#2f8f62'], ['Azul', '#1f6fb5'], ['Marrón', '#8a5236'], ['Rosa', '#ec7fa9'], ['Goma', '#ffffff']];
export const GROSORES = [['Fino', 7], ['Medio', 16], ['Gordo', 40]];
export const ANCHO = 1000, ALTO = 750;
const id = (e) => `pin-${e}`;
export const lienzo = (e, quien, props = {}) => h('canvas', { id: id(e), 'data-k': `l-${e}`, 'data-fijo': true, class: 'pin-lienzo', width: ANCHO, height: ALTO, role: 'img', 'aria-label': `Dibujo de ${quien || EQ[e].nombre}`, ...props });
/** Pinta un trazo desde el punto `desde`, enlazado con el anterior. */
export function rayar(g, { c, g: ancho, p }, desde = 0) {
  const i = Math.max(0, desde - 1) * 2; g.strokeStyle = COLORES[c][1]; g.lineWidth = GROSORES[ancho][1]; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[i], p[i + 1]);
  if (p.length - i === 2) g.lineTo(p[i] + 0.1, p[i + 1]); for (let k = i + 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke();
}
export function todo(el, trazos) { const g = el.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, ANCHO, ALTO); trazos.forEach((t) => rayar(g, t)); }

/** Copia local de los dos dibujos: el estado trae el dibujo entero y los efectos, los trozos nuevos. */
export function cuadernos() {
  let visto = null, d = { estrellas: [], abetos: [] }, intentos = [];
  const el = (e) => document.getElementById(id(e));
  return {
    get intentos() { return intentos; }, trazos: (e) => d[e],
    /** Con cada estado nuevo. `salvo` es el equipo que se está dibujando en este móvil. */
    estado(p, salvo = null) {
      if (visto === p) return; visto = p; intentos = [...p.intentos];
      for (const e of LISTA) if (e !== salvo) { d[e] = p.trazos ? p.trazos[e].map((t) => ({ ...t, p: [...t.p] })) : []; const x = el(e); if (x) x._hecho = false; }
    },
    /** Después de repintar: rellena los lienzos recién creados o anticuados. */
    volcar(salvo = null) { queueMicrotask(() => LISTA.forEach((e) => { const x = el(e); if (x && e !== salvo && !x._hecho) { todo(x, d[e]); x._hecho = true; } })); },
    /** Devuelve true si el efecto era de un dibujo o un intento. */
    efecto(e, salvo = null) {
      if (e.tipo === 'intento') { intentos = [...intentos, e].slice(-6); return true; }
      if (!['trazo', 'deshacer', 'borrar'].includes(e.tipo)) return false; if (!visto || e.n !== visto.nFase || e.equipo === salvo) return true;
      const l = d[e.equipo], x = el(e.equipo);
      if (e.tipo === 'trazo') { if (e.t === l.length && e.d === 0) l.push({ c: e.c, g: e.g, p: [...e.p] }); else if (l[e.t] && l[e.t].p.length === e.d * 2) l[e.t].p.push(...e.p); else return true; if (x) rayar(x.getContext('2d'), l[e.t], e.d); return true; }
      if (e.tipo === 'deshacer') l.pop(); else l.length = 0; if (x) todo(x, l); return true;
    },
  };
}
export const sonido = (api, e) => { const s = { final: 'final', acierto: 'conquista', tiempo: 'fallo', intento: e.casi ? 'comodin' : null }[e.tipo]; if (s) api.sonidos.tocar(s); };
export const intento = (x, i) => h('li', { 'data-k': `${i}-${x.nombre}-${x.texto}`, class: `eq-${x.equipo} ${x.casi ? 'casi' : ''}` }, h('span', null, icono(EQ[x.equipo].icono), x.nombre), h('strong', null, x.texto), x.casi && h('em', null, '¡Casi!'));
export const podio = (p, yo, max = 99) => h('ol', { class: 'pin-tabla', 'data-k': 'tabla' }, p.podio.gente.slice(0, max).map((g) => h('li', { 'data-k': g.id, class: `eq-${g.equipo} ${g.id === yo ? 'yo' : ''}` }, h('span', null, icono(EQ[g.equipo].icono), h('strong', null, g.nombre)), h('span', null, `${plural(g.adivina, 'adivinado', 'adivinados')}, ${plural(g.entendidos, 'dibujo entendido', 'dibujos entendidos')}`))));
