// Sonidos sintetizados: no hay archivos que descargar. Empiezan en silencio.
import { almacen } from './dom.js';
let ctx = null; let activo = almacen('nochebuena:sonido') === true;
const abrir = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { ctx = null; } };
// Los navegadores solo dejan sonar tras un toque de la persona.
window.addEventListener('pointerdown', () => { if (activo) abrir(); });
window.addEventListener('keydown', () => { if (activo) abrir(); });
function nota(f, cuando, dura, vol = 0.12, tipo = 'triangle') {
  const o = ctx.createOscillator(), g = ctx.createGain(); const t = ctx.currentTime + cuando;
  o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dura + 0.05);
}
const campana = (f, t = 0, v = 0.12) => { nota(f, t, 1.2, v, 'sine'); nota(f * 2.76, t, 0.6, v / 3, 'sine'); nota(f * 5.4, t, 0.25, v / 6, 'sine'); };
const PIEZAS = {
  toque: () => nota(660, 0, 0.09, 0.06), tic: () => nota(990, 0, 0.05, 0.05, 'square'), fase: () => campana(784, 0, 0.07),
  conquista: () => [523, 659, 784, 1047].forEach((f, i) => campana(f, i * 0.11)), robo: () => [784, 740, 698, 988, 1175].forEach((f, i) => nota(f, i * 0.09, 0.22, 0.1, 'sawtooth')),
  fallo: () => [330, 262, 196].forEach((f, i) => nota(f, i * 0.16, 0.3, 0.1)), comodin: () => [880, 1109, 1319, 1760].forEach((f, i) => nota(f, i * 0.06, 0.25, 0.08, 'sine')),
  campanada: () => { [98, 196, 233, 294, 392].forEach((f, i) => nota(f, 0, 2.8 - i * 0.4, 0.2 / (1 + i * 0.6), 'sine')); nota(784, 0, 0.3, 0.05); }, cuarto: () => { campana(523, 0, 0.1); campana(392, 0.45, 0.1); },
  final: () => [523, 523, 523, 698, 880, 1047, 880, 1047].forEach((f, i) => campana(f, i * 0.17, 0.13)),
};
export const sonidos = {
  tocar(n) { if (!activo) return; abrir(); if (ctx && PIEZAS[n]) PIEZAS[n](); },
  get activo() { return activo; },
  alternar() { activo = !activo; almacen('nochebuena:sonido', activo); if (activo) { abrir(); this.tocar('fase'); } return activo; },
};
