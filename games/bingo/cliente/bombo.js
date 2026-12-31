// El bombo de la tele: un lienzo con bolas que chocan de verdad y una que sale rodando, salta y se hace grande.
import { colorDe, CAIDA } from './comun.js';
const W = 1000, H = 700, ESCALA = 1.5, CX = 285, CY = 285, R = 235, r = 29, GX = 790, GY = 300, GR = 178; const SALE = 800, RUEDA = 1430, SALTA = 1950;
export const TAMANO = { width: W * ESCALA, height: H * ESCALA };
const suave = (t) => t * t * (3 - 2 * t), entre = (a, b, t) => a + (b - a) * t, corte = (t) => Math.max(0, Math.min(1, t));

export function crearBombo({ buscar, quieto }) {
  let bolas = [], giro = 0, vel = 1.2, prisa = 0, antes = 0, cuadro = null, actual = null, previa = null, inicio = -1e9, chispas = [], pintadaFija = '', letra = 'Georgia, serif';
  const rampa = (t) => [entre(CX, 640, t), entre(CY + R + 40, 640, t)];
  function llenar(quedan) { // las que hay dentro son las que faltan de verdad, hasta donde caben
    const n = Math.min(26, quedan.length); bolas = bolas.filter((b) => quedan.includes(b.n)).slice(0, n); const libres = quedan.filter((x) => !bolas.some((b) => b.n === x));
    while (bolas.length < n) { const a = Math.random() * 6.28, d = Math.random() * (R - r * 2); bolas.push({ n: libres.splice(Math.floor(Math.random() * libres.length), 1)[0], x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, a }); }
  }
  function mover(dt) {
    const v = vel + prisa * 5; giro += v * dt;
    for (const b of bolas) {
      if (prisa > 0.25 && Math.random() < dt * 9 * prisa) { b.vx += (Math.random() - 0.5) * 900; b.vy -= 500 + Math.random() * 700; } // el revuelo de antes de salir
      b.vy += 1500 * dt; b.vx *= 0.998; b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.hypot(b.x, b.y), tope = R - r - 6;
      if (d > tope) { const nx = b.x / d, ny = b.y / d; b.x = nx * tope; b.y = ny * tope; const c = b.vx * nx + b.vy * ny; if (c > 0) { b.vx -= 1.55 * c * nx; b.vy -= 1.55 * c * ny; } const roce = Math.min(1, dt * 9); b.vx += (-ny * v * R - b.vx) * roce; b.vy += (nx * v * R - b.vy) * roce; } // la pared arrastra
      b.a += (b.vx / r) * dt;
    }
    for (let i = 0; i < bolas.length; i++) for (let j = i + 1; j < bolas.length; j++) { const p = bolas[i], q = bolas[j]; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; if (d >= r * 2) continue; const nx = dx / d, ny = dy / d, m = (r * 2 - d) / 2; p.x -= nx * m; p.y -= ny * m; q.x += nx * m; q.y += ny * m; const c = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; if (c < 0) { const k = c * 0.8; p.vx += k * nx; p.vy += k * ny; q.vx -= k * nx; q.vy -= k * ny; } }
  }
  function bola(g, n, x, y, radio, a = 0) {
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, radio, 0, 6.3); g.fillStyle = colorDe(n); g.fill(); g.rotate(a); g.beginPath(); g.arc(0, 0, radio * 0.66, 0, 6.3); g.fillStyle = '#fffaf0'; g.fill();
    g.fillStyle = '#14282b'; g.font = `400 ${radio * 0.86}px ${letra}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 0, radio * 0.05); g.rotate(-a);
    g.beginPath(); g.ellipse(-radio * 0.4, -radio * 0.62, radio * 0.3, radio * 0.14, -0.6, 0, 6.3); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); g.restore();
  }
  function dibujar(lienzo, ahora) {
    const g = lienzo.getContext('2d'), t = ahora - inicio; g.setTransform(ESCALA, 0, 0, ESCALA, 0, 0); g.clearRect(0, 0, W, H);
    g.strokeStyle = '#a8562f'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(CX - 60, CY - 10); g.lineTo(CX - 175, 672); g.moveTo(CX + 60, CY - 10); g.lineTo(CX + 175, 672); g.stroke(); // patas
    g.beginPath(); g.arc(CX, CY, R, 0, 6.3); g.fillStyle = 'rgba(255,250,240,.13)'; g.fill();
    for (const b of bolas) bola(g, b.n, CX + b.x, CY + b.y, r, b.a);
    g.save(); g.translate(CX, CY); g.rotate(giro); g.strokeStyle = 'rgba(255,216,102,.75)'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.ellipse(0, 0, R, R * (0.12 + 0.16 * (i % 3)), 0, 0, 6.3); g.stroke(); } g.restore(); // reja
    g.strokeStyle = '#ffc247'; g.lineWidth = 13; g.beginPath(); g.arc(CX, CY, R + 4, 0, 6.3); g.stroke(); g.beginPath(); g.arc(CX, CY, 20, 0, 6.3); g.fillStyle = '#ffc247'; g.fill();
    g.save(); g.translate(CX, CY); g.rotate(giro); g.strokeStyle = '#d02c3c'; g.lineWidth = 15; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 78); g.stroke(); g.beginPath(); g.arc(0, 88, 19, 0, 6.3); g.fillStyle = '#fffaf0'; g.fill(); g.restore(); // manivela
    const [x0, y0] = rampa(0), [x1, y1] = rampa(1); g.strokeStyle = '#ffc247'; g.lineWidth = 12; g.beginPath(); g.moveTo(x0 - 60, y0 + 6); g.lineTo(x0 - 40, y0 + r + 4); g.lineTo(x1, y1 + r + 8); g.lineTo(x1 + 34, y1 + r - 10); g.stroke(); // rampa con trampolín
    if (previa && t < 520) { const k = t / 520; g.globalAlpha = 1 - k * k; bola(g, previa, GX + 60 * k, GY + 480 * k * k, GR * (1 - 0.55 * k), k); g.globalAlpha = 1; }
    if (actual) {
      if (t >= SALE && t < SALE + 200) { const k = (t - SALE) / 200; bola(g, actual, x0, entre(CY + R - r, y0, k * k), r); }
      else if (t >= SALE + 200 && t < RUEDA + 100) { const k = corte((t - SALE - 200) / (RUEDA - SALE - 100)); const [x, y] = rampa(k * k * 0.6 + k * 0.4); bola(g, actual, x, y, r, k * 12); }
      else if (t >= RUEDA + 100 && t < SALTA) { const k = (t - RUEDA - 100) / (SALTA - RUEDA - 100); bola(g, actual, entre(x1, GX, suave(k)), entre(y1, GY, k) - Math.sin(k * Math.PI) * 190, entre(r, GR, k * k), 12 + k * (Math.PI * 4 - 12)); }
      else if (t >= SALTA) { const k = (t - SALTA) / 700, bote = k < 1 ? Math.sin(k * 13) * (1 - k) * 0.13 : 0; g.save(); g.translate(GX, GY); g.scale(1 + bote, 1 - bote); bola(g, actual, 0, 0, GR); g.restore(); }
    }
    for (const c of chispas) { const k = (ahora - c.t) / 800; if (k < 0 || k > 1) continue; g.globalAlpha = 1 - k; g.fillStyle = c.c; const d = GR + 130 * Math.sqrt(k); g.beginPath(); g.arc(GX + Math.cos(c.a) * d, GY + Math.sin(c.a) * d + 60 * k * k, 9 * (1 - k * 0.6), 0, 6.3); g.fill(); } g.globalAlpha = 1;
  }
  function paso(ahora) {
    const lienzo = buscar(); if (!lienzo) { cuadro = null; antes = 0; return; } cuadro = requestAnimationFrame(paso);
    const dt = Math.min(0.034, antes ? (ahora - antes) / 1000 : 0.016); antes = ahora; const quiere = performance.now() - inicio < SALE + 100 ? 1 : 0; prisa += (quiere - prisa) * Math.min(1, dt * 7); mover(dt / 2); mover(dt / 2); dibujar(lienzo, performance.now());
  }
  return {
    /** Se llama en cada repintado; solo se anima si la bola es nueva. */
    poner(ultima, quedan, animar) {
      letra = getComputedStyle(document.documentElement).getPropertyValue('--rotulo') || letra; llenar(quedan);
      if (ultima !== actual) { const mueve = animar && !quieto(); previa = mueve ? actual : null; actual = ultima; inicio = mueve ? performance.now() : -1e9; if (mueve) { const t = inicio + SALTA; chispas = Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * 6.28, t, c: i % 2 ? '#ffc247' : colorDe(ultima) })); } }
      if (quieto()) { const l = buscar(), marca = `${ultima}:${quedan.length}`; if (l && (pintadaFija !== marca || l.dataset.hecho !== '1')) { pintadaFija = marca; l.dataset.hecho = '1'; vel = 0; for (let i = 0; i < 240; i++) mover(0.016); dibujar(l, 0); } return; }
      if (!cuadro) cuadro = requestAnimationFrame(paso);
    },
    espera: () => (quieto() ? 0 : CAIDA), parar() { if (cuadro) cancelAnimationFrame(cuadro); cuadro = null; },
  };
}
