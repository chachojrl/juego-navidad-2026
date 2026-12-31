import { h, pintar, menosMovimiento, cifra } from './dom.js';
import { conectar, sesion, codigoDeRuta } from './conexion.js';
import { reloj, ponerTiempo, alUltimosSegundos } from './reloj.js';
import { sonidos } from './sonidos.js';
import { confeti } from './confeti.js';
import { icono } from './iconos.js';
import { AVATARES, avatar } from './avatares.js';
import { encuadrar } from './foto.js';
import { vistaGala, efectoGala } from './gala.js';

const codigo = codigoDeRuta(); const raiz = document.getElementById('sala'); const avisos = document.getElementById('avisos');
let estado = null, catalogo = [], url = '', fuera = null, cortado = false, entrando = !sesion.leer(codigo), errorEntrada = '', panel = false, ayuda = false, confirmar = null;
let vista = null, vistaDe = null, cargando = null;

const { socket, pedir } = conectar(async () => {
  cortado = false; const s = sesion.leer(codigo);
  if (!s) { ver(); return; }
  const r = await pedir('sala:reconectar', { codigo, token: s.token });
  if (r.ok) { catalogo = r.catalogo; url = r.url; entrando = false; ver(); } else if (!r.corte) { if (r.caducada || /No hay ninguna sala/.test(r.error)) sesion.borrar(codigo); estado = null; entrando = true; errorEntrada = r.error; ver(); }
});
socket.on('estado', (e) => { estado = e; ponerTiempo(e.sala.tiempo); ver(); });
socket.on('efecto', (e) => { if (efectoGala(e, false)) return; if (vista && vista.efecto) vista.efecto(e); });
socket.on('aviso', avisar);
socket.on('fuera', (m) => { fuera = m; if (m !== 'otra-pestana') sesion.borrar(codigo); socket.disconnect(); ver(); });
socket.on('disconnect', () => { cortado = true; ver(); });
alUltimosSegundos(() => { if (estado && estado.yo.juego && estado.yo.juego.puede && !estado.yo.juego.hecho) sonidos.tocar('tic'); });

export function avisar(t) {
  const n = h('p', { class: 'aviso' }, t); avisos.appendChild(n); setTimeout(() => n.remove(), 4500);
}
async function mandar(ev, d) { const r = await pedir(ev, d); if (!r.ok) avisar(r.error); return r; }
const orden = (o, d) => mandar('anfitrion', { orden: o, ...d });

async function entrar(e) {
  e.preventDefault(); const nombre = e.currentTarget.elements.nombre.value; const r = await pedir('sala:unirse', { codigo, nombre });
  if (!r.ok) { errorEntrada = r.error; ver(); return; }
  sesion.guardar(r.codigo, { token: r.token, nombre: nombre.trim() }); catalogo = r.catalogo; url = r.url; entrando = false; errorEntrada = ''; ver();
}

// ---------- Vista del juego ----------
async function prepararVista(id) {
  if (cargando === id) return; cargando = id;
  try {
    if (!document.querySelector(`link[data-juego="${id}"]`)) document.head.appendChild(h('link', { rel: 'stylesheet', href: `/juegos/${id}/estilos.css`, 'data-juego': id }));
    const m = await import(`/juegos/${id}/jugador.js`);
    vista = m.crearVista({ enviar: (tipo, datos) => mandar('juego:accion', { tipo, datos }), elegirEquipo: (equipo) => mandar('sala:equipo', { equipo }), repintar: ver, sonidos, confeti, menosMovimiento, avisar }); vistaDe = id; ver();
  } catch (x) { console.error(x); avisar('No se ha podido cargar el juego. Recarga la página.'); } finally { cargando = null; }
}

// ---------- Piezas ----------
const manifiesto = () => catalogo.find((j) => j.id === estado.sala.juegoId);
const yo = () => estado.sala.jugadores.find((j) => j.id === estado.yo.id);
const mando = () => estado.sala.anfitrionId === estado.yo.id;
const equipoDe = (id) => ((manifiesto() || {}).equipos || []).find((e) => e.id === id);
const color = (e) => (e.color ? { '--color': e.color } : null); // el color de cada equipo lo pone su manifiesto
const chapa = (id) => { const e = equipoDe(id); return e ? h('span', { class: `chapa eq-${id}`, vars: color(e) }, icono(e.icono), e.nombre) : h('span', { class: 'chapa sin' }, 'Sin equipo'); };

