import { h } from '/js/dom.js';
import { crearBombo, TAMANO } from './bombo.js';
import { colorDe, plural, caraDe, juntar, cronica, CAIDA } from './comun.js';

/** Voz del propio ordenador: solo las que funcionan sin internet. */
function decir(texto) {
  const s = window.speechSynthesis; if (!s) return; const l = s.getVoices().filter((v) => v.localService && /^es\b/i.test(v.lang)); const voz = l.find((v) => /es[-_]ES/i.test(v.lang)) || l[0]; if (!voz) return;
  s.cancel(); const u = new SpeechSynthesisUtterance(texto); u.voice = voz; u.lang = voz.lang; u.rate = 0.92; s.speak(u);
}
export function crearVista(api) {
  const quieto = () => api.menosMovimiento(); const bombo = crearBombo({ buscar: () => document.getElementById('bin-bombo'), quieto }); let primera = true, reloj = null;
  if (window.speechSynthesis) window.speechSynthesis.getVoices(); // algunas tardan en cargar
  const mini = (n) => h('li', { 'data-k': `m${n}`, class: 'bin-bola', vars: { '--bola': colorDe(n) } }, h('span', null, String(n)));
  function cuerpo(p, e) {
    if (p.fase === 'podio') return h('div', { class: 'bin-final', 'data-k': 'final' }, h('ol', { class: 'bin-tabla', 'data-k': 'tabla' }, p.podio.gente.slice(0, 8).map((g, i) => h('li', { 'data-k': g.id, class: p.ganadores.includes(g.id) ? 'yo' : '' }, h('span', null, caraDe(e, g.id), `${i + 1}. ${g.nombre}`), h('strong', null, String(g.puntos))))), h('ul', { class: 'bin-historia', 'data-k': 'h' }, p.historia.map((x, i) => h('li', { 'data-k': String(i) }, p.historia.length > 1 && h('strong', null, `Cartón ${i + 1}. `), cronica(x)))));
    const estado = p.fase === 'reparto' ? `Quedaos con el cartón o pedid otro. Listos: ${p.progreso.hechos} de ${p.progreso.total}.` : p.casi ? `${p.casi === 1 ? 'A 1 persona le falta' : `A ${p.casi} personas les falta`} un solo número.` : p.hayLinea ? 'La línea ya está cantada.' : 'Tocad en el móvil los números que tengáis.';
    return [h('div', { class: 'bin-escena', 'data-k': 'escena' }, h('canvas', { id: 'bin-bombo', 'data-k': 'bombo', 'data-fijo': '', ...TAMANO, role: 'img', 'aria-label': p.ultima ? `Bola ${p.ultima}` : 'El bombo, girando' }),
      p.apodo && h('p', { class: 'bin-apodo', 'data-k': `a${p.salidas.length}` }, `¡${p.apodo[0].toLocaleUpperCase('es')}${p.apodo.slice(1)}!`),
      h('ul', { class: 'bin-ultimas', 'data-k': 'u', 'aria-label': 'Las anteriores' }, p.salidas.slice(-7, -1).reverse().map(mini)), h('p', { class: 'bin-estado', 'data-k': 'e' }, estado)),
    h('ol', { class: `bin-panel ${p.bolas < 90 ? 'corto' : ''}`, 'data-k': `p${p.ronda}`, 'aria-label': 'Números que han salido' }, Array.from({ length: p.bolas }, (_, i) => i + 1).map((n) => h('li', { 'data-k': `n${n}`, class: `${p.salidas.includes(n) ? 'fuera' : ''} ${n === p.ultima ? 'ultima' : ''}`, vars: { '--bola': colorDe(n) } }, String(n)))),
    p.canto && h('div', { class: `bin-canto ${p.canto.tipo}`, 'data-k': 'canto' }, h('strong', null, p.titulo), h('div', null, p.canto.quienes.slice(0, 5).map((q) => h('span', { 'data-k': q.id }, caraDe(e, q.id)))), h('p', null, juntar(p.canto.quienes.map((q) => q.nombre))), h('p', { class: 'nota' }, '¿Alguien más? ¡Que lo cante ya!'))];
  }
  return {
    pintar(e) {
      const p = e.juego; if (p.fase !== 'podio') { const animar = !primera; primera = false; const fuera = new Set(p.salidas); const quedan = Array.from({ length: p.bolas }, (_, i) => i + 1).filter((n) => !fuera.has(n)); queueMicrotask(() => bombo.poner(p.ultima, quedan, animar)); }
      return h('div', { class: 'bin-tele', 'data-k': 'tele' }, h('div', { class: 'bin-cabeza', 'data-k': 'c' }, h('h1', { 'aria-live': 'polite' }, p.titulo), p.fase !== 'podio' && h('p', null, `${p.rondas > 1 ? `Cartón ${p.ronda} de ${p.rondas}. ` : ''}${plural(p.salidas.length, 'bola', 'bolas')} de ${p.bolas}`)), h('div', { class: 'bin-cuerpo', 'data-k': p.fase === 'podio' ? 'podio' : 'juego' }, cuerpo(p, e)));
    },
    efecto(e) {
      if (e.tipo === 'bola') { clearTimeout(reloj); reloj = setTimeout(() => { api.sonidos.tocar('fase'); if (api.sonidos.activo) decir(e.apodo ? `${e.numero}. ${e.apodo}` : String(e.numero)); }, quieto() ? 0 : CAIDA - 300); return; }
      if (e.tipo === 'cantado') { clearTimeout(reloj); api.sonidos.tocar(e.que === 'linea' ? 'conquista' : 'final'); if (api.sonidos.activo && e.primera) setTimeout(() => decir(e.que === 'linea' ? '¡Han cantado línea!' : '¡Han cantado bingo!'), 900); api.confeti({ ms: e.que === 'linea' ? 2500 : 6000, cantidad: e.que === 'linea' ? 120 : 260 }); }
      if (e.tipo === 'final') api.confeti({ ms: 6000, cantidad: 200 });
    },
    desmontar() { clearTimeout(reloj); bombo.parar(); if (window.speechSynthesis) window.speechSynthesis.cancel(); },
  };
}
