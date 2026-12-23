// Piezas que comparten el móvil y la tele.
import { h, s, cifra } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { dibujo, glifo, trazoGlifo } from './dibujos.js';

export const EQ = { jovenes: { nombre: 'Jóvenes', icono: 'cometa' }, mayores: { nombre: 'Mayores', icono: 'campana' } };
export const LISTA = ['jovenes', 'mayores'];
export const COMODIN = { cincuenta: { nombre: '50/50', que: 'Quita la mitad de las opciones falsas' }, tiempo: { nombre: 'Tiempo extra', que: 'Suma 15 segundos' }, escudo: { nombre: 'Escudo', que: 'Protege una casilla durante 2 turnos rivales' } };
export const SORPRESA = { comodin: 'Regala un comodín', dobles: 'Puntos dobles', relampago: 'Reto relámpago' };
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const pct = (x) => `${Math.round(x * 100)} %`;

export const marcador = (p, sala) => h('div', { class: 'marcador', 'data-k': 'marcador' }, LISTA.map((e) => h('div', { 'data-k': e, class: `marca-eq eq-${e} ${p.atacante === e && !p.final && !p.podio ? 'turno' : ''}` },
  icono(EQ[e].icono), h('span', { class: 'marca-nombre' }, EQ[e].nombre), h('strong', null, cifra(p.puntos[e])),
  sala && h('span', { class: 'marca-comodines' }, Object.keys(COMODIN).map((c) => h('span', { 'data-k': c, class: p.comodines[e][c] ? '' : 'gastado', title: COMODIN[c].nombre }, glifo(c), h('span', { class: 'solo-lector' }, `${COMODIN[c].nombre}: ${p.comodines[e][c]}`), p.comodines[e][c] > 1 && String(p.comodines[e][c])))))));

const quien = (c) => (c.dueno ? EQ[c.dueno].nombre : 'libre');
export const describir = (p, c) => `${c.lugar}. ${c.base ? `Base de ${EQ[c.dueno].nombre}` : `${p.categorias[c.categoria]}, ${c.nivel * 100} puntos, ${quien(c)}`}${c.escudo ? ', con escudo' : ''}${c.sorpresa ? `. ${SORPRESA[c.sorpresa]}` : ''}`;
export const valorPara = (c, atacante) => (c.dueno && c.dueno !== atacante ? Math.min(3, c.nivel + 1) : c.nivel) * 100;

/** Tablero plano para el móvil. `elegir(i)` solo se ofrece en las casillas de `activas`. */
export function cuadricula(p, { activas = [], elegida = null, elegir = null, atacante = null } = {}) {
  return h('div', { class: `cuadricula ${elegir ? 'eligiendo' : ''}`, 'data-k': 'cuadricula', role: 'group', 'aria-label': 'El pueblo' }, p.tablero.map((c) => {
    const puede = !!elegir && activas.includes(c.i); const v = p.votos && p.votos[c.i];
    return h(puede ? 'button' : 'div', { 'data-k': `${puede ? 'b' : 'd'}${c.i}`, type: puede ? 'button' : null, role: puede ? null : 'img', class: `parcela ${c.dueno ? `eq-${c.dueno} encendida` : ''} ${puede ? 'puede' : ''} ${elegida === c.i ? 'elegida' : ''} ${p.ataque && p.ataque.casilla === c.i ? 'objetivo' : ''}`,
      'aria-pressed': puede ? String(elegida === c.i) : null, 'aria-label': describir(p, c) + (v ? `, ${plural(v, 'voto', 'votos')}` : ''), onclick: puede ? () => elegir(c.i) : null },
    s('svg', { viewBox: '0 0 100 100', class: 'edificio', 'aria-hidden': 'true' }, dibujo(c.dibujo)),
    h('span', { class: 'parcela-pie' }, c.base ? 'Base' : [glifo(c.categoria), String(atacante ? valorPara(c, atacante) : c.nivel * 100)]),
    c.dueno && h('span', { class: 'parcela-dueno' }, icono(EQ[c.dueno].icono)), c.escudo > 0 && h('span', { class: 'parcela-escudo' }, glifo('escudo')), c.sorpresa && h('span', { class: 'parcela-sorpresa' }, glifo(c.sorpresa)), !!v && h('span', { class: 'parcela-votos' }, String(v)));
  }));
}

