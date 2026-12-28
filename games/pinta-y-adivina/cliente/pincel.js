// El dedo que dibuja: pinta al momento en este móvil y va mandando los trozos en orden, sin pasarse del ritmo que admite el servidor.
import { ANCHO, ALTO, rayar, todo } from './comun.js';
const PAUSA = 110, TROZO = 120;
export function crearPincel(api, alCambiar) {
  let n = null, trazos = [], el = null, dedo = null, color = 0, grosor = 1, lleno = false;
  let ct = 0, cd = 0, vuelo = false, ordenes = [], epoca = 0, activo = false, fallos = 0; // por dónde va lo enviado
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const redibujar = () => { if (el) todo(el, trazos); };
  async function bombear() {
    if (activo) return; activo = true; const ronda = n;
    while (n === ronda && n !== null) {
      const orden = ordenes.shift(); let r; const antes = epoca;
      if (orden) r = await api.enviar(orden, { n });
      else {
        const t = trazos[ct]; if (!t) break; const p = t.p.slice(cd * 2, (cd + TROZO) * 2); if (!p.length) { if (ct < trazos.length - 1) { ct++; cd = 0; continue; } break; }
        vuelo = true; r = await api.enviar('trazo', { n, t: ct, d: cd, c: t.c, g: t.g, p }); vuelo = false; if (r.ok && antes === epoca) cd += p.length / 2;
      }
      if (n !== ronda) break;
      if (r.ok) fallos = 0;
      else if (/No cabe/.test(r.error)) { if (antes === epoca && trazos[ct]) { trazos[ct].p.length = cd * 2; trazos.length = cd ? ct + 1 : ct; } lleno = true; dedo = null; redibujar(); }
      else if (++fallos > 5) break; else { await espera(600); if (n !== ronda) break; ordenes = ['borrar']; ct = 0; cd = 0; epoca++; } // se perdió algo: se manda todo otra vez
      await espera(PAUSA);
    }
    activo = false; if (n !== null && n !== ronda) bombear();
  }
  const punto = (ev) => { const r = el.getBoundingClientRect(); const lim = (v, m) => Math.max(0, Math.min(m, Math.round(v * m))); return [lim((ev.clientX - r.left) / r.width, ANCHO), lim((ev.clientY - r.top) / r.height, ALTO)]; };
  const abajo = (ev) => { if (lleno || dedo !== null || ev.button > 0) return; ev.preventDefault(); dedo = ev.pointerId; try { el.setPointerCapture(dedo); } catch { /* sin captura también funciona */ } const t = { c: color, g: grosor, p: punto(ev) }; trazos.push(t); rayar(el.getContext('2d'), t); bombear(); if (trazos.length === 1) alCambiar(); };
  const mueve = (ev) => { if (ev.pointerId !== dedo) return; const t = trazos.at(-1); if (!t) return; const [x, y] = punto(ev), k = t.p.length; if (Math.hypot(x - t.p[k - 2], y - t.p[k - 1]) < 5) return; t.p.push(x, y); rayar(el.getContext('2d'), t, k / 2); bombear(); };
  const arriba = (ev) => { if (ev.pointerId === dedo) dedo = null; };
  return {
    get color() { return color; }, get grosor() { return grosor; }, get vacio() { return !trazos.length; }, get lleno() { return lleno; },
    poner(c, g) { if (c !== null) color = c; if (g !== null) grosor = g; alCambiar(); },
    eventos: { onpointerdown: abajo, onpointermove: mueve, onpointerup: arriba, onpointercancel: arriba },
    /** Empieza (o recupera, si se recargó la página) el dibujo de una ronda. */
    ronda(nueva, guardados) { if (n === nueva) return; n = nueva; trazos = (guardados || []).map((t) => ({ ...t, p: [...t.p] })); ct = Math.max(0, trazos.length - 1); cd = trazos.length ? trazos[ct].p.length / 2 : 0; ordenes = []; epoca++; dedo = null; lleno = false; fallos = 0; el = null; },
    parar() { n = null; el = null; dedo = null; },
    montar(nuevo) { if (nuevo && nuevo !== el) { el = nuevo; redibujar(); } },
    deshacer() { const i = trazos.length - 1; if (i < 0) return; dedo = null; trazos.pop(); lleno = false; if (i < ct || (i === ct && (cd > 0 || vuelo))) { ordenes.push('deshacer'); epoca++; } if (i <= ct) { ct = i; cd = 0; } redibujar(); bombear(); alCambiar(); },
    borrar() { if (!trazos.length) return; dedo = null; trazos = []; ordenes = ['borrar']; ct = 0; cd = 0; epoca++; lleno = false; redibujar(); bombear(); alCambiar(); },
  };
}
