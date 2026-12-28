import { h, s } from './dom.js';
import { avatar } from './avatares.js';
import { icono } from './iconos.js';
/** Una casa por persona. La ventana se enciende mientras está conectada (o lo que diga quien la use, con su nota). */
export const casa = (j, nota = 'sin conexión') => h('li', { 'data-k': j.id, class: `casa ${j.conectado ? 'encendida' : 'ausente'}` },
  s('svg', { viewBox: '0 0 100 96', 'aria-hidden': 'true', focusable: 'false' }, s('path', { class: 'casa-humo', d: 'M74 14c-6-5 5-7 0-13' }), s('path', { class: 'casa-chimenea', d: 'M68 16h12v24H68z' }), s('path', { class: 'casa-pared', d: 'M14 42h72v50H14z' }), s('path', { class: 'casa-techo', d: 'M50 8L4 46h92z' }), s('path', { class: 'casa-nieve', d: 'M50 5L2 45q6 6 12 0 6 5 12-1 6 5 12-2 6 4 12-1 6 5 12 1 6 7 12 2 6 6 12 1 6 5 12 0zM50 16l24 20q-5 4-10 0-7 4-14 0-7 4-14 0-5 4-10 0z', 'fill-rule': 'evenodd' }),
    s('rect', { class: 'casa-ventana', x: 28, y: 46, width: 44, height: 44, rx: 6 }), avatar(j.avatar, '', { x: 31, y: 49, width: 38, height: 38 }), s('path', { class: 'casa-nieve', d: 'M0 96q8-8 18-5 12-4 20 1 14-4 26 0 14-5 22-1 10-2 14 5z' })),
  h('span', { class: 'casa-nombre' }, j.nombre, !j.conectado && h('span', { class: 'solo-lector' }, ` (${nota})`)));
export function pueblo(jugadores, equipos) {
  const grupos = equipos.map((e) => ({ e, l: jugadores.filter((j) => j.equipo === e.id) })); const sin = jugadores.filter((j) => !equipos.some((e) => e.id === j.equipo));
  return h('section', { class: `pueblo ${jugadores.length > 18 ? 'chico' : jugadores.length > 9 ? 'medio' : ''}`, 'data-k': 'pueblo', 'aria-label': 'En la sala' }, grupos.map(({ e, l }) => h('div', { 'data-k': e.id, class: `barrio eq-${e.id}`, vars: { '--n': String(Math.max(2, l.length)), ...(e.color && { '--color': e.color }) } }, h('h2', null, icono(e.icono), `${e.nombre}: ${l.length}`), h('ul', null, l.map((j) => casa(j))))),
    sin.length > 0 && h('div', { 'data-k': 'sin', class: 'barrio', vars: { '--n': String(Math.max(2, sin.length)) } }, h('h2', null, equipos.length ? 'Eligiendo equipo' : `En la sala: ${sin.length}`), h('ul', null, sin.map((j) => casa(j)))));
}
/** Los equipos, cara a cara, justo antes de empezar. */
export const presentacion = (m, jugadores, cerrar) => h('div', { class: 'presenta', 'data-k': 'presenta', role: 'status', onclick: cerrar }, h('p', { class: 'presenta-juego' }, m.nombre), h('div', { class: 'presenta-equipos' }, m.equipos.map((e, i) => { const l = jugadores.filter((j) => j.equipo === e.id);
  return [i > 0 && h('span', { class: 'presenta-contra' }, 'contra'), h('section', { 'data-k': e.id, class: `presenta-eq lado-${i % 2} eq-${e.id} ${l.length > 6 ? 'muchos' : ''}`, vars: e.color ? { '--color': e.color } : null }, h('h2', null, icono(e.icono), e.nombre), h('ul', null, l.map((j) => h('li', { 'data-k': j.id }, avatar(j.avatar), h('span', null, j.nombre)))))]; })));
