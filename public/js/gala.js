import { h, s } from './dom.js';
import { avatar } from './avatares.js';
import { sonidos } from './sonidos.js';
import { confeti } from './confeti.js';

/** Un regalo que se abre: la tapa salta y sale una estrella. */
const regalo = (g) => s('svg', { viewBox: '0 0 200 200', class: `regalo ${g.abierto ? 'abierto' : ''} ${g.puesto ? `puesto-${g.puesto}` : ''}`, 'aria-hidden': 'true', focusable: 'false', 'data-k': `r${g.n}` },
  s('g', null, s('path', { class: 'regalo-papel', d: 'M34 104h132v84H34z' }), s('path', { class: 'regalo-cinta', d: 'M88 104h24v84H88z' })),
  s('g', { class: 'regalo-tapa' }, s('path', { class: 'regalo-papel', d: 'M24 76h152v30H24z' }), s('path', { class: 'regalo-cinta', d: 'M88 76h24v30H88zM100 76C84 40 48 40 52 60c3 12 30 16 48 16zM100 76c16-36 52-36 48-16-3 12-30 16-48 16z' })),
  g.abierto && g.gente.length === 1 && avatar(g.gente[0].avatar, 'regalo-cara', { x: 54, y: 12, width: 92, height: 92, 'data-k': 'cara' }) || s('path', { 'data-k': 'estrella', class: 'regalo-estrella', d: 'M100 22l14 29 32 4.500-23 22.500 5.500 31.500L100 94.500 71.500 109.500 77 78 54 55.500l32-4.500z' }));
const lista = (l, max = 99) => { const v = l.slice(0, max), mas = l.length - v.length; return v.map((p, i) => `${i === 0 ? '' : i === v.length - 1 && !mas ? ' y ' : ', '}${p.nombre}`).join('') + (mas ? ` y ${mas} más` : ''); };

function podio(g) {
  const de = (n) => g.lista.filter((j) => j.puesto === n);
  return h('ol', { class: 'gala-podio', 'data-k': 'podio' }, [2, 1, 3].filter((n) => de(n).length).map((n) => h('li', { 'data-k': String(n), class: `cajon cajon-${n}` }, h('span', { class: 'cajon-caras' }, de(n).slice(0, 3).map((j) => avatar(j.avatar, '', { 'data-k': j.id }))), h('strong', null, lista(de(n), 3)), h('span', null, `${de(n)[0].puntos} puntos`), h('span', { class: 'cajon-n' }, String(n), h('span', { class: 'solo-lector' }, 'º puesto')))));
}
/** La misma escena para el móvil y la tele; el tamaño lo pone la hoja de estilos. */
export function vistaGala(g, { yo = null, abajo = null } = {}) {
  if (g.tipo === 'final') {
    return h('main', { class: 'gala final', 'data-k': 'gala' }, h('h1', null, g.titulo), podio(g), h('ol', { class: `gala-lista ${g.lista.length > 12 ? 'muchos' : ''}`, 'data-k': 'lista', 'aria-label': 'Ranking completo' }, g.lista.map((j) => h('li', { 'data-k': j.id, class: j.id === yo ? 'soy' : '' }, h('span', null, avatar(j.avatar), `${j.puesto ? `${j.puesto}. ` : ''}${j.nombre}`), h('strong', null, String(j.puntos))))), abajo);
  }
  const soy = g.abierto && g.gente.some((p) => p.id === yo);
  return h('main', { class: `gala ${g.puesto ? 'de-puesto' : ''}`, 'data-k': 'gala' }, h('p', { class: 'gala-cuenta' }, `Gala final, regalo ${g.n} de ${g.total}`),
    h('div', { class: 'gala-titulo' }, h('h1', null, g.titulo), h('p', null, g.juego)), regalo(g),
    h('div', { class: 'gala-nombre', role: 'status', 'data-k': 'nombre' }, g.abierto ? [h('strong', { class: g.gente.length > 3 ? 'varios' : '' }, lista(g.gente)), h('span', null, g.detalle), soy && h('span', { class: 'gala-soy' }, g.gente.length > 1 ? '¡Uno de los premios es tuyo!' : '¡Es tuyo!')] : h('span', null, '¿Para quién será?')), abajo);
}
export function efectoGala(e, tele) {
  if (e.tipo !== 'gala') return false; const grande = e.momento === 'final' || e.momento === 'ganador';
  sonidos.tocar(grande ? 'final' : e.momento === 'abre' ? 'conquista' : 'fase');
  if (e.momento !== 'nuevo') confeti(grande ? { ms: tele ? 8000 : 4500, cantidad: tele ? 280 : 90 } : { ms: 2500, cantidad: tele ? 90 : 30 });
  return true;
}
