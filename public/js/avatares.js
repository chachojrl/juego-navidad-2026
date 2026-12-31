// Dibujos navideños para cada persona. Los identificadores tienen que coincidir con server/avatares.js.
import { s } from './dom.js';
const c = (cx, cy, r, fill) => s('circle', { cx, cy, r, fill });
const p = (d, fill) => s('path', { d, fill });
const l = (d, stroke, ancho = 2) => s('path', { d, fill: 'none', stroke, 'stroke-width': ancho, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const N = '#fffaf0', T = '#14282b', R = '#d02c3c', O = '#ffc247', V = '#2f8f62', M = '#8a5236', G = '#ffd7b5';
const ojos = (y = 19, d = 4, x = 20) => [c(x - d, y, 1.6, T), c(x + d, y, 1.6, T)]; const risa = (y = 25, x = 20) => l(`M${x - 3} ${y}q3 3 6 0`, T, 1.6);
export const AVATARES = {
  reno: ['Reno', '#bfe3d3', () => [l('M14 13C9 11 9 7 8 5M11 10L7 11M26 13c5-2 5-6 6-8M29 10l4 1', M, 2.4), s('ellipse', { cx: 20, cy: 22, rx: 9, ry: 11, fill: '#a9683f' }), s('ellipse', { cx: 20, cy: 28, rx: 6.5, ry: 5, fill: '#e3b98f' }), c(20, 26, 3, R), ojos(19, 4)]],
  muneco: ['Muñeco de nieve', '#5fa8c9', () => [c(20, 30, 9, N), c(20, 17, 7, N), p('M13 11h14v2H13zM15.500 4h9v8h-9z', T), p('M20 18l8 1.500-8 1.500z', '#f08a3c'), ojos(16, 2.8), l('M14 23.500q6 3 12 0', R, 3), c(20, 29, 1.1, T), c(20, 33, 1.1, T)]],
  papanoel: ['Papá Noel', '#bfe3d3', () => [p('M9 19C9 32 14 37 20 37s11-5 11-18z', N), c(20, 19, 8, G), p('M10 15C11 6 20 2 30 8l3 6-4-1 1 3z', R), p('M9 13h22v4H9z', N), c(33, 15, 2.6, N), ojos(20, 3.2), c(20, 23, 1.8, '#e98b6f'), p('M12 26q4-3 8 0 4-3 8 0-4 4-8 1-4 3-8-1z', N)]],
  jengibre: ['Galleta de jengibre', '#ffe3a3', () => [c(20, 13, 8, '#b56a35'), p('M9 20h22a3 3 0 0 1 0 6h-5l3 9a3 3 0 0 1-6 2l-3-7-3 7a3 3 0 0 1-6-2l3-9H9a3 3 0 0 1 0-6z', '#b56a35'), ojos(12, 3), l('M17 16q3 3 6 0', N, 1.6), c(20, 22, 1.3, R), c(20, 27, 1.3, V)]],
  pinguino: ['Pingüino', '#9fd4ee', () => [s('ellipse', { cx: 20, cy: 22, rx: 11, ry: 14, fill: '#22343f' }), s('ellipse', { cx: 20, cy: 25, rx: 7.5, ry: 10, fill: N }), c(16, 16, 3.4, N), c(24, 16, 3.4, N), ojos(16, 3.6), p('M17 19h6l-3 4z', '#f5962f'), p('M12 35h7v2.500h-7zM21 35h7v2.500h-7z', '#f5962f')]],
  buho: ['Búho', '#d9c8ef', () => [p('M9 9l6 3h10l6-3v18c0 7-5 10-11 10S9 34 9 27z', '#7d5a48'), c(15, 18, 5, N), c(25, 18, 5, N), c(15, 18, 2.3, T), c(25, 18, 2.3, T), p('M18 22h4l-2 4z', O), l('M15 29q2 2 4 0M21 29q2 2 4 0M18 33q2 2 4 0', '#d9b48f', 1.6)]],
  oso: ['Oso polar', '#3f7fa0', () => [c(12, 11, 4, N), c(28, 11, 4, N), c(20, 19, 11, N), s('ellipse', { cx: 20, cy: 23, rx: 5, ry: 4, fill: '#dbe5e4' }), s('ellipse', { cx: 20, cy: 21.5, rx: 2.2, ry: 1.6, fill: T }), ojos(16, 4), p('M10 28q10 5 20 0v5q-10 5-20 0zM24 32h5v7h-5z', R)]],
  zorro: ['Zorro', '#bfe3d3', () => [p('M7 8l9 4h8l9-4-1 14L20 35 8 22z', '#e9793a'), p('M8 22l7-1 5 6 5-6 7 1-12 13z', N), ojos(20, 5), c(20, 32, 2, T)]],
  abeto: ['Abeto', '#ffe3a3', () => [p('M18 32h4v5h-4z', M), p('M20 5l9 11h-5l7 8h-4l6 8H7l6-8H9l7-8h-5z', V), p('M20 1.500l1.500 3 3.300.4-2.400 2.200.6 3.200L20 8.700l-3 1.600.6-3.200-2.400-2.200 3.300-.4z', '#e08a00'), c(17, 17, 1.6, R), c(24, 22, 1.6, O), c(15, 28, 1.6, O), c(26, 29, 1.6, R)]],
  estrella: ['Estrella', '#29535c', () => [p('M20 3l5 11 12 1.500-9 8 2.500 12L20 29.500 9.500 35.500l2.500-12-9-8L15 14z', O), ojos(18, 3.4), risa(22)]],
  campana: ['Campana', '#f7b9b0', () => [c(20, 33, 3.5, M), p('M20 6c7 0 9 6 9 12 0 7 1 9 4 12H7c3-3 4-5 4-12 0-6 2-12 9-12z', O), p('M20 8c-5-6-11-4-9 0 1 2 6 2 9 0zM20 8c5-6 11-4 9 0-1 2-6 2-9 0z', R), ojos(19, 3.4), risa(23)]],
  regalo: ['Regalo', '#ffe3a3', () => [p('M8 18h24v18H8z', R), p('M6 13h28v6H6z', '#a81f2e'), p('M17.500 13h5v23h-5z', N), p('M20 13C15 3 7 5 9 10c1 3 8 3 11 3zM20 13c5-10 13-8 11-3-1 3-8 3-11 3z', N)]],
  baston: ['Bastón de caramelo', '#bfe3d3', () => [l('M15 35V14a6.500 6.500 0 0 1 13 0v2', N, 6), s('path', { d: 'M15 35V14a6.500 6.500 0 0 1 13 0v2', fill: 'none', stroke: R, 'stroke-width': 6, 'stroke-dasharray': '4 4' }), p('M15 24c-4-4-9-3-8 0s5 2 8 0zM15 24c4-4 9-3 8 0s-5 2-8 0z', V)]],
  vela: ['Vela', '#29535c', () => [p('M20 3c5 6 5 8 5 9a5 5 0 0 1-10 0c0-1 0-3 5-9z', O), p('M20 8c2 3 2 4 2 5a2 2 0 0 1-4 0c0-1 0-2 2-5z', '#f5762f'), p('M14 18h12v16H14z', N), p('M14 18h12v4q-2 3-4 0t-4 1-4-1z', '#e9d9bb'), ojos(26, 2.800), risa(29.500), p('M8 34h24v3H8z', R)]],
  calcetin: ['Calcetín', '#9fd4ee', () => [p('M13 11h13v13l6 4c4 3 1 9-4 8l-11-3c-3-1-4-3-4-6z', R), p('M11 6h17v7H11z', N), p('M27 25l5 3c4 3 1 9-4 8z', V), c(18, 20, 1.6, O), c(22, 26, 1.6, O)]],
  rey: ['Rey mago', '#d9c8ef', () => [p('M11 20h18v8c0 6-4 10-9 10s-9-4-9-10z', M), c(20, 20, 8.500, '#c98a5e'), p('M10 15L8 4l7 5 5-7 5 7 7-5-2 11z', O), c(20, 10.500, 1.800, R), c(13, 11.500, 1.300, '#2f6fb0'), c(27, 11.500, 1.300, '#2f6fb0'), ojos(20, 3.500), p('M14 25q6-4 12 0-6 3-12 0z', M)]],
  turron: ['Turrón', '#f7b9b0', () => [p('M6 13l22-5 6 5v16l-22 5-6-5z', '#d9a463'), p('M6 13l22-5 6 5-22 5z', '#f1cf98'), c(17, 24, 1.900, N), c(27, 17, 1.700, N), c(30, 25, 1.900, N), c(22, 29, 1.600, N), ojos(21, 3.500, 22), risa(25, 22)]],
  pandereta: ['Pandereta', '#ffe3a3', () => [c(20, 20, 15, R), c(20, 20, 10.500, N), c(20, 6.500, 2.400, O), c(33, 16, 2.400, O), c(28.500, 31, 2.400, O), c(11.500, 31, 2.400, O), c(7, 16, 2.400, O), ojos(18, 3.500), risa(23)]],
};
/** `id` es un dibujo o, si en la sala se ven fotos, «foto:identificador». Debajo de la foto va una silueta por si no carga. */
export const avatar = (id, clase = '', props = {}) => {
  if (/^foto:[0-9a-f]{32}$/.test(id || '')) return s('svg', { viewBox: '0 0 40 40', class: `avatar foto ${clase}`, 'aria-hidden': 'true', focusable: 'false', ...props }, s('defs', null, s('clipPath', { id: 'cara-redonda' }, s('circle', { cx: 20, cy: 20, r: 20 }))), s('g', { 'clip-path': 'url(#cara-redonda)' }, c(20, 20, 20, '#9fd3ee'), c(20, 16, 7, N), c(20, 39, 14, N), s('image', { href: `/fotos/${id.slice(5)}.jpg`, x: 0, y: 0, width: 40, height: 40, preserveAspectRatio: 'xMidYMid slice' })));
  const a = AVATARES[id]; return a ? s('svg', { viewBox: '0 0 40 40', class: `avatar ${clase}`, 'aria-hidden': 'true', focusable: 'false', ...props }, c(20, 20, 20, a[1]), a[2]()) : null;
};
