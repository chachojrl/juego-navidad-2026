// El pueblo de recortables: cada lugar es un dibujo de 100x100 con el suelo en y=96.
// Las piezas con clase "luz" se encienden cuando la casilla tiene dueño.
import { s } from '/js/dom.js';

const N = '#f7fbff', M = '#6b3f2a';                                   // nieve y madera
const R = (x, y, w, h, f, c) => s('rect', { x, y, width: w, height: h, fill: f, class: c });
const P = (d, f, c) => s('path', { d, fill: f, class: c });
const C = (cx, cy, r, f, c) => s('circle', { cx, cy, r, fill: f, class: c });
const L = (d, st, w = 2) => s('path', { d, fill: 'none', stroke: st, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const luz = (x, y, w = 9, h = 11) => R(x, y, w, h, null, 'luz');
const arco = (x, y, w, h, f, c) => P(`M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z`, f, c);
/** Tejado a dos aguas con nieve. */
const tejado = (x, y, w, alto, f) => [P(`M${x - 5} ${y}L${x + w / 2} ${y - alto}L${x + w + 5} ${y}z`, f), P(`M${x - 5} ${y}L${x + w / 2} ${y - alto}L${x + w + 5} ${y}l-5 0-4-4-5 3-${w * 0.18} -6-${w * 0.17} 5-${w * 0.17} -5-${w * 0.18} 5-5-2-4 4z`, N)];
const casa = (x, y, w, f, t, alto = 22) => [R(x, y, w, 96 - y, f), tejado(x, y, w, alto, t)];
const toldo = (x, y, w, f) => Array.from({ length: 6 }, (_, i) => P(`M${x + (i * w) / 6} ${y}h${w / 6}v9a${w / 12} ${w / 12} 0 0 1-${w / 6} 0z`, i % 2 ? N : f));
const reloj = (x, y, r) => [C(x, y, r, null, 'luz'), L(`M${x} ${y}v-${r * 0.6}M${x} ${y}h${r * 0.45}`, '#2a2320', 1.6)];
const humo = (x, y) => L(`M${x} ${y}c-4-4 4-6 0-10s4-6 0-10`, '#e6eef2', 3);
const estrella = (x, y, r, c = 'luz') => P(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('') + 'z', null, c);
const tienda = (f, t, extra) => [R(18, 42, 64, 54, f), R(14, 34, 72, 9, t), P('M13 35q36-9 74 0v-4q-37-9-74 0z', N), luz(24, 62, 24, 20), R(58, 60, 16, 36, M), toldo(16, 48, 68, t), extra];

const LUGARES = {
  'Plaza Mayor': () => [R(8, 46, 84, 50, '#c65a43'), R(8, 40, 84, 7, '#5b3140'), P('M6 41q44-8 88 0v-5q-44-8-88 0z', N), [14, 34, 56, 76].map((x) => luz(x, 52, 9, 11)), [12, 33, 54, 75].map((x) => arco(x, 71, 14, 25, '#4a2430')), R(42, 20, 16, 21, '#c65a43'), tejado(42, 20, 16, 14, '#5b3140'), reloj(50, 30, 5)],
  'Horno de pan': () => [R(66, 22, 10, 26, '#8c4a35'), humo(71, 20), casa(18, 52, 64, '#e7b577', '#8c4a35'), arco(26, 66, 22, 30, '#8c4a35'), arco(30, 72, 14, 24, null, 'luz'), s('ellipse', { cx: 66, cy: 70, rx: 11, ry: 6, fill: '#a8602f' }), L('M60 68l4 4M65 66l4 5M70 66l3 4', '#f2cf95')],
  'Belén': () => [R(18, 54, 5, 42, M), R(77, 54, 5, 42, M), P('M23 54h54v42H23z', '#3b2a2a'), P('M10 58L50 34l40 24-4 4-36-20-36 20z', '#a8763e'), P('M10 58L50 34l40 24-9-2-9 0-10-6-12-5-12 5-10 6-9 0z', N), estrella(50, 22, 11), C(38, 74, 5, '#f3cfa8'), P('M31 96q0-18 7-18t7 18z', '#4f86b8'), C(62, 72, 5, '#f3cfa8'), P('M55 96q0-20 7-20t7 20z', '#9a5b3c'), P('M44 90h12l-3 6h-6z', '#e0b25a'), C(50, 87, 3, null, 'luz')],
  'Pista de hielo': () => [s('ellipse', { cx: 50, cy: 84, rx: 44, ry: 13, fill: '#6fa7bd' }), s('ellipse', { cx: 50, cy: 82, rx: 42, ry: 11, fill: '#cdeef7' }), L('M30 84q14-8 30-1t18-5', '#8fc3d6'), R(10, 40, 3, 42, M), R(87, 40, 3, 42, M), L('M12 42q38 22 76 0', '#4b3a35', 1.5), [22, 36, 50, 64, 78].map((x, i) => C(x, [48, 52, 53, 52, 48][i] + 1, 3, null, 'luz')), C(50, 58, 5, '#f3cfa8'), P('M45 54q5-7 10 0z', '#d23a48'), P('M44 78l3-14h7l4 12z', '#2f7f73'), L('M46 66l-10-3M55 66l10 4M48 78l-2 5M54 77l7 4', '#2f7f73', 3)],
  Mercadillo: () => [R(12, 50, 4, 46, M), R(84, 50, 4, 46, M), R(12, 72, 76, 24, '#a65b34'), toldo(8, 38, 84, '#cf3344'), P('M8 39q42-10 84 0v-5q-42-10-84 0z', N), C(26, 66, 6, '#e0b25a'), C(40, 66, 6, '#2f8f6b'), C(54, 66, 6, '#cf3344'), P('M64 72l8-14 8 14z', '#2f8f6b'), [24, 42, 60, 78].map((x) => C(x, 55, 2.6, null, 'luz'))],
  Iglesia: () => [casa(38, 58, 46, '#ded3c3', '#7a4a4f'), R(16, 40, 24, 56, '#efe6d8'), tejado(16, 40, 24, 24, '#7a4a4f'), L('M28 16V6M24 9h8', '#e0b25a', 2.4), arco(22, 46, 12, 15, null, 'luz'), arco(22, 74, 12, 22, M), C(61, 70, 7, null, 'luz'), L('M61 63v14M54 70h14', '#7a4a4f', 1.6)],
  'Estación': () => [R(10, 54, 80, 36, '#d98c5f'), R(6, 46, 88, 9, '#3f5d67'), P('M5 47q45-8 90 0v-5q-45-8-90 0z', N), R(38, 30, 24, 60, '#d98c5f'), tejado(38, 30, 24, 14, '#3f5d67'), reloj(50, 42, 7), luz(17, 62), luz(28, 62, 7), arco(43, 66, 14, 24, '#3a2a2a'), luz(66, 62, 7), luz(76, 62), L('M4 92h92M4 96h92', '#5a4a45', 2)],
  Tiovivo: () => [R(47, 34, 6, 50, '#e0b25a'), P('M12 44L50 14l38 30z', '#cf3344'), P('M31 29L26 44h16L50 14zM69 29l5 15H58L50 14z', N), R(12, 44, 76, 7, '#e0b25a'), [18, 32, 46, 60, 74].map((x) => C(x + 4, 47, 2.6, null, 'luz')), R(14, 86, 72, 10, '#8c2f45'), [24, 72].map((x) => [R(x, 51, 2, 35, '#e0b25a'), P(`M${x - 9} 76q1-8 9-8l4-7 5 3-2 5q3 5-1 7l1 8h-3l-2-6h-5l-3 6h-3z`, N)])],
  'Gran abeto': () => [R(45, 82, 10, 14, M), P('M50 14L72 44H62L78 64H66L86 86H14L34 64H22L38 44H28z', '#22745a'), P('M50 14l14 19-6-1-8 4-8-4-6 1zM28 44l9-1 5 4 8-3 8 3 5-4 9 1-7-9H35zM22 64l10-1 6 4 12-4 12 4 6-4 10 1-9-11H31z', N), estrella(50, 11, 9), C(40, 56, 3.4, null, 'luz'), C(61, 55, 3.4, '#cf3344'), C(33, 78, 3.6, '#cf3344'), C(50, 76, 3.6, null, 'luz'), C(68, 78, 3.6, '#e0b25a')],
  'Churrería': () => [tienda('#8fc0b4', '#2f7f73'), C(66, 22, 13, '#7a4327'), L('M66 22m-2 0a3 3 0 1 1 3 3a6 6 0 1 1 5-6a8 8 0 1 1-8-5', '#e2a75a', 3.4), humo(28, 32)],
  'Juguetería': () => [tienda('#e9c46a', '#b8434f'), C(50, 18, 10, '#a56a3f'), C(42, 10, 4, '#a56a3f'), C(58, 10, 4, '#a56a3f'), C(47, 17, 1.4, '#2a1a14'), C(53, 17, 1.4, '#2a1a14'), s('ellipse', { cx: 50, cy: 22, rx: 4, ry: 3, fill: '#e6c19a' })],
  'Buzón real': () => [P('M28 96V44a22 22 0 0 1 44 0v52z', '#e5b321'), R(24, 88, 52, 8, '#8d6a12'), P('M26 44a24 24 0 0 1 48 0q-12 6-24 0t-24 0z', N), R(38, 54, 24, 5, '#3b2a14'), P('M37 18l5 5 8-9 8 9 5-5-3 13H40z', null, 'luz'), R(38, 66, 24, 14, N), L('M38 66l12 9 12-9', '#cf3344', 1.6)],
  Ayuntamiento: () => [R(12, 48, 76, 48, '#e3cfa6'), R(8, 42, 84, 7, '#6b4a55'), P('M7 43q43-8 86 0v-5q-43-8-86 0z', N), R(40, 22, 20, 21, '#e3cfa6'), tejado(40, 22, 20, 12, '#6b4a55'), reloj(50, 33, 6), [18, 34, 58, 74].map((x) => luz(x, 54, 8, 13)), R(14, 70, 72, 3, '#6b4a55'), arco(43, 72, 14, 24, M), L('M22 42V20', '#4b3a35', 2), P('M23 20h14l-4 4 4 4H23z', '#cf3344')],
  Escuela: () => [casa(14, 52, 72, '#c9705a', '#3f5d67', 20), R(42, 26, 16, 16, '#c9705a'), tejado(42, 26, 16, 12, '#3f5d67'), P('M46 38q0-7 4-7t4 7z', '#e0b25a'), luz(22, 60, 14, 13), luz(64, 60, 14, 13), L('M29 60v13M71 60v13', '#7b3b2f', 1.5), arco(43, 68, 14, 28, M)],
  Teatro: () => [R(14, 50, 72, 46, '#8c2f45'), P('M10 50L50 24l40 26z', '#e3cfa6'), P('M10 50L50 24l40 26-8-1-12-7-20-12-20 12-12 7z', N), estrella(50, 42, 6), [18, 32, 62, 76].map((x) => R(x, 52, 6, 44, '#e3cfa6')), P('M40 96V58h20v38z', null, 'luz'), P('M40 58q0 22-2 38h6q3-20 1-38zM60 58q0 22 2 38h-6q-3-20-1-38z', '#cf3344')],
  Biblioteca: () => [R(14, 44, 72, 52, '#7fa59b'), R(10, 38, 80, 7, '#3f5d67'), P('M9 39q41-8 82 0v-5q-41-8-82 0z', N), [18, 35, 56, 73].map((x) => R(x, 45, 6, 51, '#dfe9e4')), luz(26, 54, 7, 26), luz(66, 54, 7, 26), arco(43, 66, 12, 30, M), P('M32 26q9-5 18 0q9-5 18 0V13q-9-5-18 0q-9-5-18 0z', '#cf3344'), L('M50 13v13', N, 1.6)],
  Quiosco: () => [P('M14 46Q50 6 86 46z', '#3f6f8c'), P('M14 46Q50 6 86 46q-10-3-18 1-9-5-18 0-9-5-18 0-8-4-18-1z', N), C(50, 22, 4, '#e0b25a'), [18, 38, 58, 78].map((x) => R(x, 46, 4, 34, '#e3cfa6')), R(12, 78, 76, 18, '#a65b34'), R(12, 78, 76, 4, '#e3cfa6'), [28, 48, 68].map((x) => C(x + 2, 52, 3, null, 'luz')), C(50, 64, 5, '#f3cfa8'), P('M44 80q0-11 6-11t6 11z', '#8c2f45')],
  Molino: () => [P('M34 96l5-46h22l5 46z', '#f1ece2'), P('M36 50q14-26 28 0z', '#3f5d67'), P('M38 47q12-22 24 0-6-4-12-1-6-3-12 1z', N), luz(46, 62, 8, 9), arco(44, 78, 12, 18, M), [45, 135, 225, 315].map((a) => s('g', { transform: `rotate(${a} 50 46)` }, R(49, 12, 2, 34, M), R(51, 13, 9, 26, '#e9dcc3'), L('M51 20h9M51 27h9M51 34h9', M, 1))), C(50, 46, 3, '#cf3344')],
  Puente: () => [P('M4 96q46-12 92 0z', '#a9d8e6'), P('M4 66q46-30 92 0v18q-8-2-14 2a16 16 0 0 0-28 4h-8a16 16 0 0 0-28-4q-6-4-14-2z', '#a08f86'), P('M4 66q46-30 92 0v-6q-46-30-92 0z', N), [18, 82].map((x) => [R(x - 1.5, 30, 3, 26, '#3b3230'), C(x, 27, 6, null, 'luz')]), L('M20 72h8M44 58h12M72 72h8', '#7c6c64', 2)],
  'Fuente helada': () => [s('ellipse', { cx: 50, cy: 86, rx: 38, ry: 10, fill: '#8b9aa3' }), s('ellipse', { cx: 50, cy: 83, rx: 34, ry: 7, fill: '#bfe8f5' }), R(46, 34, 8, 50, '#aab8c0'), P('M28 58h44q-4 12-22 12T28 58z', '#8b9aa3'), P('M36 36h28q-3 9-14 9t-14-9z', '#8b9aa3'), P('M30 62l2 13 3-11 3 9 3-8zM70 62l-2 13-3-11-3 9-3-8zM39 41l2 10 3-8zM61 41l-2 10-3-8z', '#e3f7fd'), C(50, 27, 7, null, 'luz'), P('M28 58q22-8 44 0v-3q-22-8-44 0z', N)],
  'Castañera': () => [P('M16 40Q44 8 72 40z', '#cf3344'), P('M16 40Q44 8 72 40q-14-8-28-3-14-5-28 3z', N), R(43, 26, 3, 40, M), C(34, 56, 7, '#f3cfa8'), P('M26 54q8-12 16 0l1 5q-3-5-9-5t-9 5z', '#6b4a55'), P('M22 96q0-32 12-32t12 32z', '#6b4a55'), P('M27 96q0-20 7-20t7 20z', '#f1ece2'), R(56, 70, 28, 26, '#4a4442'), s('ellipse', { cx: 70, cy: 70, rx: 15, ry: 5, fill: '#2b2523' }), [62, 69, 76].map((x) => C(x, 68, 3.4, '#8a4f2b')), luz(63, 80, 14, 8), humo(70, 62)],
  'Floristería': () => [tienda('#c98aa0', '#2f8f6b'), [[36, 18], [50, 14], [64, 18]].map(([x, y]) => [estrella(x, y, 9, 'pascua'), C(x, y, 2.2, '#e0b25a')]), [22, 34, 46].map((x) => [P(`M${x - 4} 88h9l-2 8h-5z`, '#a65b34'), estrella(x, 84, 6, 'pascua')])],
  Cine: () => [R(14, 34, 72, 62, '#5b4a86'), R(40, 12, 20, 60, '#cf3344'), P('M38 13q12-7 24 0v-4q-12-7-24 0z', N), estrella(50, 24, 7), C(50, 40, 3, null, 'luz'), C(50, 50, 3, null, 'luz'), R(8, 60, 84, 13, '#f1ece2'), P('M8 60h84v-4q-42-6-84 0z', N), [14, 26, 38, 62, 74, 86].map((x) => C(x, 70, 2.4, null, 'luz')), luz(22, 78, 16, 14), luz(62, 78, 16, 14), R(43, 76, 14, 20, '#2c2347')],
  jovenes: () => [casa(20, 56, 60, '#4c9cc7', '#1f4f6d', 24), luz(28, 64, 13, 13), luz(59, 64, 13, 13), arco(43, 70, 14, 26, '#1f4f6d'), P('M24 40L4 58 30 44z', '#bfe8ff'), P('M30 34L8 44 34 38z', '#fff'), estrella(38, 30, 13)],
  mayores: () => [casa(20, 58, 60, '#d9942c', '#7a3b1f', 14), R(32, 14, 5, 34, '#7a3b1f'), R(63, 14, 5, 34, '#7a3b1f'), tejado(32, 16, 36, 13, '#7a3b1f'), P('M50 18q-11 2-11 14v6l-3 5h28l-3-5v-6q0-12-11-14z', null, 'luz'), C(50, 45, 3.4, '#7a3b1f'), luz(28, 66, 13, 13), luz(59, 66, 13, 13), arco(43, 72, 14, 24, '#7a3b1f')],
};
export const dibujo = (nombre) => (LUGARES[nombre] || LUGARES['Gran abeto'])();
export const nombresDibujos = Object.keys(LUGARES);

const G = {
  musica: 'M9 3v11.200A3.500 3.500 0 1 0 11 17.300V8l7-1.500v5.700A3.500 3.500 0 1 0 20 15.300V1z',
  pantalla: 'M3 9h18v11H3zM3.300 7.500l1-3.700 3 .8-1.700 3zM8 7.500l2-3.400 3 .8-1.700 2.600zM13.500 7.500L15.700 4l3 .8-1.700 2.700z',
  vida: 'M3 3h18v13h-9l-5 5v-5H3zM7 7v2h10V7zM7 11v2h7v-2z',
  tecnologia: 'M7 1h10a1 1 0 0 1 1 1v20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm1 3v13h8V4zM11 19v2h2v-2z',
  actualidad: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4.500l3.800 2.800-1.400 4.500H9.600L8.200 9.300zM12 4l-1.500 1-3-1 4.500-.5zM4 12l1.700.5.7 3L5 16zM9 18.500l1.500-1.200h3l1.500 1.200-3 1zM18.300 12.500L20 12l-1 4-1.400-.5z',
  escudo: 'M12 2l8 3v6c0 5.500-3.500 9-8 11-4.500-2-8-5.500-8-11V5z', tiempo: 'M9 1h6v2H9zM12 5a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zm-1 3h2v5l3.500 2-1 1.700L11 14.300z',
  cincuenta: 'M4 5h16v6H4zM4 14h16v5H4zM6 16v1h12v-1z', dobles: 'M4 7l3.500 4L4 15l1.500 1.500L9 12.500l3.500 4L14 15l-3.500-4L14 7l-1.500-1.500L9 9.500l-3.500-4zM15 9q0-3 3-3t3 3q0 2-3 5h3v2h-6v-2q4-3.500 4-5 0-1-1-1t-1 1z',
  comodin: 'M12 2l2.500 6.500L21 9l-5 4.500L17.500 21 12 17l-5.500 4L8 13.500 3 9l6.500-.5z', relampago: 'M13 1L4 14h6l-2 9 11-14h-7z',
};
export const glifo = (n, clase = '') => s('svg', { viewBox: '0 0 24 24', class: `icono ${clase}`, 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: G[n] || G.vida, 'fill-rule': 'evenodd' }));
export const trazoGlifo = (n) => G[n];
