import { h } from '/js/dom.js';
import { colorDe, plural, caraDe, juntar, cronica, CAIDA } from './comun.js';

export function crearVista(api) {
  let fase = null, ronda = null, tocados = new Map(), ocupado = false, ultima = null, llega = 0, reloj = null;
  const enviar = async (r, tipo, d = {}) => { if (ocupado) return; ocupado = true; api.sonidos.tocar('toque'); try { await api.enviar(tipo, { r, ...d }); } finally { ocupado = false; } };
  const bola = (n, extra) => h('span', { class: `bin-bola ${extra || ''}`, 'data-k': `b${n}`, vars: { '--bola': colorDe(n) } }, h('span', null, String(n)));
  /** Marcar se ve al instante; si el servidor no lo acepta, se deshace. */
  async function marcar(p, n, si) { tocados.set(n, si); api.sonidos.tocar('toque'); api.repintar(); const r = await api.enviar('marcar', { r: p.ronda, numero: n, si }); if (!r || !r.ok) { tocados.delete(n); api.repintar(); } }
  function carton(p, y, marcado) {
    return h('div', { class: 'bin-carton', 'data-k': `c${p.ronda}`, role: 'group', 'aria-label': 'Tu cartón' }, y.carton.map((f, i) => h('div', { class: `bin-fila ${f.every(marcado) ? 'llena' : ''}`, 'data-k': `f${i}` }, f.map((n) => h('button', { type: 'button', 'data-k': `n${n}`, class: marcado(n) ? 'marcado' : '', 'aria-pressed': String(marcado(n)), disabled: p.fase === 'reparto' || y.solo, onclick: () => marcar(p, n, !marcado(n)) }, String(n))))));
  }
  const solo = (p, y) => h('button', { type: 'button', class: 'bin-solo', 'data-k': 'solo', role: 'switch', 'aria-checked': String(y.solo), onclick: () => enviar(p.ronda, 'solo', { si: !y.solo }) }, h('span', { class: 'bin-palanca', 'aria-hidden': 'true' }), 'Que se marque solo');
  function cuerpo(p, y, e) {
    if (p.fase === 'podio') return [h('ul', { class: 'bin-historia', 'data-k': 'h' }, p.historia.map((x, i) => h('li', { 'data-k': String(i) }, p.historia.length > 1 && h('strong', null, `Cartón ${i + 1}. `), cronica(x)))),
      h('ol', { class: 'bin-tabla', 'data-k': 'tabla' }, p.podio.gente.map((g, i) => h('li', { 'data-k': g.id, class: g.id === e.yo.id ? 'yo' : '' }, h('span', null, `${i + 1}. ${g.nombre}`), h('strong', null, String(g.puntos)))))];
    for (const [n, si] of tocados) if (y.marcas.includes(n) === si) tocados.delete(n);
    const cayendo = y.solo && Date.now() < llega; const marcado = (n) => tocados.get(n) ?? (y.marcas.includes(n) && !(cayendo && n === p.ultima)); // lo que se marca solo espera a que la bola caiga en la tele
    const filas = y.carton.map((f) => f.every(marcado));
    if (p.fase === 'reparto') return [h('p', { 'data-k': 't' }, y.hecho ? `Listo. Faltan ${p.progreso.total - p.progreso.hechos} por decidirse.` : 'Este es tu cartón. ¿Te gusta?'), carton(p, y, marcado),
      h('div', { class: 'bin-botones', 'data-k': 'bs' }, h('button', { type: 'button', class: 'boton grande', 'data-k': 'si', disabled: y.hecho, onclick: () => enviar(p.ronda, 'listo') }, y.hecho ? 'Esperando a los demás' : 'Me lo quedo'), !y.hecho && h('button', { type: 'button', class: 'boton claro', 'data-k': 'otro', onclick: () => enviar(p.ronda, 'otro') }, 'Dame otro')), solo(p, y)];
    const linea = filas.some(Boolean) && (!p.hayLinea || (p.canto && p.canto.tipo === 'linea' && !y.hasCantado)), bingo = filas.length > 0 && filas.every(Boolean) && !y.hasCantado; const esperar = (q) => p.canto && p.canto.tipo !== q;
    return [p.canto ? h('div', { class: 'bin-canto', 'data-k': 'canto', role: 'status' }, h('strong', null, p.titulo), h('div', null, p.canto.quienes.map((q) => caraDe(e, q.id)), h('span', null, juntar(p.canto.quienes.map((q) => q.nombre)))))
      : h('div', { class: 'bin-salen', 'data-k': `s${p.salidas.length}` }, bola(p.ultima, 'grande'), h('div', null, h('p', { class: 'bin-apodo' }, p.apodo ? `¡${p.apodo[0].toLocaleUpperCase('es')}${p.apodo.slice(1)}!` : `Bola ${p.salidas.length}`), h('p', { class: 'bin-antes' }, h('span', { class: 'solo-lector' }, 'Antes: '), p.salidas.slice(-5, -1).reverse().map((n) => bola(n))))),
      carton(p, y, marcado),
      h('div', { class: 'bin-botones dos', 'data-k': 'cantos' }, !(p.hayLinea && !(p.canto && p.canto.tipo === 'linea')) && h('button', { type: 'button', 'data-k': 'l', class: `bin-cantar ${linea ? 'lista' : ''}`, disabled: !linea || y.hasCantado || esperar('linea'), onclick: () => enviar(p.ronda, 'cantar', { que: 'linea' }) }, '¡Línea!'),
        h('button', { type: 'button', 'data-k': 'b', class: `bin-cantar ${bingo ? 'lista' : ''}`, disabled: !bingo || !!esperar('bingo'), onclick: () => enviar(p.ronda, 'cantar', { que: 'bingo' }) }, '¡Bingo!')),
      h('p', { class: 'nota', 'data-k': 'n', role: 'status' }, y.hasCantado ? '¡Has cantado tú!' : p.canto ? '¿La tienes tú también? Cántala ya.' : bingo ? '¡Lo tienes todo! Canta bingo.' : linea ? '¡Tienes una fila! Canta línea.' : y.solo ? 'Se marca solo, pero cantas tú.' : 'Toca los números que vayan saliendo.'), solo(p, y),
      h('details', { class: 'bin-todas', 'data-k': 'todas' }, h('summary', null, `Ver las que han salido (${p.salidas.length})`), h('p', null, [...p.salidas].sort((a, b) => a - b).join(', ')))];
  }
  return {
    pintar(e) {
      const p = e.juego, y = e.yo.juego; if (ronda !== p.ronda) { ronda = p.ronda; tocados = new Map(); } if (fase !== p.fase) { if (p.fase === 'reparto' || p.fase === 'podio') window.scrollTo(0, 0); fase = p.fase; }
      if (ultima !== p.ultima) { if (ultima !== null && p.ultima && !api.menosMovimiento()) { llega = Date.now() + CAIDA; clearTimeout(reloj); reloj = setTimeout(api.repintar, CAIDA + 30); } ultima = p.ultima; }
      return h('div', { class: 'bin-movil', 'data-k': 'bin' }, h('p', { class: 'bin-datos', 'data-k': 'd' }, h('span', null, p.rondas > 1 ? `Cartón ${p.ronda} de ${p.rondas}` : 'Bingo familiar'), h('strong', null, plural(y.puntos, 'punto', 'puntos'))),
        h('h1', { 'data-k': 't', class: p.canto ? 'solo-lector' : '', 'aria-live': 'polite' }, p.titulo), h('div', { class: 'bin-cuerpo', 'data-k': p.fase === 'podio' ? 'podio' : `r${p.ronda}` }, cuerpo(p, y, e)));
    },
    desmontar() { clearTimeout(reloj); },
    efecto(e) { if (e.tipo === 'cantado') { api.sonidos.tocar(e.que === 'linea' ? 'conquista' : 'final'); if (navigator.vibrate) navigator.vibrate(150); } if (e.tipo === 'final') api.confeti({ cantidad: 80 }); },
  };
}
