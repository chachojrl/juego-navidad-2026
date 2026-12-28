import { h, s, pintar, almacen, menosMovimiento } from './dom.js';
import { icono } from './iconos.js';
import { sonidos } from './sonidos.js';
import { confeti } from './confeti.js';
import { nieve } from './nieve.js';
import { fuegos } from './fuegos.js';
import { sanear, anadir, quitar, sacar, devolver, quedan, azar, destino, senalado, MAX_LETRAS } from './bombo.js';

const CLAVE = 'nochebuena:ruleta'; const raiz = document.getElementById('ruleta');
let bombo = sanear(almacen(CLAVE)), giro = 0, girando = false, aviso = '', confirmar = false;
let sale = null; // quien acaba de salir: sigue pintado en la rueda hasta la tirada siguiente
const guardar = () => almacen(CLAVE, bombo);
const enRueda = () => bombo.nombres.filter((n) => n === sale || !bombo.salidos.includes(n));

const COLORES = [['#d02c3c', '#fff'], ['#ffc247', '#0a2424'], ['#1f7350', '#fff'], ['#9fd4ee', '#0a2424']], EXTRA = ['#fffaf0', '#0a2424'];
const punto = (r, a) => `${(r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
function rueda(l) {
  const n = l.length, seg = 360 / n, R = 188;
  return s('svg', { class: `rueda ${sale && !girando ? 'parada' : ''}`, viewBox: '-200 -200 400 400', 'aria-hidden': 'true', focusable: 'false' },
    s('circle', { r: 197, fill: '#8a5236' }), s('circle', { r: 191, fill: '#fffaf0' }),
    s('g', { id: 'gira', transform: `rotate(${giro})` }, n === 0 && s('circle', { r: R, class: 'rueda-vacia' }), l.map((nombre, i) => {
      const [fondo, tinta] = n % 4 === 1 && i === n - 1 && n > 1 ? EXTRA : COLORES[i % 4]; const letra = Math.max(8.5, Math.min(30, 2.4 * R * Math.sin(Math.PI / Math.max(3, n)) * 0.42, 215 / Math.max(4, nombre.length)));
      return s('g', { 'data-k': nombre, class: `sector ${nombre === sale ? 'sale' : ''}` }, n === 1 ? s('circle', { r: R, fill: fondo }) : s('path', { d: `M0 0L${punto(R, i * seg)}A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${punto(R, (i + 1) * seg)}Z`, fill: fondo, stroke: '#fffaf0', 'stroke-width': 1.5 }),
        s('text', { transform: `rotate(${(i + 0.5) * seg})`, x: R - 30, y: 0, 'dominant-baseline': 'central', 'text-anchor': 'end', fill: tinta, 'font-size': letra.toFixed(1) }, nombre));
    })),
    s('circle', { r: 34, fill: '#0a2b2b', stroke: '#fffaf0', 'stroke-width': 4 }), s('path', { d: 'M-15-2h30v17h-30z', fill: '#d02c3c' }), s('path', { d: 'M-18-9h36v8h-36zM-3-9h6v24h-6z', fill: '#fffaf0' }), s('path', { d: 'M0-9c-5-10-14-9-12-4 1 3 8 4 12 4zM0-9c5-10 14-9 12-4-1 3-8 4-12 4z', fill: '#ffc247' }),
    s('path', { d: 'M168 0l30-15v30z', fill: '#fffaf0', stroke: '#0a2b2b', 'stroke-width': 4, 'stroke-linejoin': 'round' }));
}

function girar() {
  if (girando) return; sale = null; const l = quedan(bombo); if (!l.length) return;
  const i = azar(l.length), n = l.length, de = giro % 360, a = destino(de, i, n, azar(1001) / 1000); girando = true; aviso = ''; confirmar = false; ver();
  const quieta = menosMovimiento(), dura = quieta ? 700 : 5500; let ultimo = senalado(de, n), hecho = false;
  const fin = () => {
    if (hecho) return; hecho = true; giro = a; girando = false; sale = l[i]; bombo = sacar(bombo, sale); guardar(); ver();
    const queda = quedan(bombo).length; sonidos.tocar(queda ? 'conquista' : 'final'); confeti({ ms: queda ? 2500 : 5000 });
  };
  setTimeout(fin, dura + 150); // aunque el navegador deje de animar, siempre sale alguien
  if (quieta) return;
  const t0 = performance.now(), g = document.getElementById('gira');
  const paso = (t) => {
    if (hecho) return; const x = Math.max(0, Math.min(1, (t - t0) / dura)); giro = de + (a - de) * (1 - (1 - x) ** 4); g.setAttribute('transform', `rotate(${giro})`);
    const ahora = senalado(giro, n); if (ahora !== ultimo) { ultimo = ahora; sonidos.tocar('tic'); } if (x < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
function alAnadir(e) {
  e.preventDefault(); if (girando) return; const c = e.currentTarget.elements.nombres; const r = anadir(bombo, c.value);
  aviso = !r.nuevos && !r.repetidos.length && !r.sobran ? 'Escribe al menos un nombre.' : [r.repetidos.length && `Ya estaba en la lista: ${r.repetidos.join(', ')}.`, r.sobran && `No caben ${r.sobran} nombres más.`].filter(Boolean).join(' ');
  if (r.nuevos) { bombo = r.bombo; sale = null; guardar(); } c.value = ''; ver(); c.focus();
}
const cambiar = (f) => () => { if (girando) return; bombo = f(bombo); sale = null; aviso = ''; confirmar = false; guardar(); ver(); };

function ver() {
  const l = quedan(bombo), total = bombo.nombres.length;
  const texto = girando ? 'Girando…' : sale ? sale : !total ? 'Escribe los nombres para empezar' : !l.length ? '¡Ya han abierto todos!' : '¿A quién le toca?';
  pintar(raiz, h('main', { class: 'ruleta' },
    h('h1', null, 'La ruleta de los regalos'),
    h('div', { class: 'ruleta-rueda', 'data-k': 'rueda' }, rueda(enRueda())),
    h('div', { class: 'ruleta-lado', 'data-k': 'lado' },
      h('div', { class: `ruleta-sale ${sale ? 'hay' : ''}`, role: 'status', 'data-k': 'sale' }, sale && h('span', null, 'Abre su regalo'), h('strong', null, texto), total > 0 && !girando && h('span', null, l.length ? `Quedan ${l.length} de ${total}` : sale ? `Era la última persona. ${globalThis.fiesta().saludo}` : globalThis.fiesta().saludo)),
      h('button', { type: 'button', class: 'boton grande', 'data-k': 'girar', disabled: girando || !l.length, onclick: girar }, sale && l.length ? 'Girar otra vez' : 'Girar la ruleta'),
      bombo.salidos.length > 0 && h('section', { class: 'ruleta-orden', 'data-k': 'orden' }, h('h2', null, 'Ya han abierto'), h('ol', null, bombo.salidos.map((n, i) => h('li', { 'data-k': n }, `${i + 1}. ${n}`))),
        h('div', { class: 'ruleta-botones' }, h('button', { type: 'button', class: 'mini', disabled: girando, onclick: cambiar((b) => devolver(b, b.salidos.at(-1))) }, `Devolver a ${bombo.salidos.at(-1)}`),
          confirmar ? [h('button', { type: 'button', class: 'mini peligro', 'data-k': 'si', disabled: girando, onclick: cambiar((b) => ({ nombres: b.nombres, salidos: [] })) }, 'Sí, meter a todos otra vez'), h('button', { type: 'button', class: 'mini', 'data-k': 'no', onclick: () => { confirmar = false; ver(); } }, 'No')]
            : h('button', { type: 'button', class: 'mini', 'data-k': 'cero', disabled: girando, onclick: () => { confirmar = true; ver(); } }, 'Empezar de cero')))),
    h('section', { class: 'ruleta-nombres', 'data-k': 'nombres' }, h('h2', null, total ? `Faltan por abrir: ${l.length}` : 'Nombres'),
      l.length > 0 && h('ul', null, l.map((n) => h('li', { 'data-k': n }, h('span', null, n), h('button', { type: 'button', disabled: girando, 'aria-label': `Quitar a ${n} de la lista`, title: 'Quitar de la lista', onclick: cambiar((b) => quitar(b, n)) }, icono('cerrar'))))),
      h('form', { onsubmit: alAnadir }, h('label', null, 'Añadir nombres', h('textarea', { name: 'nombres', rows: 3, maxlength: 1200, 'aria-describedby': 'ayuda-nombres' })), h('p', { id: 'ayuda-nombres', class: 'nota' }, `Uno por línea o separados por comas. Hasta ${MAX_LETRAS} letras cada uno.`),
        h('p', { class: 'error', role: 'alert' }, aviso), h('button', { type: 'submit', class: 'boton claro', disabled: girando }, 'Añadir a la ruleta'))),
    h('nav', { class: 'ruleta-pie', 'data-k': 'pie', 'aria-label': 'Opciones' }, h('a', { class: 'mini', href: '/' }, 'Ir a los juegos'),
      h('button', { type: 'button', class: 'mini', 'aria-pressed': String(sonidos.activo), onclick: () => { sonidos.alternar(); ver(); } }, icono(sonidos.activo ? 'sonido' : 'silencio'), sonidos.activo ? 'Con sonido' : 'Sin sonido'),
      document.fullscreenEnabled && h('button', { type: 'button', class: 'mini', onclick: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); } }, document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'))));
}
document.addEventListener('fullscreenchange', ver);
if (window.matchMedia('(min-width: 900px)').matches) { if (globalThis.fiesta().nochevieja) fuegos(); else nieve(true); } // en el móvil no, por la batería
ver();
