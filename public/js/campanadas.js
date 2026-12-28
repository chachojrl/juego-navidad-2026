import { h, s, pintar } from './dom.js';
import { icono } from './iconos.js';
import { sonidos } from './sonidos.js';
import { confeti } from './confeti.js';
import { fuegos } from './fuegos.js';
import { momento, cuenta, CUARTOS } from './uvas.js';

const ENSAYO = 21000; // el ensayo empieza justo antes de los cuartos
/** Un reloj cuyas horas son las doce uvas: cada campanada se come una. */
function esfera(hora, uvas) {
  const seg = hora.getSeconds(), min = hora.getMinutes() + seg / 60, hs = (hora.getHours() % 12) + min / 60; const aguja = (grados, largo, ancho, color) => s('path', { d: `M0 ${largo * 0.16}V${-largo}`, transform: `rotate(${grados.toFixed(2)})`, stroke: color, 'stroke-width': ancho, 'stroke-linecap': 'round' });
  return s('svg', { viewBox: '-210 -210 420 420', class: 'esfera', 'aria-hidden': 'true', focusable: 'false' },
    s('circle', { r: 206, fill: '#c9912b' }), s('circle', { r: 196, fill: '#ffd866' }), s('circle', { r: 187, fill: '#0b1433' }), s('circle', { r: 106, fill: '#fffaf0' }), Array.from({ length: 60 }, (_, i) => s('path', { d: i % 5 ? 'M0-100V-95' : 'M0-100V-88', transform: `rotate(${i * 6})`, stroke: '#0b1433', 'stroke-width': i % 5 ? 1.5 : 4 })),
    Array.from({ length: 12 }, (_, i) => { const a = ((i + 1) * Math.PI) / 6, x = (Math.sin(a) * 146).toFixed(1), y = (-Math.cos(a) * 146).toFixed(1); const comida = i < uvas;
      return s('g', { 'data-k': `u${i}`, class: `uva ${comida ? 'comida' : ''} ${i === uvas - 1 ? 'ahora' : ''}`, transform: `translate(${x} ${y})` }, s('circle', { class: 'uva-hueco', r: 29 }), s('g', { class: 'uva-fruta' }, s('path', { d: 'M0-28q3-11 12-12', stroke: '#7a5a2a', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }), s('ellipse', { cy: 2, rx: 27, ry: 30, fill: '#9ccc3c' }), s('path', { d: 'M-15-6q3-13 13-16', stroke: '#e6f7b8', 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round' })), s('text', { y: 3, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, String(i + 1))); }),
    s('g', { fill: 'none' }, aguja(hs * 30, 52, 11, '#0b1433'), aguja(min * 6, 80, 7, '#0b1433'), aguja(seg * 6, 88, 3, '#d02c3c')), s('circle', { r: 8, fill: '#d02c3c' }));
}

/** Monta la pantalla de campanadas en `raiz`. Con `alSalir`, el botón de salida la cierra en vez de ir a la portada. Devuelve cómo desmontarla. */
export function campanadas(raiz, { alSalir = null } = {}) {
  let ajuste = 0, ensayo = null, ultimo = null, parar = null, dibujado = ''; const caja = h('div', { class: 'campanadas' }); raiz.appendChild(caja); const vista = h('div', { class: 'campanadas-vista' }); caja.appendChild(vista);
  const objetivo = () => ensayo ?? globalThis.fiesta(new Date(Date.now() + ajuste)).medianoche;
  const cielo = (loco) => { if (parar) parar(); parar = fuegos(caja, loco ? { ritmo: 260, fuerza: 1 } : { ritmo: 2600, fuerza: 0.55 }); };
  const cambiar = (f) => () => { f(); ultimo = null; dibujado = ''; tic(); };
  function texto(m, dif, ano) {
    if (m.fase === 'espera') { const c = cuenta(-dif); return [h('p', { class: 'camp-cuenta', role: 'timer' }, c.dias && h('span', null, c.dias), c.reloj), h('p', { class: 'camp-frase' }, `para ${ano}`), h('p', { class: 'nota' }, 'Doce uvas por persona. Para los peques, peladas, sin pepitas y partidas en cuatro.')]; }
    if (m.fase === 'cuartos') return [h('p', { class: 'camp-grande' }, m.cuartos ? '¡Aún no!' : 'Preparados…'), h('p', { class: 'camp-frase', role: 'status' }, m.cuartos ? 'Son los cuartos. La primera uva, en la mano.' : 'Primero suenan los cuartos.'), h('p', { class: 'camp-cuartos', 'aria-hidden': 'true' }, CUARTOS.map((_, i) => h('span', { class: i < m.cuartos ? 'ya' : '' })))];
    if (m.fase === 'uvas') return [h('p', { class: 'camp-numero', 'data-k': `n${m.uvas}` }, String(m.uvas)), h('p', { class: 'camp-frase', role: 'status' }, m.uvas === 12 ? '¡La última!' : `Uva ${m.uvas} de 12`)];
    return [h('p', { class: 'camp-grande' }, `¡Feliz ${ano}!`), h('p', { class: 'camp-frase', role: 'status' }, ensayo !== null ? 'Ensayo superado. Ya sabéis cómo va.' : '¡Abrazos para todos!')];
  }
  function tic() {
    const ahora = Date.now() + ajuste, fin = objetivo(), dif = ahora - fin, m = momento(dif), f = globalThis.fiesta(new Date(ahora)), ano = f.ano;
    if (!ultimo || m.fase !== ultimo.fase) { const celebra = m.fase === 'feliz'; if (!ultimo || celebra || ultimo.fase === 'feliz') cielo(celebra); if (ultimo && celebra) { sonidos.tocar('final'); confeti({ ms: 9000, cantidad: 260 }); } }
    if (ultimo && m.cuartos > ultimo.cuartos && m.fase === 'cuartos') sonidos.tocar('cuarto'); if (ultimo && m.uvas > ultimo.uvas && m.fase === 'uvas') sonidos.tocar('campanada'); ultimo = m;
    const clave = `${m.fase}${m.cuartos}${m.uvas}${Math.ceil(-dif / 1000)}${sonidos.activo}${ajuste}${ensayo}${document.fullscreenElement ? 1 : 0}`; if (m.fase !== 'feliz' && clave === dibujado) return; if (m.fase === 'feliz' && dibujado === `f${sonidos.activo}${ensayo}${document.fullscreenElement ? 1 : 0}`) return; dibujado = m.fase === 'feliz' ? `f${sonidos.activo}${ensayo}${document.fullscreenElement ? 1 : 0}` : clave;
    // En el ensayo, las agujas marcan la hora que sería.
    const hora = m.fase === 'feliz' ? new Date(2000, 0, 1) : ensayo !== null ? new Date(new Date(2000, 0, 1).getTime() + dif) : new Date(ahora);
    pintar(vista, h('h1', { class: m.fase === 'espera' ? '' : 'solo-lector' }, 'Las campanadas'), esfera(hora, m.uvas), h('div', { class: 'camp-texto', 'data-k': m.fase }, ensayo !== null && h('p', { class: 'camp-ensayo', 'data-k': 'en' }, 'Ensayo'), texto(m, dif, ano)),
      h('div', { class: 'camp-botones', 'data-k': 'bs' },
        ensayo !== null ? h('button', { type: 'button', class: 'mini', 'data-k': 'fin', onclick: cambiar(() => { ensayo = null; }) }, 'Terminar el ensayo') : m.fase === 'espera' && h('button', { type: 'button', class: 'mini', 'data-k': 'en', onclick: cambiar(() => { ensayo = Date.now() + ajuste + ENSAYO; }) }, 'Ensayar'),
        h('button', { type: 'button', class: 'mini', 'data-k': 'son', 'aria-pressed': String(sonidos.activo), onclick: () => { sonidos.alternar(); tic(); } }, icono(sonidos.activo ? 'sonido' : 'silencio'), sonidos.activo ? 'Con sonido' : 'Sin sonido'),
        ensayo === null && m.fase === 'espera' && [h('button', { type: 'button', class: 'mini', 'data-k': 'menos', 'aria-label': '−1 s, atrasar el reloj', onclick: cambiar(() => { ajuste -= 1000; }) }, '−1 s'), h('button', { type: 'button', class: 'mini', 'data-k': 'mas', 'aria-label': '+1 s, adelantar el reloj', onclick: cambiar(() => { ajuste += 1000; }) }, '+1 s'), ajuste !== 0 && h('span', { class: 'nota', role: 'status', 'data-k': 'aj' }, `${Math.abs(ajuste / 1000)} s ${ajuste > 0 ? 'adelantado' : 'atrasado'}`)],
        document.fullscreenEnabled && !document.fullscreenElement && h('button', { type: 'button', class: 'mini', 'data-k': 'pc', onclick: () => document.documentElement.requestFullscreen().catch(() => {}) }, 'Pantalla completa'),
        alSalir ? h('button', { type: 'button', class: 'mini', 'data-k': 'sal', onclick: alSalir }, 'Volver al tablero') : h('a', { class: 'mini', 'data-k': 'sal', href: '/' }, 'Ir a los juegos')));
  }
  const marca = setInterval(tic, 100); document.addEventListener('fullscreenchange', tic); tic();
  return () => { clearInterval(marca); document.removeEventListener('fullscreenchange', tic); if (parar) parar(); caja.remove(); };
}
const pagina = document.getElementById('campanadas'); if (pagina) campanadas(pagina);
