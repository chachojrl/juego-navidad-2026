import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
export const EQ = { estrellas: { nombre: 'Estrellas', icono: 'estrella' }, abetos: { nombre: 'Abetos', icono: 'abeto' } };
export const LISTA = ['estrellas', 'abetos'];
export const TIPO = { ...EQ, nadie: { nombre: 'De nadie', icono: 'punto' }, carbon: { nombre: 'Carbón', icono: 'carbon' } };
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const marcador = (p) => h('div', { class: 'cod-marcador', 'data-k': 'marcador' }, LISTA.map((e) => h('div', { 'data-k': e, class: `cod-marca eq-${e} ${p.equipo === e ? 'turno' : ''}` }, icono(EQ[e].icono), h('div', null, h('span', null, EQ[e].nombre), p.capitanes[e] && h('span', { class: 'cod-cap' }, `Capitán: ${p.capitanes[e]}`)),
  h('strong', null, p.faltan ? String(p.faltan[e]) : '', h('span', { class: 'solo-lector' }, ' palabras por destapar')))));
export const tableros = (p) => p.maxTableros > 1 && h('p', { class: 'nota', 'data-k': 'tab' }, `Tablero ${p.tablero}. Ganados: Estrellas ${p.ganados.estrellas}, Abetos ${p.ganados.abetos}.`);
export const laPista = (p) => p.pista && h('p', { class: `cod-pista eq-${p.pista.equipo}`, 'data-k': 'pista' }, h('span', null, 'Pista'), h('strong', null, `${p.pista.texto}, ${p.pista.numero}`));
/** Contenido de una casilla. `clave` es el tipo secreto que solo recibe el capitán. */
export const casilla = (c, clave) => { const t = c.tipo || clave; return [h('span', { class: 'cod-palabra' }, c.texto), t && icono(TIPO[t].icono), t && h('span', { class: 'solo-lector' }, `, ${TIPO[t].nombre}${c.vista ? ', destapada' : ''}`), c.votos > 0 && h('span', { class: 'cod-votos' }, String(c.votos), h('span', { class: 'solo-lector' }, c.votos === 1 ? ' voto' : ' votos'))]; };
export const estilo = (c, clave) => `cod-casilla ${c.tipo ? `t-${c.tipo}` : clave ? `s-${clave}` : ''} ${c.vista ? 'vista' : ''}`;
export const sonido = (api, e) => api.sonidos.tocar(e.tipo === 'final' ? 'final' : e.carbon ? 'fallo' : e.bien ? 'comodin' : 'robo');
