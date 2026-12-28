import { h } from '/js/dom.js';
import { avatar } from '/js/avatares.js';
import { signo, cronica, finManga, sonido, plural } from './comun.js';

export function crearVista(api) {
  let ocupado = false, fase = null, yo = null, activa = false;
  const enviar = async (t, d) => { if (ocupado) return; ocupado = true; api.sonidos.tocar('toque'); try { await api.enviar(t, d); } finally { ocupado = false; } };
  const boton = (p, y, v) => h('button', { type: 'button', 'data-k': String(v), class: `pie-boton ${v ? 'si' : 'no'} ${y.respuesta === v ? 'elegido' : y.hecho ? 'otro' : ''}`, 'aria-pressed': String(y.respuesta === v), disabled: y.hecho, onclick: () => enviar('responder', { n: p.nFase, valor: v }) }, signo(v), v ? 'Verdadero' : 'Falso');
  const frase = (p) => h('p', { class: 'pie-frase', 'data-k': `fr${p.manga}-${p.n}` }, p.frase);
  function grada(p, y, gente) {
    const vivos = gente.filter((j) => p.vidas[j.id]); const apostar = !y.apuesta && !p.fin && vivos.length > 1; const tirar = p.fase === 'frase';
    return h('section', { class: 'pie-grada', 'data-k': 'grada' },
      h('p', { class: 'pie-apuesta', 'data-k': 'ap' }, y.apuesta ? `Has apostado por ${y.apuesta.nombre}: ${y.apuesta.vale} puntos si gana la manga.` : apostar ? `¿Quién ganará la manga? Ahora vale ${Math.min(100, vivos.length * 10)} puntos.` : 'Esta manga ya no admite apuestas.'),
      tirar && h('p', { class: 'nota', 'data-k': 'bola' }, y.bola ? 'Tienes una bola de nieve: tápale la pantalla a alguien.' : 'Bola lanzada. Tendrás otra en la frase siguiente.'),
      h('ul', { 'data-k': 'l' }, vivos.map((j) => { const listo = p.contestado.includes(j.id); return h('li', { 'data-k': j.id }, h('span', null, avatar(j.avatar), j.nombre, y.apuesta?.a === j.id && h('em', null, ' (tu apuesta)')),
        apostar && h('button', { type: 'button', class: 'mini', 'data-k': 'a', 'aria-label': `Apostar por ${j.nombre}`, onclick: () => enviar('apostar', { valor: j.id }) }, 'Apostar'),
        tirar && h('button', { type: 'button', class: 'mini', 'data-k': 'b', disabled: !y.bola || listo, 'aria-label': `Tirar nieve a ${j.nombre}`, onclick: () => enviar('bola', { valor: j.id }) }, listo ? 'Ya contestó' : 'Nieve')); })));
  }
  function cuerpo(p, y, e) {
    const gente = e.sala.jugadores;
    if (p.fase === 'frase' && y.vive) return [frase(p), h('div', { class: 'pie-botones', 'data-k': 'bs', role: 'group', 'aria-label': '¿Verdadero o falso?' }, boton(p, y, true), boton(p, y, false)), h('p', { class: 'nota', 'data-k': 'n', role: 'status' }, y.hecho ? `Guardado. Han contestado ${p.progreso.hechos} de ${p.progreso.total}.` : 'La primera respuesta es la que vale.')];
    if (p.fase === 'frase') return [frase(p), y.espera && h('p', { 'data-k': 'e' }, 'Entras a jugar en la manga siguiente. Mientras, puedes apostar.'), grada(p, y, gente)];
    if (p.fase === 'veredicto') {
      const jugaba = y.acierta || y.cae || y.vive;
      return [frase(p), h('p', { class: `pie-veredicto ${p.resultado.verdad ? 'si' : 'no'}`, 'data-k': 'v' }, signo(p.resultado.verdad), h('strong', null, p.titulo)), h('p', { 'data-k': 'x' }, p.resultado.explica),
        jugaba && h('p', { class: `pie-mio ${y.acierta ? 'bien' : 'mal'}`, 'data-k': 'm' }, y.acierta ? '¡Bien! Sigues en pie.' : y.cae ? 'Has caído. Ahora, a apostar y a tirar nieve.' : p.resultado.salvados ? 'Has fallado, pero os salváis todos.' : 'Has fallado: te queda una vida.'),
        h('p', { 'data-k': 'c' }, cronica(p)), finManga(p), y.vidente && h('p', { class: 'pie-mio bien', 'data-k': 'vi' }, `¡Has acertado tu apuesta! ${y.apuesta.vale} puntos.`), !p.fin && !y.vive && grada(p, y, gente)];
    }
    if (p.fase === 'podio') return h('ol', { class: 'pie-tabla', 'data-k': 'tabla' }, p.podio.gente.map((g, i) => h('li', { 'data-k': g.id, class: g.id === e.yo.id ? 'yo' : '' }, h('span', null, `${i + 1}. ${g.nombre}`), h('span', null, plural(g.aciertos, 'acierto', 'aciertos')), h('strong', null, String(g.puntos)))));
    return null;
  }
  return {
    pintar(e) {
      const p = e.juego, y = e.yo.juego; yo = e.yo.id; activa = p.fase === 'frase' && y.vive && !y.hecho; if (fase !== p.nFase) { fase = p.nFase; window.scrollTo(0, 0); }
      return h('div', { class: 'pie-movil', 'data-k': 'pie' }, h('p', { class: 'pie-datos', 'data-k': 'd' }, h('span', null, `Manga ${p.manga} de ${p.mangas}`), h('span', null, `${p.quedan === 1 ? 'Queda' : 'Quedan'} ${p.quedan}`), p.conVidas && y.vive && h('span', null, plural(y.vidas, 'vida', 'vidas')), h('strong', null, plural(y.puntos, 'punto', 'puntos'))),
        h('h1', { 'data-k': 't', class: p.fase === 'veredicto' ? 'solo-lector' : '', 'aria-live': 'polite' }, p.titulo), h('div', { class: 'pie-cuerpo', 'data-k': `f${p.nFase}` }, cuerpo(p, y, e)));
    },
    efecto(e) {
      if (e.tipo !== 'bola') { sonido(api, e); if (e.tipo === 'final') api.confeti({ cantidad: 80 }); return; }
      if (e.a !== yo || !activa) return; sonido(api, e); if (navigator.vibrate) navigator.vibrate(120);
      const n = h('div', { class: 'pie-nevada', role: 'status' }, h('p', null, `¡Bola de nieve de ${e.de}!`)); document.body.appendChild(n); setTimeout(() => n.remove(), 1700);
    },
    desmontar() { document.querySelectorAll('.pie-nevada').forEach((n) => n.remove()); },
  };
}