/** Pueblo en perspectiva para la tele. */
export function pueblo(p, anima) {
  const A = 94, B = 62, G = 16; const orden = [...p.tablero].sort((a, b) => Math.floor(a.i / 5) + (a.i % 5) - (Math.floor(b.i / 5) + (b.i % 5)));
  return s('svg', { class: 'pueblo', viewBox: '-480 -112 960 762', role: 'img', 'aria-label': `El pueblo: Jóvenes ${p.tablero.filter((c) => c.dueno === 'jovenes').length} casillas, Mayores ${p.tablero.filter((c) => c.dueno === 'mayores').length}`, 'data-k': 'pueblo' },
    orden.map((c) => {
      const f = Math.floor(c.i / 5), k = c.i % 5; const x = (k - f) * A, y = (k + f) * B; const v = p.votos && p.fase === 'elegir' && p.votos[c.i]; const a = anima && anima.casilla === c.i ? anima.tipo : '';
      return s('g', { 'data-k': `c${c.i}`, transform: `translate(${x} ${y})`, class: `solar ${c.dueno ? `eq-${c.dueno} encendida` : ''} ${p.atacables.includes(c.i) ? 'puede' : ''} ${p.ataque && p.ataque.casilla === c.i ? 'objetivo' : ''} ${a ? `anima-${a}` : ''}` },
        s('path', { class: 'solar-lado', d: `M${-A} 0L0 ${B}V${B + G}L${-A} ${G}zM${A} 0L0 ${B}V${B + G}L${A} ${G}z` }), s('path', { class: 'solar-suelo', d: `M0 ${-B + 2}L${A - 3} 0L0 ${B - 2}L${-A + 3} 0z` }), s('path', { class: 'solar-borde', d: `M0 ${-B + 5}L${A - 8} 0L0 ${B - 5}L${-A + 8} 0z` }),
        s('g', { class: 'edificio', transform: 'translate(-53 -88) scale(1.06)' }, dibujo(c.dibujo)),
        !c.base && s('g', { transform: 'translate(0 36)' }, s('rect', { x: -33, y: -13, width: 66, height: 25, rx: 4, class: 'placa' }), s('path', { d: trazoGlifo(c.categoria), transform: 'translate(-29 -9) scale(.72)', class: 'placa-glifo', 'fill-rule': 'evenodd' }), s('text', { x: 11, y: 7, class: 'placa-texto' }, String(c.nivel * 100))),
        c.dueno && s('g', { class: 'bandera', transform: 'translate(-66 -36)' }, s('path', { d: 'M0 34V0h30l-6 9 6 9H3v16z', class: 'bandera-tela' }), s('g', { transform: 'translate(3 0) scale(.75)' }, Array.from(icono(EQ[c.dueno].icono).childNodes))),
        c.escudo > 0 && s('g', { class: 'solar-escudo', transform: 'translate(28 -40) scale(1.5)' }, s('path', { d: trazoGlifo('escudo') }), s('text', { x: 12, y: 15 }, String(c.escudo))),
        c.sorpresa && s('g', { class: 'solar-sorpresa', transform: 'translate(34 -74) scale(1.3)' }, s('circle', { cx: 12, cy: 12, r: 15 }), s('path', { d: trazoGlifo(c.sorpresa) })),
        !!v && s('g', { class: 'solar-votos', transform: 'translate(0 -92)' }, s('circle', { r: 19 }), s('text', { y: 8 }, String(v))));
    }));
}

const clase = (q, i) => (q.ocultas && q.ocultas.includes(i) ? 'fuera' : q.revelada || q.correctaFinal ? (i === q.correcta ? 'buena' : 'mala') : '');
export const LETRAS = ['A', 'B', 'C', 'D', 'E'];
export const opcionesFijas = (q, extra) => h('ul', { class: `opciones ${q.opciones.some((o) => o.length > 34) ? 'largas' : ''}`, 'data-k': 'ops' }, q.opciones.map((o, i) => h('li', { 'data-k': String(i), class: `opcion-fija ${clase(q, i)}` }, h('span', { class: 'letra' }, LETRAS[i]), h('span', null, o, q.revelada && i === q.correcta && h('span', { class: 'solo-lector' }, ' (correcta)')), extra && extra(i))));