function lista({ control = false, mover = true } = {}) {
  const eq = (manifiesto() || {}).equipos || [];
  return h('ul', { class: 'gente', 'data-k': 'gente' }, estado.sala.jugadores.map((j) => h('li', { 'data-k': j.id, class: j.conectado ? '' : 'ausente' },
    h('span', { class: 'gente-nombre' }, avatar(j.avatar), j.nombre, j.id === estado.sala.anfitrionId && h('span', { class: 'marca', title: 'Anfitrión' }, icono('corona'), h('span', { class: 'solo-lector' }, ' (anfitrión)')), j.id === estado.yo.id && ' (tú)', !j.conectado && h('span', { class: 'nota' }, ' sin conexión')),
    eq.length > 0 && chapa(j.equipo),
    control && h('span', { class: 'gente-control' },
      mover && eq.filter((e) => e.id !== j.equipo).map((e) => h('button', { class: 'mini', type: 'button', 'data-k': e.id, onclick: () => orden('mover', { jugador: j.id, equipo: e.id }), 'aria-label': `Pasar a ${j.nombre} a ${e.nombre}` }, `A ${e.nombre}`)),
      j.id !== estado.yo.id && j.conectado && h('button', { class: 'mini', type: 'button', 'data-k': 'm', onclick: () => pedirConfirmacion(`¿Dar el mando a ${j.nombre}? Dejarás de ser el anfitrión.`, 'Dar el mando', () => orden('ceder', { jugador: j.id })), 'aria-label': `Dar el mando a ${j.nombre}` }, 'Dar el mando'),
      j.id !== estado.yo.id && /^foto:/.test(j.avatar) && !estado.sala.gala && h('button', { class: 'mini', type: 'button', 'data-k': 'f', onclick: () => orden('quitarFoto', { jugador: j.id }), 'aria-label': `Quitar foto de ${j.nombre}` }, 'Quitar foto'),
      j.id !== estado.yo.id && h('button', { class: 'mini peligro', type: 'button', 'data-k': 'x', onclick: () => pedirConfirmacion(`¿Expulsar a ${j.nombre}?`, 'Expulsar', () => orden('expulsar', { jugador: j.id })), 'aria-label': `Expulsar a ${j.nombre}` }, 'Expulsar')))));
}
/** Solo caras y nombres: con treinta personas, la lista con botones ocupa media sala. */
const listaCorta = () => { const eq = (manifiesto() || {}).equipos || []; return h('ul', { class: 'caras', 'data-k': 'caras' }, estado.sala.jugadores.map((j) => { const e = eq.find((x) => x.id === j.equipo); return h('li', { 'data-k': j.id, class: j.conectado ? '' : 'ausente' }, avatar(j.avatar), h('span', null, j.nombre, j.id === estado.yo.id && ' (tú)', j.id === estado.sala.anfitrionId && h('span', { class: 'marca', title: 'Anfitrión' }, icono('corona'), h('span', { class: 'solo-lector' }, ' (anfitrión)')), !j.conectado && h('span', { class: 'nota' }, ' sin conexión')), e && h('span', { class: `cara-equipo eq-${e.id}`, vars: color(e) }, icono(e.icono), h('span', { class: 'solo-lector' }, e.nombre))); })); };
function pedirConfirmacion(texto, boton, fn) { confirmar = { texto, boton, fn }; ver(); const b = raiz.querySelector('.confirmar button'); if (b) b.focus(); }
const cajaConfirmar = () => confirmar && h('div', { class: 'velo encima', 'data-k': 'confirmar', onkeydown: (e) => { if (e.key === 'Escape') { confirmar = null; ver(); } } }, h('div', { class: 'ficha confirmar', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'conf-t' },
  h('h2', { id: 'conf-t' }, confirmar.texto), h('div', { class: 'fila' }, h('button', { class: 'boton claro', type: 'button', onclick: () => { confirmar = null; ver(); } }, 'Cancelar'),
    h('button', { class: 'boton', type: 'button', onclick: () => { const { fn } = confirmar; confirmar = null; fn(); ver(); } }, confirmar.boton))));

