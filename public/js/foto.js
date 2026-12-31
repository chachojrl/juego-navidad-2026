import { h } from './dom.js';
// La foto se encuadra y se reduce en el propio móvil: al servidor solo llega un cuadrado pequeño.
const LADO = 320, MAX_BYTES = 40000;
const cargar = (archivo) => new Promise((ok, mal) => { const dir = URL.createObjectURL(archivo); const i = new Image(); i.onload = () => { URL.revokeObjectURL(dir); ok(i); }; i.onerror = () => { URL.revokeObjectURL(dir); mal(new Error('ilegible')); }; i.src = dir; });
const aJpeg = (lienzo, q) => new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', q));

/** Abre el encuadre. `guardar(bytes)` devuelve un texto de error o nada si ha ido bien. */
export async function encuadrar(archivo, guardar) {
  const img = await cargar(archivo); const r = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)); const W = Math.max(1, Math.round(img.naturalWidth * r)), H = Math.max(1, Math.round(img.naturalHeight * r));
  const base = h('canvas', { width: W, height: H }); base.getContext('2d').drawImage(img, 0, 0, W, H);
  const lienzo = h('canvas', { width: LADO, height: LADO, class: 'foto-lienzo', tabindex: '0', role: 'img', 'aria-label': 'Tu foto. Arrástrala o usa las flechas para centrar la cara.' }); const c = lienzo.getContext('2d');
  let zoom = 1, x = W / 2, y = H * 0.45, dedo = null;
  const lado = () => Math.min(W, H) / zoom;
  const pinta = () => { const l = lado(); x = Math.min(W - l / 2, Math.max(l / 2, x)); y = Math.min(H - l / 2, Math.max(l / 2, y)); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, LADO, LADO); c.drawImage(base, x - l / 2, y - l / 2, l, l, 0, 0, LADO, LADO); };
  const mover = (dx, dy) => { x -= dx * lado(); y -= dy * lado(); pinta(); };
  lienzo.addEventListener('pointerdown', (e) => { dedo = e; lienzo.setPointerCapture(e.pointerId); });
  lienzo.addEventListener('pointermove', (e) => { if (!dedo || e.pointerId !== dedo.pointerId) return; const a = lienzo.getBoundingClientRect().width; mover((e.clientX - dedo.clientX) / a, (e.clientY - dedo.clientY) / a); dedo = e; });
  for (const t of ['pointerup', 'pointercancel']) lienzo.addEventListener(t, () => { dedo = null; });
  lienzo.addEventListener('keydown', (e) => { const d = { ArrowLeft: [0.05, 0], ArrowRight: [-0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (d) { e.preventDefault(); mover(...d); } });
  const error = h('p', { class: 'error', role: 'alert' }); const boton = h('button', { type: 'button', class: 'boton grande' }, 'Usar esta foto');
  const caja = h('dialog', { class: 'foto-caja', 'aria-labelledby': 'foto-t' }, h('h2', { id: 'foto-t' }, 'Centra tu cara'), lienzo,
    h('label', null, 'Acercar', h('input', { type: 'range', min: '1', max: '4', step: '0.05', value: '1', oninput: (e) => { zoom = Number(e.target.value); pinta(); } })), error, boton,
    h('button', { type: 'button', class: 'boton claro', onclick: () => cerrar() }, 'Cancelar'));
  const cerrar = () => { if (caja.close && caja.open) caja.close(); caja.remove(); }; caja.addEventListener('close', () => caja.remove());
  boton.addEventListener('click', async () => {
    boton.disabled = true; error.textContent = ''; let b = null;
    for (const q of [0.82, 0.7, 0.55, 0.4, 0.25]) { b = await aJpeg(lienzo, q); if (b && b.size <= MAX_BYTES) break; }
    const mal = b && b.size <= MAX_BYTES ? await guardar(await new Response(b).arrayBuffer()) : 'No se ha podido preparar la foto. Prueba con otra.';
    if (mal) { error.textContent = mal; boton.disabled = false; } else cerrar();
  });
  pinta(); document.body.appendChild(caja); if (caja.showModal) caja.showModal(); else caja.setAttribute('open', '');
}
