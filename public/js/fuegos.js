import { menosMovimiento } from './dom.js';
const COLORES = ['#ffd866', '#ff8fa3', '#8fd8ff', '#c9a7ff', '#9df0c0', '#fff4d6'];
/** Fuegos artificiales dentro de `padre`. `ritmo` son los milisegundos entre cohetes. Con «menos movimiento», quedan dibujados y quietos. Devuelve cómo pararlos. */
export function fuegos(padre = document.body, { ritmo = 1500, fuerza = 0.8 } = {}) {
  const c = document.createElement('canvas'); c.className = 'fuegos'; c.setAttribute('aria-hidden', 'true'); c.setAttribute('data-k', 'fuegos'); c.setAttribute('data-fijo', ''); padre.appendChild(c); const g = c.getContext('2d');
  let vivo = true, marca = 0, antes = 0, siguiente = 0; const cohetes = [];
  const medir = () => { const W = c.clientWidth || innerWidth, H = c.clientHeight || innerHeight; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } };
  const nuevo = (x, y) => { const n = 30 + Math.floor(Math.random() * 22), dos = Math.random() < 0.4; const color = COLORES[Math.floor(Math.random() * COLORES.length)], otro = COLORES[Math.floor(Math.random() * COLORES.length)]; return { x, y, t: 0, sube: 650, vida: 1900, r: 0.13 + Math.random() * 0.1, chispas: Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + Math.random() * 0.1, v: dos && i % 2 ? 0.55 : 0.9 + Math.random() * 0.14, c: dos && i % 2 ? otro : color })) }; };
  function dibujar(q) {
    const W = c.width, H = c.height, m = Math.min(W, H * 1.4), x = q.x * W, y = q.y * H; g.lineCap = 'round';
    if (q.t < q.sube) { const k = q.t / q.sube, yy = H + (y - H) * (1 - (1 - k) ** 2); g.globalAlpha = fuerza * 0.8; g.strokeStyle = '#fff4d6'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, yy + H * 0.04 * (1 - k)); g.lineTo(x, yy); g.stroke(); return; }
    const k = (q.t - q.sube) / q.vida, abre = 1 - (1 - k) ** 3, cola = Math.max(0, 1 - (1 - Math.max(0, k - 0.09)) ** 3); g.globalAlpha = fuerza * Math.min(1, (1 - k) * 1.7); g.lineWidth = Math.max(1.5, m * 0.0042);
    for (const p of q.chispas) { const R = q.r * m * p.v, cae = m * 0.05; g.strokeStyle = p.c; g.beginPath(); g.moveTo(x + Math.cos(p.a) * R * cola, y + Math.sin(p.a) * R * cola + cae * k * k); g.lineTo(x + Math.cos(p.a) * R * abre, y + Math.sin(p.a) * R * abre + cae * k * k + 0.1); g.stroke(); }
  }
  const quieto = () => { medir(); for (const [x, y, t] of [[0.14, 0.26, 1150], [0.86, 0.2, 1300], [0.5, 0.12, 1050]]) dibujar({ ...nuevo(x, y), t }); g.globalAlpha = 1; };
  const paso = (t) => {
    if (!vivo) return; marca = requestAnimationFrame(paso); if (t - antes < 24) return; const dt = antes ? Math.min(80, t - antes) : 0; antes = t; medir(); g.clearRect(0, 0, c.width, c.height);
    if (t >= siguiente && cohetes.length < 9) { cohetes.push(nuevo(0.06 + Math.random() * 0.88, 0.1 + Math.random() * 0.42)); siguiente = t + ritmo * (0.6 + Math.random() * 0.8); }
    for (let i = cohetes.length - 1; i >= 0; i--) { const q = cohetes[i]; q.t += dt; if (q.t >= q.sube + q.vida) cohetes.splice(i, 1); else dibujar(q); } g.globalAlpha = 1;
  };
  if (menosMovimiento()) { quieto(); addEventListener('resize', quieto); } else marca = requestAnimationFrame(paso);
  return () => { vivo = false; cancelAnimationFrame(marca); removeEventListener('resize', quieto); c.remove(); };
}