function ranking() {
  const l = [...estado.sala.jugadores].sort((a, b) => b.puntos - a.puntos); if (!estado.sala.jugadas || estado.sala.gala) return null;
  return h('section', { class: 'bloque', 'data-k': 'ranking' }, h('h2', null, 'Ranking de la noche'), h('ol', { class: 'ranking' }, l.map((j) => h('li', { 'data-k': j.id }, h('span', null, avatar(j.avatar), j.nombre), h('strong', null, cifra(j.puntos), ' puntos')))));
}
function cambiarVarias(o, v) { const l = estado.sala.opciones[o.id]; orden('opcion', { id: o.id, valor: l.includes(v) ? l.filter((x) => x !== v) : [...l, v] }); }
let avisoNombre = { t: '', mal: false };
async function cambiarNombre(e) {
  e.preventDefault(); const campo = e.currentTarget.elements.nombre; const r = await pedir('sala:nombre', { nombre: campo.value });
  avisoNombre = r.ok ? { t: `Hecho. Ahora te llamas ${r.nombre}.`, mal: false } : { t: r.error, mal: true };
  if (r.ok) { campo.value = r.nombre; sesion.guardar(codigo, { ...sesion.leer(codigo), nombre: r.nombre }); } else campo.focus();
  ver();
}
const miNombre = () => h('form', { class: 'mi-nombre', 'data-k': 'nombre', onsubmit: cambiarNombre, novalidate: true }, h('label', null, 'Mi nombre', h('input', { name: 'nombre', maxlength: 16, autocomplete: 'nickname', value: yo().nombre, 'aria-describedby': 'aviso-nombre' })), h('button', { class: 'boton claro', type: 'submit' }, 'Guardar'),
  h('p', { id: 'aviso-nombre', class: avisoNombre.mal ? 'error' : 'nota', role: 'status' }, avisoNombre.t || 'Se puede cambiar hasta que empiece el primer juego.'));
// ---------- Fotos ----------
async function elegirFoto(e) {
  const campo = e.currentTarget, archivo = campo.files[0]; campo.value = ''; if (!archivo) return;
  try { await encuadrar(archivo, async (foto) => { const r = await pedir('sala:foto', { foto }); if (r.ok) avisar('Foto puesta.'); return r.ok ? '' : r.error; }); } catch { avisar('Esa foto no se puede abrir. Prueba con otra.'); }
}
const botonFoto = (texto, extra) => h('label', { class: 'boton claro', 'data-k': texto }, texto, h('input', { type: 'file', accept: 'image/*', class: 'solo-lector', onchange: elegirFoto, ...extra }));
const miFoto = () => h('section', { class: 'bloque mi-foto', 'data-k': 'foto' }, h('div', { class: 'mi-foto-cara' }, avatar(yo().avatar), h('div', null, h('h2', null, estado.yo.foto ? 'Tu foto' : 'Ponte cara'), h('p', { class: 'nota' }, estado.yo.foto ? 'Así te ven los demás y sales en la tele.' : 'Hazte una foto y sal en los juegos y en la tele. Si no quieres, sales con tu dibujo.'))),
  h('div', { class: 'juego-botones' }, botonFoto('Hacerme una foto', { capture: 'user' }), botonFoto('Elegir una del móvil')), estado.yo.foto && h('button', { type: 'button', class: 'enlace', onclick: () => mandar('sala:foto', { foto: null }) }, 'Quitar mi foto'));
