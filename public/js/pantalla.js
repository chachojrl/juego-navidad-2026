import { h, pintar, menosMovimiento } from './dom.js';
import { conectar, codigoDeRuta } from './conexion.js';
import { reloj, ponerTiempo, alUltimosSegundos } from './reloj.js';
import { sonidos } from './sonidos.js';
import { confeti } from './confeti.js';
import { icono } from './iconos.js';
import { vistaGala, efectoGala } from './gala.js';

const codigo = codigoDeRuta(); const raiz = document.getElementById('pantalla');
let estado = null, catalogo = [], url = '', error = '', cortado = false, vista = null, vistaDe = null, cargando = null, cerrada = false;
const { socket } = (() => {
  const c = conectar(async () => { cortado = false; const r = await c0().pedir('tele:conectar', { codigo }); if (r.ok) { catalogo = r.catalogo; url = r.url; error = ''; } else if (!r.corte) error = r.error; ver(); });
  function c0() { return c; }
  return c;
})();
socket.on('estado', (e) => { estado = e; ponerTiempo(e.sala.tiempo); ver(); });
socket.on('efecto', (e) => { if (efectoGala(e, true)) return; if (vista && vista.efecto) vista.efecto(e); });
socket.on('aviso', (t) => { const n = h('p', { class: 'aviso' }, t); document.getElementById('avisos').appendChild(n); setTimeout(() => n.remove(), 6000); });
socket.on('fuera', () => { cerrada = true; socket.disconnect(); ver(); });
socket.on('disconnect', () => { cortado = true; ver(); });
alUltimosSegundos(() => sonidos.tocar('tic'));

async function preparar(id) {
  if (cargando === id) return; cargando = id;
  try {
    if (!document.querySelector(`link[data-juego="${id}"]`)) document.head.appendChild(h('link', { rel: 'stylesheet', href: `/juegos/${id}/estilos.css`, 'data-juego': id }));
    const m = await import(`/juegos/${id}/tele.js`); vista = m.crearVista({ sonidos, confeti, menosMovimiento, repintar: ver }); vistaDe = id; ver();
  } catch (x) { console.error(x); } finally { cargando = null; }
}
const pie = () => h('footer', { class: 'tele-pie', 'data-k': 'pie' }, h('span', null, 'Entra en ', h('strong', null, `${url.replace(/^https?:\/\//, '')}`), ' con el código ', h('strong', { class: 'codigo' }, codigo)), reloj(),
  h('button', { type: 'button', class: 'mini', 'aria-pressed': String(sonidos.activo), onclick: () => { sonidos.alternar(); ver(); } }, icono(sonidos.activo ? 'sonido' : 'silencio'), sonidos.activo ? 'Con sonido' : 'Sin sonido'),
  document.fullscreenEnabled && !document.fullscreenElement && h('button', { type: 'button', class: 'mini', onclick: () => document.documentElement.requestFullscreen().catch(() => {}) }, 'Pantalla completa'));
document.addEventListener('fullscreenchange', ver);

function vestibulo() {
  const s = estado.sala, m = catalogo.find((j) => j.id === s.juegoId); const eq = (m && m.equipos) || [];
  const nombres = (l) => h('ul', { class: 'tele-nombres' }, l.map((j) => h('li', { 'data-k': j.id, class: j.conectado ? '' : 'ausente' }, j.nombre)));
  return h('main', { class: 'tele-vestibulo', 'data-k': 'v' },
    h('section', { class: 'tele-entrada' }, h('h1', null, m ? m.nombre : 'Nochebuena 2026'), h('img', { class: 'qr', src: `/qr/${codigo}.svg`, alt: `Código QR para entrar en la sala ${codigo}` }), h('p', { class: 'codigo enorme' }, codigo), h('p', null, `Escanead el código o abrid ${url.replace(/^https?:\/\//, '')}`)),
    h('section', { class: 'tele-gente' }, m && m.ayuda && h('div', { class: 'tele-objetivo', 'data-k': 'obj' }, h('h2', null, 'Objetivo'), h('p', null, m.ayuda.objetivo), h('ol', { class: 'pasos' }, m.ayuda.resumen.map((t) => h('li', null, t)))), eq.map((e) => h('div', { 'data-k': e.id, class: `tele-equipo eq-${e.id}`, vars: e.color ? { '--color': e.color } : null }, h('h2', null, icono(e.icono), e.nombre), nombres(s.jugadores.filter((j) => j.equipo === e.id)))),
      s.jugadores.some((j) => !eq.some((e) => e.id === j.equipo)) && h('div', { 'data-k': 'sin', class: 'tele-equipo' }, h('h2', null, eq.length ? 'Eligiendo equipo' : 'En la sala'), nombres(s.jugadores.filter((j) => !eq.some((e) => e.id === j.equipo)))),
      s.jugadas > 0 && h('div', { 'data-k': 'rk', class: 'tele-equipo' }, h('h2', null, 'Ranking de la noche'), h('ol', { class: 'ranking' }, [...s.jugadores].sort((a, b) => b.puntos - a.puntos).slice(0, 5).map((j) => h('li', { 'data-k': j.id }, h('span', null, j.nombre), h('strong', null, String(j.puntos))))))));
}
function ver() {
  if (cerrada || error) { pintar(raiz, h('main', { class: 'centrado', 'data-k': 'x' }, h('h1', null, cerrada ? 'La sala se ha cerrado' : 'No encuentro esa sala'), h('p', null, cerrada ? '¡Gracias por jugar! Feliz Nochebuena.' : error), h('p', null, h('a', { class: 'boton', href: '/' }, 'Ir al inicio')))); return; }
  if (!estado) { pintar(raiz, h('main', { class: 'centrado', 'data-k': 'e' }, h('p', { role: 'status' }, 'Conectando con la sala…'))); return; }
  let cuerpo; const s = estado.sala;
  if (s.gala) { cuerpo = vistaGala(s.gala); vista = null; vistaDe = null; } else if (!estado.juego) { cuerpo = vestibulo(); vista = null; vistaDe = null; } else if (vista && vistaDe === s.juegoId) cuerpo = h('main', { class: `juego-${s.juegoId} tele-juego`, 'data-k': 'j' }, vista.pintar(estado)); else { cuerpo = h('main', { class: 'centrado', 'data-k': 'c' }, h('p', null, 'Preparando el juego…')); preparar(s.juegoId); }
  pintar(raiz, cuerpo, (s.pausa || cortado) && h('div', { class: 'tele-pausa', 'data-k': 'p', role: 'status' }, h('strong', null, cortado ? 'Reconectando…' : 'En pausa')), pie());
}
ver();
