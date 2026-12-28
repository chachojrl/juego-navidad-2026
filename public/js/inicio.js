import { h, pintar } from './dom.js';
import { avatar } from './avatares.js';
import { fuegos } from './fuegos.js';
import { conectar, sesion, limpiarCodigo } from './conexion.js';

const caja = document.getElementById('inicio');
const { pedir } = conectar();
let modo = 'botones', error = '', ocupado = false;
const anterior = sesion.ultima();

async function enviar(e) {
  e.preventDefault(); if (ocupado) return;
  const f = e.currentTarget; const nombre = f.elements.nombre ? f.elements.nombre.value : ''; const codigo = f.elements.codigo ? limpiarCodigo(f.elements.codigo.value) : '';
  if (modo !== 'crear' && codigo.length !== 5) { error = 'El código tiene 5 letras o números.'; ver(); f.elements.codigo.focus(); return; }
  ocupado = true; error = ''; ver();
  const r = modo === 'crear' ? await pedir('sala:crear', { nombre }) : modo === 'pantalla' ? await pedir('sala:existe', { codigo }) : await pedir('sala:unirse', { codigo, nombre });
  ocupado = false;
  if (!r.ok) { error = r.error; ver(); return; }
  if (modo === 'pantalla') { location.href = `/pantalla/${codigo}`; return; }
  sesion.guardar(r.codigo, { token: r.token, nombre: nombre.trim() });
  location.href = `/sala/${r.codigo}`;
}
const ir = (m) => () => { modo = m; error = ''; ver(); const c = caja.querySelector('input'); if (c) c.focus(); };

function ver() {
  if (modo === 'botones') {
    pintar(caja,
      h('div', { class: 'acciones', 'data-k': 'botones' },
        h('button', { class: 'boton grande', type: 'button', onclick: ir('crear') }, 'Crear sala'),
        h('button', { class: 'boton grande claro', type: 'button', onclick: ir('unirse') }, 'Unirse')),
      h('p', { class: 'volver', 'data-k': 'pantalla' }, h('button', { class: 'enlace', type: 'button', onclick: ir('pantalla') }, 'Solo mostrar el tablero en este dispositivo, sin jugar')),
      h('a', { class: 'a-ruleta', 'data-k': 'ruleta', href: '/ruleta' }, avatar('regalo'), h('span', null, 'La ruleta de los regalos', h('small', null, 'Para el amigo invisible: a quién le toca abrir'))),
      globalThis.fiesta().nochevieja && h('a', { class: 'a-ruleta', 'data-k': 'uvas', href: '/campanadas' }, avatar('estrella'), h('span', null, 'Las campanadas', h('small', null, 'Cuenta atrás y doce uvas, con ensayo'))),
      anterior && h('p', { class: 'volver', 'data-k': 'volver' }, h('a', { href: `/sala/${encodeURIComponent(anterior.codigo)}` }, `Volver a la sala ${anterior.codigo} como ${anterior.nombre}`)));
    return;
  }
  const crear = modo === 'crear';
  pintar(caja, h('form', { class: 'ficha formulario', 'data-k': modo, onsubmit: enviar, novalidate: true },
    h('h2', null, crear ? 'Crear sala' : modo === 'pantalla' ? 'Mostrar el tablero' : 'Unirse a una sala'),
    modo === 'pantalla' && h('p', null, 'Para el ordenador o la tele: enseña el tablero, las preguntas y los resultados, pero no juega ni cuenta como jugador.'),
    !crear && h('label', null, 'Código de la sala',
      h('input', { name: 'codigo', class: 'campo-codigo', maxlength: 9, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-describedby': 'aviso', required: true })),
    modo !== 'pantalla' && h('label', null, 'Tu nombre', h('input', { name: 'nombre', maxlength: 16, autocomplete: 'nickname', 'aria-describedby': 'aviso', required: true })),
    h('p', { id: 'aviso', class: 'error', role: 'alert' }, error),
    h('button', { class: 'boton grande', type: 'submit', disabled: ocupado }, ocupado ? 'Un momento…' : crear ? 'Crear sala' : modo === 'pantalla' ? 'Mostrar el tablero' : 'Unirse'),
    h('button', { class: 'enlace', type: 'button', onclick: ir('botones') }, 'Atrás')));
}
if (globalThis.fiesta().nochevieja && window.matchMedia('(min-width: 900px)').matches) fuegos(); // en el móvil no, por la batería
ver();