const tipoCaras = () => h('fieldset', { class: 'opcion bloque', 'data-k': 'caras-tipo' }, h('legend', null, 'Qué se ve de cada persona'), h('div', { class: 'opcion-valores' }, [['dibujos', 'Dibujos'], ['fotos', 'Fotos de cada uno']].map(([t, n]) => h('button', { type: 'button', 'data-k': t, 'aria-pressed': String(estado.sala.caras === t), class: `pestana ${estado.sala.caras === t ? 'elegido' : ''}`, onclick: () => orden('caras', { tipo: t }) }, n))));
const misDibujos = () => h('details', { class: 'dibujos', 'data-k': 'dibujos' }, h('summary', null, avatar(estado.yo.dibujo), h('span', null, estado.sala.jugadas ? 'Cambiar mi dibujo' : 'Cambiar mi nombre o mi dibujo')), !estado.sala.jugadas && miNombre(), h('div', { class: 'dibujos-todos' }, Object.entries(AVATARES).map(([id, a]) => h('button', { type: 'button', 'data-k': id, class: estado.yo.dibujo === id ? 'elegido' : '', 'aria-pressed': String(estado.yo.dibujo === id), 'aria-label': a[0], title: a[0], onclick: () => { sonidos.tocar('toque'); mandar('sala:avatar', { avatar: id }); } }, avatar(id)))));
// ---------- Elegir juego: tarjetas por grupos y, una vez elegido, solo ese ----------
let eligiendo = false;
const dibujo = (j) => (j.icono ? h('img', { class: 'juego-dibujo', src: `/juegos/${j.id}/icono.svg`, alt: '', width: 160, height: 90 }) : h('span', { class: 'juego-dibujo', 'aria-hidden': 'true' }, j.nombre.replace(/[^\p{L}\p{N}]/gu, '').charAt(0)));
async function escoger(id) { if (id !== estado.sala.juegoId && !(await orden('juego', { id })).ok) return; eligiendo = false; ver(); enfocar('.juego-elegido h2'); }
function enfocar(sel, veces = 12) { const n = raiz.querySelector(sel); if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'center' }); } else if (veces) setTimeout(() => enfocar(sel, veces - 1), 40); } // el estado nuevo llega un instante después
function elegirJuego(m) {
  const n = estado.sala.jugadores.length; const grupos = [['Por equipos', catalogo.filter((j) => j.equipos)], ['Todos contra todos', catalogo.filter((j) => !j.equipos)]].filter(([, l]) => l.length);
  return h('section', { class: 'bloque', 'data-k': 'catalogo' }, h('div', { class: 'fila' }, h('h2', { tabindex: '-1' }, '¿A qué jugamos?'), m && h('button', { type: 'button', class: 'mini', onclick: () => escoger(m.id) }, 'Volver')),
    grupos.map(([t, l]) => h('div', { class: 'juegos-grupo', 'data-k': t }, grupos.length > 1 && h('h3', null, t), h('ul', { class: 'catalogo' }, l.map((j) => h('li', { 'data-k': j.id }, h('button', { type: 'button', 'data-k': j.id, class: `juego ${m && j.id === m.id ? 'elegido' : ''}`, 'aria-pressed': String(!!m && j.id === m.id), onclick: () => escoger(j.id) }, dibujo(j), h('strong', null, j.nombre), h('span', null, n < j.minJugadores ? `Desde ${j.minJugadores} personas` : j.duracionCorta || j.duracion))))))));
}
const juegoElegido = (m, a) => h('section', { class: 'bloque juego-elegido', 'data-k': 'juego' }, h('p', { class: 'nota' }, 'Vais a jugar a'), h('div', { class: 'juego-ficha' }, dibujo(m), h('div', null, h('h2', { tabindex: '-1' }, m.nombre), h('p', { class: 'nota' }, `${m.duracion}. Desde ${m.minJugadores} personas.`))), h('p', null, m.ayuda ? m.ayuda.objetivo : m.descripcion),
  h('div', { class: 'juego-botones' }, m.ayuda && h('button', { type: 'button', class: 'boton claro', 'data-k': 'como', onclick: abrirAyuda }, icono('ayuda'), 'Cómo se juega'), a && catalogo.length > 1 && h('button', { type: 'button', class: 'boton claro', 'data-k': 'otro', onclick: () => { eligiendo = true; ver(); enfocar('[data-k="catalogo"] h2'); } }, 'Cambiar de juego')));
