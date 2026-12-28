import { h } from '/js/dom.js';
import { pregunta, destapada, sonido, plural } from './comun.js';

export function crearVista(api) {
  let ocupado = false, fase = null;
  const enviar = async (t, d) => { if (ocupado) return; ocupado = true; api.sonidos.tocar('toque'); try { await api.enviar(t, d); } finally { ocupado = false; } };
  const van = (p, que) => p.progreso && h('p', { class: 'nota', 'data-k': 'van', role: 'status' }, `${que} ${p.progreso.hechos} de ${p.progreso.total}.`);
  function inventar(p, y) {
    if (y.hecho) return [pregunta(p), h('p', { class: 'men-guardada', 'data-k': 'g' }, y.escrito.texto ? [y.autor ? 'Tu mentira: ' : 'Has dicho: ', h('strong', null, `«${y.escrito.texto}»`)] : 'Tú, a votar. Ahora empiezan las mentiras.'), y.autor && h('p', { 'data-k': 'c' }, 'Cara de no haber roto un plato.'), van(p, 'Han terminado')];
    return [pregunta(p), h('form', { class: 'men-forma', 'data-k': 'forma', onsubmit: (ev) => { ev.preventDefault(); enviar('escribir', { n: p.nFase, texto: ev.currentTarget.elements.texto.value }); } },
      h('label', null, y.autor ? 'Tu mentira' : 'La respuesta de verdad, si la sabes', h('input', { name: 'texto', maxlength: 42, autocomplete: 'off', enterkeyhint: 'send' })), h('p', { class: 'nota' }, y.autor ? 'Corta y creíble. Si engañas a la gente, sumas puntos.' : 'Esta vez mienten otros. Si aciertas ahora, sumas 50 puntos más.'),
      h('button', { type: 'submit', class: 'boton grande' }, y.autor ? 'Guardar mi mentira' : 'Es esta'), !y.autor && h('button', { type: 'button', class: 'boton claro', onclick: () => enviar('nose', { n: p.nFase }) }, 'No tengo ni idea')), van(p, 'Han terminado')];
  }
  const picar = (p, y) => [pregunta(p), h('div', { class: 'men-opciones', 'data-k': 'ops', role: 'group', 'aria-label': 'Respuestas' }, p.opciones.map((o, i) => h('button', { type: 'button', 'data-k': `o${i}`, class: `men-opcion ${y.voto === i ? 'elegida' : ''}`, 'aria-pressed': String(y.voto === i), disabled: y.mia === i, onclick: () => enviar('votar', { n: p.nFase, valor: i }) }, o.texto, y.mia === i && ' (la tuya)'))), van(p, y.hecho ? 'Aún puedes cambiar. Han votado' : 'Han votado')];
  function descubrir(p, y) {
    const mia = y.mia === null ? null : p.opciones[y.mia]; const caido = y.voto !== null && p.opciones[y.voto].abierta && !p.opciones[y.voto].verdad;
    return [pregunta(p), caido && h('p', { class: 'men-aviso mal', 'data-k': 'ca' }, `Has picado${p.opciones[y.voto].autor ? ` con la mentira de ${p.opciones[y.voto].autor}` : ''}.`), p.fin && y.voto !== null && !caido && h('p', { class: 'men-aviso bien', 'data-k': 'bi' }, '¡Has encontrado la verdad!'),
      h('ul', { class: 'men-lista', 'data-k': 'l' }, p.opciones.map((o, i) => h('li', { 'data-k': `o${i}`, class: `${o.abierta ? (o.verdad ? 'verdad' : 'mentira') : ''} ${p.ahora === i ? 'ahora' : ''}` }, h('strong', null, o.texto), o.abierta && destapada(o, 5)))),
      p.fin && h('p', { 'data-k': 'x' }, p.explica), p.fin && h('p', { class: 'men-ganado', 'data-k': 'gan' }, y.ganado ? `Sumas ${plural(y.ganado, 'punto', 'puntos')}.${y.sabia ? ' ¡Y encima ya lo sabías!' : ''}${mia && mia.pican.length ? ` Tu mentira ha engañado a ${plural(mia.pican.length, 'persona', 'personas')}.` : ''}` : 'Esta vez no sumas nada.')];
  }
  function cuerpo(p, y, yo) {
    if (p.fase === 'inventar') return inventar(p, y); if (p.fase === 'picar') return picar(p, y); if (p.fase === 'descubrir') return descubrir(p, y);
    if (p.fase === 'podio') return h('ol', { class: 'men-tabla', 'data-k': 'tabla' }, p.podio.gente.map((g, i) => h('li', { 'data-k': g.id, class: g.id === yo ? 'yo' : '' }, h('span', null, `${i + 1}. ${g.nombre}`, h('small', null, `${plural(g.verdades, 'verdad', 'verdades')}, ${plural(g.engana, 'engañado', 'engañados')}`)), h('strong', null, String(g.puntos)))));
    return null;
  }
  const titulo = (p, y) => (p.fase === 'inventar' ? (y.autor ? 'Te toca mentir' : '¿Sabes cómo acaba?') : p.titulo);
  return {
    pintar(e) {
      const p = e.juego, y = e.yo.juego; const f = p.fase === 'descubrir' ? `d${p.n}` : p.nFase; if (fase !== f) { fase = f; window.scrollTo(0, 0); }
      return h('div', { class: 'men', 'data-k': 'men' }, h('p', { class: 'men-datos', 'data-k': 'd' }, h('span', null, p.fase === 'podio' ? 'Resultado' : `Pregunta ${p.n} de ${p.total}`), h('strong', null, plural(y.puntos, 'punto', 'puntos'))), h('h1', { 'data-k': 't', 'aria-live': 'polite' }, titulo(p, y)), h('div', { class: 'men-cuerpo', 'data-k': `f${f}` }, cuerpo(p, y, e.yo.id)));
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); },
  };
}
