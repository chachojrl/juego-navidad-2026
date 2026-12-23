import { menosMovimiento } from './dom.js';
/** Confeti de papel de seda sobre toda la pantalla. No hace nada si se prefiere menos movimiento. */
export function confeti({ ms = 4500, cantidad = 140, colores = ['#8fd8ff', '#ffc247', '#e2394b', '#fffaf0', '#3fa37c'] } = {}) {
  if (menosMovimiento()) return;
  const c = document.createElement('canvas'); c.className = 'confeti'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  const g = c.getContext('2d'); const W = (c.width = innerWidth), H = (c.height = innerHeight); const t0 = performance.now();
  const p = Array.from({ length: cantidad }, () => ({ x: Math.random() * W, y: -Math.random() * H * 0.7, v: 0.12 + Math.random() * 0.22, w: 6 + Math.random() * 8, a: Math.random() * 6, g: (Math.random() - 0.5) * 0.008, d: Math.random() * 6, c: colores[Math.floor(Math.random() * colores.length)] }));
  let antes = t0;
  const paso = (t) => {
    const dt = Math.min(50, t - antes); antes = t; g.clearRect(0, 0, W, H); g.globalAlpha = Math.min(1, Math.max(0, (t0 + ms - t) / 700));
    for (const q of p) { q.y += q.v * dt; q.a += q.g * dt; q.x += Math.sin(t / 600 + q.d) * 0.6; g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.fillStyle = q.c; g.fillRect(-q.w / 2, -q.w / 3, q.w, (q.w / 1.5) * Math.abs(Math.cos(t / 260 + q.d))); g.restore(); }
    if (t < t0 + ms) requestAnimationFrame(paso); else c.remove();
  };
  requestAnimationFrame(paso);
}