/** Lo que hay puesto en los ajustes, para verlo sin abrirlos. */
const resumenAjustes = (m) => m.opciones.filter((o) => o.tipo !== 'varias').slice(0, 3).map((o) => `${o.etiqueta}: ${(o.valores.find((v) => v.valor === estado.sala.opciones[o.id]) || {}).etiqueta}`).join('. ');
let gestionar = false;
function vestibulo() {
  const m = manifiesto(), s = estado.sala, a = mando(); const eq = (m && m.equipos) || [];
  return h('main', { class: `vestibulo ${s.caras === 'fotos' ? 'con-fotos' : ''}`, 'data-k': 'vestibulo' },
    h('section', { class: 'invita', 'data-k': 'invita' },
      h('div', null, h('h1', null, 'Sala ', h('span', { class: 'codigo' }, s.codigo)), h('p', null, 'Escanead el código o abrid ', h('strong', { class: 'direccion' }, `${url}/sala/${s.codigo}`)),
        h('p', null, h('a', { class: 'enlace-tele', href: `/pantalla/${s.codigo}`, target: '_blank', rel: 'noopener' }, icono('tele'), 'Abrir el tablero en otra pestaña')), h('p', { class: 'nota' }, 'En el ordenador o la tele, abrid la misma dirección y pulsad «Solo mostrar el tablero».')),
      h('img', { class: 'qr', src: `/qr/${s.codigo}.svg`, alt: `Código QR para entrar en la sala ${s.codigo}`, width: 132, height: 132 })),
    s.caras === 'fotos' && miFoto(),
    a && (!m || eligiendo) && elegirJuego(m),
    m && !(a && eligiendo) ? juegoElegido(m, a) : !m && !a && h('p', { class: 'bloque', 'data-k': 'juego' }, 'El anfitrión está eligiendo juego.'),
    eq.length > 0 && !(a && eligiendo) && h('section', { class: 'bloque', 'data-k': 'equipos' }, h('h2', null, yo().equipo ? 'Tu equipo' : 'Elige tu equipo'),
      h('div', { class: 'equipos' }, eq.map((e) => h('button', { type: 'button', 'data-k': e.id, class: `equipo eq-${e.id} ${yo().equipo === e.id ? 'elegido' : ''}`, vars: color(e), 'aria-pressed': String(yo().equipo === e.id), onclick: () => { sonidos.tocar('toque'); mandar('sala:equipo', { equipo: e.id }); } },
        icono(e.icono), h('strong', null, e.nombre), h('span', null, `${s.jugadores.filter((j) => j.equipo === e.id).length} dentro`)))),
      a && m.equiposAlAzar && s.jugadores.length > 1 && h('button', { type: 'button', class: 'boton claro', 'data-k': 'azar', onclick: () => orden('repartir') }, 'Repartir equipos al azar')),
    misDibujos(),
    a && tipoCaras(),
    a && m && !eligiendo && m.opciones.length > 0 && h('details', { class: 'ajustes', 'data-k': 'opciones' }, h('summary', null, h('strong', null, 'Ajustes de la partida'), h('span', { class: 'nota' }, resumenAjustes(m))), m.opciones.map((o) => h('fieldset', { class: 'opcion', 'data-k': o.id }, h('legend', null, o.etiqueta),
      h('div', { class: 'opcion-valores' }, o.valores.map((v) => { const varias = o.tipo === 'varias', si = varias ? s.opciones[o.id].includes(v.valor) : s.opciones[o.id] === v.valor; return h('button', { type: 'button', 'data-k': String(v.valor), 'aria-pressed': String(si), class: `pestana ${varias ? 'varias' : ''} ${si ? 'elegido' : ''}`, onclick: () => (varias ? cambiarVarias(o, v.valor) : orden('opcion', { id: o.id, valor: v.valor })) }, v.etiqueta); }))))),
    a ? m && !eligiendo && h('div', { class: 'empezar', 'data-k': 'empezar' }, s.impedimento && h('p', null, s.impedimento), h('button', { class: 'boton grande', type: 'button', disabled: !!s.impedimento, onclick: () => orden('empezar') }, 'Empezar la partida'))
      : h('p', { class: 'empezar', 'data-k': 'empezar' }, 'El anfitrión empezará cuando estéis todos.'),
    a && s.jugadas > 0 && h('section', { class: 'gala-entrada', 'data-k': 'gala-e' }, h('h2', null, 'Gala final'), h('p', null, 'Para cerrar la noche: premios de todos los juegos y el podio. Mejor con el tablero en la tele.'), h('button', { type: 'button', class: 'boton claro', onclick: () => orden('gala') }, 'Empezar la gala')),
    h('section', { class: 'bloque', 'data-k': 'gente' }, h('div', { class: 'fila' }, h('h2', null, `En la sala: ${s.jugadores.length}`), a && s.jugadores.length > 1 && h('button', { type: 'button', class: 'mini', 'aria-expanded': String(gestionar), onclick: () => { gestionar = !gestionar; ver(); } }, gestionar ? 'Hecho' : 'Gestionar')), a && gestionar ? lista({ control: true }) : listaCorta()),
    ranking(),
    h('section', { class: 'bloque salida', 'data-k': 'salida' }, s.jugadores.length > 1 && h('button', { class: 'enlace', type: 'button', 'data-k': 'solo', onclick: () => pedirConfirmacion(`Este dispositivo dejará de jugar y mostrará el tablero.${a ? ' El mando pasará a otra persona.' : ''}`, 'Mostrar el tablero', soloTablero) }, 'Dejar de jugar y mostrar aquí el tablero'), h('button', { class: 'enlace', type: 'button', onclick: () => pedirConfirmacion('¿Salir de la sala? Perderás tus puntos.', 'Salir de la sala', salir) }, 'Salir de la sala'),
      a && h('button', { class: 'enlace', type: 'button', onclick: () => pedirConfirmacion('¿Cerrar la sala para todos?', 'Cerrar la sala', () => orden('cerrar')) }, 'Cerrar la sala')));
}
async function soloTablero() { const r = await mandar('sala:salir'); if (r.ok) { sesion.borrar(codigo); location.href = `/pantalla/${codigo}`; } }
async function salir() { const r = await mandar('sala:salir'); if (r.ok) { sesion.borrar(codigo); location.href = '/'; } }

