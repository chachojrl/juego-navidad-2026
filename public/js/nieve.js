import { menosMovimiento } from './dom.js';
/** Nevada tranquila para la tele. Con «menos movimiento», los copos se quedan quietos. */
let lienzo = null, marca = 0;
export function nieve(activa) {
  if (activa === !!lienzo) return; if (!activa) { cancelAnimationFrame(marca); lienzo.remove(); lienzo = null; return; }
  const c = lienzo = document.createElement('canvas'); c.className = 'nieve'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c); const g = c.getContext('2d');
  const copos = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: 0.018 + Math.random() * 0.035, d: Math.random() * 6 })); let antes = 0;
  const pinta = (t) => {
    if (lienzo !== c) return; const W = innerWidth, H = innerHeight; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const dt = antes ? Math.min(100, t - antes) : 0; antes = t; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(255, 250, 240, 0.75)'; const k = Math.max(1, H / 900);
    for (const q of copos) { q.y += (q.v * dt) / 1000; if (q.y > 1.01) { q.y = -0.01; q.x = Math.random(); } g.beginPath(); g.arc(q.x * W + Math.sin(t / 1800 + q.d) * 14, q.y * H, q.r * k, 0, 7); g.fill(); }
  };
  if (menosMovimiento()) { pinta(0); return; }
  const paso = (t) => { if (lienzo !== c) return; if (t - antes > 30) pinta(t); marca = requestAnimationFrame(paso); }; marca = requestAnimationFrame(paso); // unos 30 por segundo: basta y no cansa a la tele
}
