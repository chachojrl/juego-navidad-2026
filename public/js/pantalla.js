import { h, pintar, menosMovimiento, cifra } from './dom.js';
import { conectar, codigoDeRuta } from './conexion.js';
import { reloj, ponerTiempo, alUltimosSegundos } from './reloj.js';
import { sonidos } from './sonidos.js';
import { confeti } from './confeti.js';
import { icono } from './iconos.js';
import { avatar } from './avatares.js';
import { nieve } from './nieve.js';
import { fuegos } from './fuegos.js';
import { pueblo, presentacion } from './pueblo.js';
import { vistaGala, efectoGala } from './gala.js';

const codigo = codigoDeRuta(); const raiz = document.getElementById('pantalla');
let estado = null, catalogo = [], url = '', error = '', cortado = false, vista = null, vistaDe = null, cargando = null, cerrada = false;
const { socket } = (() => {
  const c = conectar(async () => { cortado = false; const r = await c0().pedir('tele:conectar', { codigo }); if (r.ok) { catalogo = r.catalogo; url = r.url; error = ''; } else if (!r.corte) error = r.error; ver(); });
  function c0() { return c; }
  return c;
})();
let presenta = null; // equipos cara a cara durante unos segundos al empezar
const cerrarPresenta = () => { clearTimeout(presenta); presenta = null; ver(); };
socket.on('estado', (e) => {
  const antes = estado && estado.sala.estado; estado = e; const m = catalogo.find((j) => j.id === e.sala.juegoId);
  if (antes === 'vestibulo' && e.sala.estado === 'jugando' && m && m.equipos) { clearTimeout(presenta); presenta = setTimeout(cerrarPresenta, 6000); sonidos.tocar('conquista'); }
  if (e.sala.estado !== 'jugando') { clearTimeout(presenta); presenta = null; }
  ponerTiempo(e.sala.tiempo); ver(); });
socket.on('efecto', (e) => { if (efectoGala(e, true)) return; if (vista && vista.efecto) vista.efecto(e); });
socket.on('aviso', (t) => { const n = h('p', { class: 'aviso' }, t); document.getElementById('avisos').appendChild(n); setTimeout(() => n.remove(), 6000); });
let cohetes = null; // en Nochevieja, fuegos en vez de nieve mientras se espera
const deFiesta = (activa) => { const f = globalThis.fiesta().nochevieja; nieve(activa && !f); if (activa && f && !cohetes) cohetes = fuegos(); if (!(activa && f) && cohetes) { cohetes(); cohetes = null; } };
socket.on('fuera', () => { cerrada = true; socket.disconnect(); ver(); });
socket.on('disconnect', () => { cortado = true; ver(); });
alUltimosSegundos((seg) => {
  if (estado?.juego?.sinCuenta) return; // fases de paso, demasiado cortas
  sonidos.tocar('tic'); if (menosMovimiento()) return; // el reloj de abajo ya se pone en rojo
  const n = h('div', { class: 'cuenta', 'aria-hidden': 'true' }, String(seg)); document.body.appendChild(n); setTimeout(() => n.remove(), 850);
});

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
  const s = estado.sala, m = catalogo.find((j) => j.id === s.juegoId); const eq = (m && m.equipos) || [], n = s.jugadores.length;
  return h('main', { class: 'tele-vestibulo', 'data-k': 'v' },
    h('section', { class: `tele-entrada ${m || s.jugadas ? '' : 'sola'}` }, h('h1', null, m ? m.nombre : globalThis.fiesta().titulo), h('img', { class: 'qr', src: `/qr/${codigo}.svg`, alt: `Código QR para entrar en la sala ${codigo}` }), h('p', { class: 'codigo enorme' }, codigo), h('p', null, `Escanead el código o abrid ${url.replace(/^https?:\/\//, '')}`)),
    (m || s.jugadas > 0) && h('section', { class: 'tele-gente', 'data-k': 'info' }, m && m.ayuda && h('div', { class: 'tele-objetivo', 'data-k': 'obj' }, h('h2', null, 'Objetivo'), h('p', null, m.ayuda.objetivo), n < 13 && !s.jugadas && h('ol', { class: 'pasos' }, m.ayuda.resumen.map((t) => h('li', null, t)))),
      s.jugadas > 0 && h('div', { 'data-k': 'rk', class: 'tele-equipo' }, h('h2', null, 'Ranking de la noche'), h('ol', { class: 'ranking' }, [...s.jugadores].sort((a, b) => b.puntos - a.puntos).slice(0, n > 12 ? 3 : 5).map((j) => h('li', { 'data-k': j.id }, h('span', null, avatar(j.avatar), j.nombre), h('strong', null, cifra(j.puntos))))))),
    pueblo(s.jugadores, eq));
}
function ver() {
  if (cerrada || error) { pintar(raiz, h('main', { class: 'centrado', 'data-k': 'x' }, h('h1', null, cerrada ? 'La sala se ha cerrado' : 'No encuentro esa sala'), h('p', null, cerrada ? `¡Gracias por jugar! ${globalThis.fiesta().saludo}` : error), h('p', null, h('a', { class: 'boton', href: '/' }, 'Ir al inicio')))); return; }
  if (!estado) { pintar(raiz, h('main', { class: 'centrado', 'data-k': 'e' }, h('p', { role: 'status' }, 'Conectando con la sala…'))); return; }
  let cuerpo; const s = estado.sala;
  if (s.gala) { cuerpo = vistaGala(s.gala); vista = null; vistaDe = null; } else if (!estado.juego) { cuerpo = vestibulo(); vista = null; vistaDe = null; } else if (vista && vistaDe === s.juegoId) cuerpo = h('main', { class: `juego-${s.juegoId} tele-juego`, 'data-k': 'j' }, vista.pintar(estado)); else { cuerpo = h('main', { class: 'centrado', 'data-k': 'c' }, h('p', null, 'Preparando el juego…')); preparar(s.juegoId); }
  deFiesta(!estado.juego);
  pintar(raiz, cuerpo, presenta && presentacion(catalogo.find((j) => j.id === s.juegoId), s.jugadores, cerrarPresenta), (s.pausa || cortado) && h('div', { class: 'tele-pausa', 'data-k': 'p', role: 'status' }, h('strong', null, cortado ? 'Reconectando…' : 'En pausa')), pie());
}
ver();
