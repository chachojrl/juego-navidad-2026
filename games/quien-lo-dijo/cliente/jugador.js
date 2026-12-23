import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, marcador, cita, reparto, aciertan, premios, sonido, plural } from './comun.js';

export function crearVista(api) {
  let ocupado = false, fase = null;
  const enviar = async (t, d) => { if (ocupado) return null; ocupado = true; api.sonidos.tocar('toque'); try { const r = await api.enviar(t, d); if (d.pregunta) await new Promise((s) => setTimeout(s, 350)); return r; } finally { ocupado = false; } };
  function secretos(p, y) {
    const o = y.hoja; const listos = h('p', { class: 'nota', 'data-k': 'listos', role: 'status' }, p.progreso && `${p.progreso.hechos} de ${p.progreso.total} han terminado`);
    if (!o || !o.pregunta) return h('section', { class: 'dijo-caja', 'data-k': 'hecho' }, h('p', null, o ? 'Ya está todo. Ahora, cara de póquer.' : 'Entras a votar en cuanto terminen de escribir.'), listos);
    const q = o.pregunta;
    return h('form', { class: 'dijo-caja', 'data-k': `q${q.id}`, onsubmit: (ev) => { ev.preventDefault(); enviar('escribir', { pregunta: q.id, texto: ev.currentTarget.elements.texto.value }); } },
      h('p', { class: 'nota' }, `Pregunta ${o.van + 1} de ${o.de}`), h('label', null, h('span', { class: 'dijo-pregunta' }, q.texto), h('input', { name: 'texto', maxlength: 90, autocomplete: 'off', enterkeyhint: 'send' })),
      h('button', { type: 'submit', class: 'boton grande' }, 'Guardar en secreto'), h('button', { type: 'button', class: 'boton claro', onclick: () => enviar('cambiar', { pregunta: q.id }) }, 'Cambiar pregunta'), h('p', { class: 'nota' }, 'Se leerá delante de todos, sin decir que es tuya hasta después de votar.'), listos);
  }
  function votar(p, y, yo) {
    if (y.papel === 'autor') return h('section', { class: 'dijo-caja', 'data-k': 'autor' }, cita(p), h('p', null, 'Participa en la conversación para que no te pillen. Tú no votas.'), h('p', { class: 'nota', role: 'status' }, `Han votado ${p.progreso.hechos} de ${p.progreso.total}`));
    return h('section', { class: 'dijo-caja', 'data-k': 'votar' }, cita(p), h('div', { class: 'dijo-opciones', 'data-k': 'ops', role: 'group', 'aria-label': '¿Quién lo dijo?' }, p.carta.opciones.map((o) => h('button', { type: 'button', 'data-k': o.id, class: `dijo-opcion ${y.voto === o.id ? 'elegida' : ''}`, 'aria-pressed': String(y.voto === o.id), disabled: o.id === yo, onclick: () => enviar('votar', { n: p.nFase, valor: o.id }) }, o.nombre, o.id === yo && ' (tú)'))),
      h('p', { class: 'nota', role: 'status' }, `Han votado ${p.progreso.hechos} de ${p.progreso.total}.${y.voto ? ' Aún puedes cambiar.' : ''}`));
  }
  function cuerpo(p, y, yo) {
    switch (p.fase) {
      case 'secretos': return secretos(p, y);
      case 'votar': return votar(p, y, yo);
      case 'revelar': return h('section', { class: 'dijo-caja', 'data-k': 'rev' }, cita(p), y.papel !== 'autor' && h('p', { class: `dijo-veredicto ${y.voto === p.resultado.autor.id ? 'bien' : ''}` }, y.voto === p.resultado.autor.id ? '¡Has acertado!' : y.voto ? 'Has fallado.' : 'No has votado.'), aciertan(p), reparto(p));
      case 'podio': { const g = p.podio.gente.find((x) => x.id === yo); return h('section', { class: 'dijo-caja', 'data-k': 'podio' }, g && h('p', { class: `dijo-tuya eq-${g.equipo}` }, `${g.nombre}, has descubierto ${plural(g.aciertos, 'respuesta', 'respuestas')}.`), premios(p)); }
      default: return null;
    }
  }
  return {
    pintar(estado) {
      const p = estado.juego, y = estado.yo.juego; if (fase !== p.nFase) { fase = p.nFase; window.scrollTo(0, 0); }
      if (!y || !y.equipo) return h('section', { class: 'dijo-caja', 'data-k': 'sin' }, h('h1', null, 'La partida ya ha empezado'), h('p', null, 'Elige equipo para entrar.'), h('div', { class: 'equipos' }, LISTA.map((e) => h('button', { type: 'button', 'data-k': e, class: `equipo eq-${e}`, onclick: () => api.elegirEquipo(e) }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre)))));
      return [marcador(p), h('div', { class: `dijo-consigna eq-${y.equipo}`, 'data-k': 'consigna' }, h('p', null, icono(EQ[y.equipo].icono), `Vas con ${EQ[y.equipo].nombre}${p.n && p.fase !== 'podio' ? `. Respuesta ${p.n} de ${p.total}` : ''}`), h('h1', { 'aria-live': 'polite' }, y.instruccion)), h('div', { 'data-k': `f${p.nFase}` }, cuerpo(p, y, estado.yo.id))];
    },
    efecto(e) { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); },
  };
}
