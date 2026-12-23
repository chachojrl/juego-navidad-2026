// El servidor dice cuánto queda; aquí solo se dibuja la cuenta atrás.
import { h } from './dom.js';
let dato = null, recibido = 0, alTic = null, ultimo = null;
export function ponerTiempo(t) { dato = t; recibido = performance.now(); refrescar(); }
export function restante() {
  if (!dato || !dato.activo) return 0;
  return Math.max(0, dato.pausado ? dato.restante : dato.restante - (performance.now() - recibido));
}
export function alUltimosSegundos(fn) { alTic = fn; }
export function reloj() {
  return h('div', { class: 'reloj', 'data-k': 'reloj', 'data-fijo': true, 'data-reloj': true, role: 'timer', 'aria-label': 'Tiempo restante' },
    h('span', { class: 'reloj-num' }), h('span', { class: 'reloj-pista', 'aria-hidden': 'true' }, h('span', { class: 'reloj-barra' })));
}
function refrescar() {
  const ms = restante(); const seg = Math.ceil(ms / 1000); const hay = dato && dato.activo;
  document.querySelectorAll('[data-reloj]').forEach((el) => {
    el.classList.toggle('oculto', !hay); el.classList.toggle('urge', !!hay && seg <= 5 && !dato.pausado);
    el.querySelector('.reloj-num').textContent = hay ? String(seg) : '';
    el.querySelector('.reloj-barra').style.transform = `scaleX(${hay && dato.total ? ms / dato.total : 0})`;
  });
  if (hay && !dato.pausado && seg !== ultimo && seg <= 5 && seg > 0 && alTic) alTic(seg);
  ultimo = seg;
}
setInterval(refrescar, 200);
