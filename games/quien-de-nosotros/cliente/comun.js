import { s } from '/js/dom.js';
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const dibujoDe = (e, id) => (e.sala.jugadores.find((j) => j.id === id) || {}).avatar;
export const corona = () => s('svg', { viewBox: '0 0 24 24', class: 'qdn-corona', 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: 'M3 7l5 4 4-7 4 7 5-4-2 12H5z' }));
export const sonido = (api, e) => api.sonidos.tocar(e.tipo === 'final' ? 'final' : e.hay ? 'conquista' : 'fallo');