function barra() {
  return h('header', { class: 'barra', 'data-k': 'barra' }, h('span', { class: 'barra-sala' }, 'Sala ', h('strong', null, codigo)), reloj(),
    h('button', { type: 'button', class: 'redondo', 'aria-pressed': String(sonidos.activo), 'aria-label': sonidos.activo ? 'Silenciar los sonidos' : 'Activar los sonidos', onclick: () => { sonidos.alternar(); ver(); } }, icono(sonidos.activo ? 'sonido' : 'silencio')),
    !estado.sala.gala && (manifiesto() || {}).ayuda && h('button', { type: 'button', class: 'redondo', 'data-k': 'ayuda', 'aria-label': 'Cómo se juega', onclick: abrirAyuda }, icono('ayuda')),
    estado.sala.estado !== 'vestibulo' && h('button', { type: 'button', class: 'redondo', 'data-k': 'panel', 'aria-expanded': String(panel), 'aria-label': mando() ? 'Controles del anfitrión' : 'Jugadores y sala', onclick: () => { panel = !panel; ver(); const t = raiz.querySelector('.panel h2'); if (panel && t) t.focus(); } }, icono(mando() ? 'corona' : 'ajustes')));
}
let volverA = null;
function abrirAyuda(e) { volverA = e.currentTarget.dataset.k; ayuda = true; panel = false; ver(); const t = raiz.querySelector('.ayuda h2'); if (t) t.focus(); }
function hojaAyuda() {
  const m = manifiesto(); if (!ayuda || !m || !m.ayuda) return null;
  const cerrar = () => { ayuda = false; ver(); const b = raiz.querySelector(`button[data-k="${volverA}"]`); if (b) b.focus(); };
  return h('div', { class: 'velo', 'data-k': 'ayuda-velo', onclick: (e) => { if (e.target === e.currentTarget) cerrar(); }, onkeydown: (e) => { if (e.key === 'Escape') cerrar(); } }, h('div', { class: 'panel ayuda', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ayuda-t', tabindex: '0' },
    h('div', { class: 'fila' }, h('h2', { id: 'ayuda-t', tabindex: '-1' }, 'Cómo se juega'), h('button', { type: 'button', class: 'redondo', 'aria-label': 'Cerrar', onclick: cerrar }, icono('cerrar'))),
    h('div', { class: 'objetivo' }, h('h3', null, 'Objetivo'), h('p', null, m.ayuda.objetivo)),
    m.ayuda.resumen.length > 0 && h('ol', { class: 'pasos' }, m.ayuda.resumen.map((t) => h('li', null, t))),
    m.ayuda.secciones.map((x) => h('section', { 'data-k': x.titulo }, h('h3', null, x.titulo), h('ul', null, x.puntos.map((t) => h('li', null, t))))),
    h('button', { type: 'button', class: 'boton grande', onclick: cerrar }, 'Entendido')));
}
/** Pantallas sin reloj: el anfitrión marca el paso. */
let ultimoPaso = 0; // un doble toque no puede saltarse también la pantalla siguiente
const paso = () => { if (Date.now() - ultimoPaso < 700) return; ultimoPaso = Date.now(); orden('saltar'); };
function gala() {
  const g = estado.sala.gala; const abajo = h('div', { class: 'continuar', 'data-k': 'abajo' }, !mando() ? h('p', { class: 'nota' }, g.boton ? 'El anfitrión va abriendo los regalos.' : globalThis.fiesta().saludo) : g.boton ? h('button', { type: 'button', class: 'boton grande', 'data-k': 'b', onclick: () => orden('seguirGala', { paso: g.paso }) }, g.boton) : h('button', { type: 'button', class: 'boton grande claro', 'data-k': 'v', onclick: () => orden('vestibulo') }, 'Volver a la sala'));
  return vistaGala(g, { yo: estado.yo.id, abajo });
}
function continuar() {
  const s = estado.sala; if (s.estado !== 'jugando' || s.pausa || s.tiempo.activo || estado.juego.sinReloj) return null; // sinReloj: se espera a un jugador, no al anfitrión
  return mando() ? h('div', { class: 'continuar', 'data-k': 'continuar' }, h('button', { class: 'boton grande', type: 'button', onclick: paso }, estado.juego.continuar || 'Continuar')) : h('p', { class: 'continuar nota', 'data-k': 'continuar', role: 'status' }, 'Seguimos cuando lo diga el anfitrión.');
}
function hoja() {
  if (!panel || estado.sala.estado === 'vestibulo') return null;
  const s = estado.sala, a = mando(); const cerrar = () => { panel = false; ver(); const b = raiz.querySelector('[data-k="panel"]'); if (b) b.focus(); }; const y = (f) => () => { f(); cerrar(); };
  return h('div', { class: 'velo', 'data-k': 'panel-velo', onclick: (e) => { if (e.target === e.currentTarget) cerrar(); }, onkeydown: (e) => { if (e.key === 'Escape') cerrar(); } }, h('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'panel-t' },
    h('div', { class: 'fila' }, h('h2', { id: 'panel-t', tabindex: '-1' }, a ? 'Controles del anfitrión' : `Sala ${s.codigo}`), h('button', { type: 'button', class: 'redondo', 'aria-label': 'Cerrar', onclick: cerrar }, icono('cerrar'))),
    a && s.estado === 'jugando' && h('p', { class: 'nota' }, 'Juegas como los demás: no ves respuestas ni nada oculto, y toda la sala recibe un aviso de lo que cambies. Si saltas mientras alguien juega, tendrá 5 segundos para acabar.'),
    a && h('div', { class: 'controles' }, s.estado === 'jugando' && [
      s.pausa ? h('button', { class: 'boton', type: 'button', 'data-k': 'p', onclick: y(() => orden('reanudar')) }, 'Reanudar') : h('button', { class: 'boton claro', type: 'button', 'data-k': 'p', onclick: y(() => orden('pausar')) }, 'Pausar'),
      h('button', { class: 'boton claro', type: 'button', 'data-k': 's', disabled: !!s.pausa, onclick: y(() => orden('saltar')) }, 'Saltar fase'),
      h('button', { class: 'boton claro', type: 'button', 'data-k': 't', disabled: !s.tiempo.activo, onclick: y(() => orden('tiempo')) }, '30 segundos más'),
      ((manifiesto() || {}).controles || []).map((c) => h('button', { class: 'boton claro doble', type: 'button', 'data-k': `c-${c.id}`, disabled: !!s.pausa || !s.controles.includes(c.id), onclick: y(() => orden('control', { id: c.id })) }, h('span', null, c.etiqueta), c.ayuda && h('span', { class: 'menor' }, c.ayuda)))],
    h('button', { class: 'boton claro', type: 'button', 'data-k': 'v', onclick: () => (s.estado !== 'jugando' ? (orden('vestibulo'), cerrar()) : pedirConfirmacion('¿Dejar la partida sin terminar?', 'Volver a la sala', () => { orden('vestibulo'); panel = false; })) }, 'Volver a la sala'),
    h('button', { class: 'boton claro', type: 'button', 'data-k': 'c', onclick: () => pedirConfirmacion('¿Cerrar la sala para todos?', 'Cerrar la sala', () => orden('cerrar')) }, 'Cerrar la sala')),
    lista({ control: a, mover: !s.gala }), ranking(), h('button', { class: 'enlace', type: 'button', onclick: () => pedirConfirmacion('¿Salir de la sala? Perderás tus puntos.', 'Salir de la sala', salir) }, 'Salir de la sala')));
}
const PAUSAS = { anfitrion: 'El anfitrión ha pausado la partida.', reinicio: 'El servidor se ha reiniciado. La partida sigue donde estaba.', vacia: 'Esperando a que vuelva alguien.' };
function pausa() {
  const p = estado.sala.pausa; if (!p) return null;
  return h('div', { class: 'pausa', 'data-k': 'pausa', role: 'status' }, h('strong', null, 'En pausa'), h('span', null, PAUSAS[p] || ''), mando() && h('button', { class: 'boton', type: 'button', onclick: () => orden('reanudar') }, 'Reanudar'));
}
const FUERA = { expulsado: ['El anfitrión te ha sacado de la sala', 'Si ha sido un error, puedes volver a entrar con el mismo código.'], anfitrion: ['La sala se ha cerrado', 'El anfitrión la ha cerrado para todos. ¡Gracias por jugar!'], inactividad: ['La sala ha caducado', 'Llevaba seis horas sin actividad.'], 'otra-pestana': ['Estás jugando en otra pestaña', 'Usa solo una pestaña a la vez, o recarga esta para seguir aquí.'], vacia: ['La sala se ha cerrado', 'No quedaba nadie dentro.'] };

function ver() {
  if (fuera) { const [t, d] = FUERA[fuera] || FUERA.anfitrion; pintar(raiz, h('main', { class: 'centrado', 'data-k': 'fuera' }, h('h1', null, t), h('p', null, d), h('p', null, h('a', { class: 'boton', href: fuera === 'otra-pestana' ? location.pathname : '/' }, fuera === 'otra-pestana' ? 'Seguir en esta pestaña' : 'Ir al inicio')))); return; }
  if (entrando) {
    pintar(raiz, h('main', { class: 'centrado', 'data-k': 'entrar' }, h('form', { class: 'ficha formulario', onsubmit: entrar, novalidate: true }, h('h1', null, 'Sala ', h('span', { class: 'codigo' }, codigo)), h('label', null, '¿Cómo te llamas?', h('input', { name: 'nombre', maxlength: 16, autocomplete: 'nickname', 'aria-describedby': 'aviso' })),
      h('p', { id: 'aviso', class: 'error', role: 'alert' }, errorEntrada), h('button', { class: 'boton grande', type: 'submit' }, 'Entrar'), h('a', { class: 'enlace', href: `/pantalla/${codigo}` }, 'Solo mostrar el tablero, sin jugar'), h('a', { class: 'enlace', href: '/' }, 'Usar otro código')))); return;
  }
  if (!estado) { pintar(raiz, h('main', { class: 'centrado', 'data-k': 'espera' }, h('p', { role: 'status' }, 'Entrando en la sala…'))); return; }
  const s = estado.sala; let cuerpo;
  if (s.gala) cuerpo = gala();
  else if (!estado.juego) { cuerpo = vestibulo(); panel = false; }
  else if (vista && vistaDe === s.juegoId) cuerpo = h('main', { class: `juego-${s.juegoId}`, 'data-k': 'juego' }, vista.pintar(estado));
  else { cuerpo = h('main', { class: 'centrado', 'data-k': 'cargando' }, h('p', null, 'Preparando el juego…')); prepararVista(s.juegoId); }
  if (!estado.juego && vista) { if (vista.desmontar) vista.desmontar(); vista = null; vistaDe = null; }
  pintar(raiz, barra(), cortado && h('p', { class: 'corte', role: 'status', 'data-k': 'corte' }, 'Sin conexión. Volviendo a la sala…'), pausa(), cuerpo,
    s.estado === 'resultados' && mando() && h('div', { class: 'empezar', 'data-k': 'otra' }, h('button', { class: 'boton grande', type: 'button', onclick: () => orden('vestibulo') }, catalogo.length > 1 ? 'Jugar otra vez o cambiar de juego' : 'Volver a la sala'), h('button', { class: 'boton claro', type: 'button', 'data-k': 'g', onclick: () => pedirConfirmacion('¿Empezar la gala final? Abre los premios de la noche.', 'Empezar la gala', () => orden('gala')) }, 'Acabar la noche con la gala')), continuar(), hoja(), hojaAyuda(), cajaConfirmar());
}
ver();