export function revelacion(r, i) {
  const k = `r${i}`;
  if (r.tipo === 'pregunta') return h('div', { class: 'revela', 'data-k': k }, h('p', null, r.texto), h('p', { class: 'solucion' }, r.opciones[r.correcta]), h('p', { class: 'nota' }, r.explicacion));
  if (r.tipo === 'diccionario') return h('div', { class: 'revela', 'data-k': k }, h('p', { class: 'solucion' }, r.palabra, ': '), h('p', null, r.opciones[r.correcta]), h('p', { class: 'nota' }, r.explicacion),
    r.autores.some((a) => a.length) && h('ul', { class: 'trolas' }, r.opciones.map((o, n) => r.autores[n].length > 0 && h('li', null, h('strong', null, r.autores[n].join(' y ')), ` escribió: «${o}»`))));
  if (r.tipo === 'linea') return h('div', { class: 'revela', 'data-k': k }, h('p', { class: 'solucion' }, r.titulo), h('ol', { class: 'cronologia' }, r.solucion.map((x) => h('li', null, h('strong', null, String(x.anio)), x.texto))),
    r.intentos.map((t) => h('p', { class: 'nota' }, `${EQ[t.equipo].nombre}: ${t.ok} de 5 en su sitio.`)));
  if (r.tipo === 'duelo') return h('div', { class: 'revela', 'data-k': k }, h('p', { class: 'solucion' }, `${r.nombres.jovenes} ${r.aciertos.jovenes}, ${r.nombres.mayores} ${r.aciertos.mayores}`), r.porTiempo && h('p', { class: 'nota' }, 'Empate a aciertos: decide la rapidez.'));
  return h('div', { class: 'revela', 'data-k': k }, h('p', null, 'Era…'), h('p', { class: 'solucion' }, r.respuesta), h('p', { class: 'nota' }, r.explicacion));
}
export function resumen(p) {
  const r = p.resultado, a = p.ataque;
  return h('div', { class: `resumen ${r.ganador ? `eq-${r.ganador}` : ''}`, 'data-k': 'resumen' }, 
    a.apuesta > 0 && h('p', null, a.superada ? `Apuesta ganada: +${a.apuesta} para los ${EQ[a.equipo].nombre}.` : `Apuesta perdida: −${a.apuesta} para los ${EQ[a.equipo].nombre}.`),
    r.extra && h('p', null, `Sorpresa: los ${EQ[r.ganador].nombre} ganan un comodín de ${COMODIN[r.extra].nombre}.`), r.remontada && h('p', { class: 'remontada' }, `Remontada: los ${EQ[r.remontada.equipo].nombre} reciben un comodín de ${COMODIN[r.remontada.comodin].nombre}.`),
    r.revelaciones.map(revelacion));
}
export const recuento = (p) => h('div', { class: 'recuento', 'data-k': 'recuento' }, LISTA.map((e) => { const r = p.recuento[e]; return h('div', { 'data-k': e, class: `recuento-eq eq-${e}` }, h('h3', null, icono(EQ[e].icono), EQ[e].nombre), h('p', null, plural(r.lineas, 'línea completa', 'líneas completas'), h('strong', null, `+${r.lineas * 150}`)), h('p', null, `Zona de ${plural(r.zona, 'casilla', 'casillas')}`, h('strong', null, `+${r.zona * 50}`)), h('p', { class: 'total' }, 'Total', h('strong', null, String(r.antes + r.puntos)))); }));
export const premio = (t, x) => x && h('li', { 'data-k': t, class: `premio eq-${x.equipo}` }, h('span', null, t), h('strong', null, x.nombre), h('span', { class: 'nota' }, x.dato));
export const premiosLista = (p) => h('ul', { class: 'premios', 'data-k': 'premios' }, premio('Mejor jugador', p.podio.premios.jugador), premio('Más rápido', p.podio.premios.rapido), premio('Mejor mentiroso', p.podio.premios.mentiroso));
export const GENERACION = { jovenes: 'De ahora', mayores: 'Años 70, 80 y 90' };
export const etiquetas = (p, q) => h('p', { class: 'etiquetas', 'data-k': 'etq' }, h('span', null, glifo(q.categoria), p.categorias[q.categoria]), h('span', null, GENERACION[q.generacion]));

const otroEquipo = (e) => LISTA.find((x) => x !== e);
/** Qué se juega cada equipo en la prueba que viene. */
export function enJuego(p) {
  const a = p.ataque, r = EQ[otroEquipo(a.equipo)].nombre;
  return h('ul', { class: 'en-juego', 'data-k': 'ej' }, a.conRobo
    ? [h('li', null, `Si los ${EQ[a.equipo].nombre} la superan, ganan la casilla y ${a.valor} puntos.`), h('li', null, `Si fallan, los ${r} pueden robarla por ${Math.floor(a.valor / 2)}.`)]
    : [h('li', null, 'Compiten los dos equipos y no hay robo.'), h('li', null, a.tipo === 'pistas' ? `Quien gane se queda la casilla y hasta ${a.valor} puntos: menos cuantas más pistas salgan.` : `Quien gane se queda la casilla y ${a.valor} puntos.`)]);
}
/** Recuerda el objetivo y cómo va la partida. */
export function meta(p, e) {
  const quedan = p.totalTurnos - p.turno; const resto = quedan ? `Después de este, ${quedan === 1 ? 'queda 1 turno' : `quedan ${quedan} turnos`} y la Última campanada.` : 'Es el último turno antes de la Última campanada.';
  const d = e && p.puntos[e] - p.puntos[otroEquipo(e)];
  return h('p', { class: 'meta', 'data-k': 'meta' }, h('strong', null, 'Objetivo: acabar con más puntos que el rival. '), !e ? '' : d > 0 ? `Vais ganando por ${d}. ` : d < 0 ? `Vais perdiendo por ${-d}. ` : 'Vais empatados. ', resto);
}

/** En el resultado de cada pregunta del duelo, quién eligió cada opción. */
export const eligieron = (p) => (i) => p.duelo && p.q.revelada && h('span', { class: 'eligieron' }, LISTA.filter((e) => p.q.respondieron[p.duelo.reps[e]] === i).map((e) => h('span', { 'data-k': e, class: `eligio eq-${e}` }, icono(EQ[e].icono), h('span', null, p.duelo.nombres[e]))));
