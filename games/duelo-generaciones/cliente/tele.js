import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, COMODIN, SORPRESA, plural, pct, marcador, pueblo, opcionesFijas, resumen, recuento, premiosLista, etiquetas, enJuego, meta, eligieron } from './comun.js';
import { glifo } from './dibujos.js';

export function crearVista(api) {
  let anima = null, cartel = null, reloj = null, fase = null;
  const mostrar = (c, ms) => { cartel = c; clearTimeout(reloj); reloj = setTimeout(() => { cartel = null; anima = null; api.repintar(); }, ms); api.repintar(); };
  const progreso = (p) => p.progreso && h('p', { class: 'tele-progreso', 'data-k': 'prog' }, h('span', { class: 'bolitas', 'aria-hidden': 'true' }, p.progreso.total <= 16 && Array.from({ length: p.progreso.total }, (_, i) => h('span', { class: i < p.progreso.hechos ? 'on' : '' }))), `${p.progreso.hechos} de ${p.progreso.total}`);
  const cara = (p, e) => h('div', { 'data-k': e, class: `rival eq-${e}` }, icono(EQ[e].icono), h('strong', null, p.duelo.nombres[e]), h('span', { class: 'rival-n' }, String(p.duelo.aciertos[e])));

  function lado(p) {
    if (p.q) {
      const q = p.q; return [p.duelo && h('div', { class: 'rivales', 'data-k': 'riv' }, LISTA.map((e) => cara(p, e))), etiquetas(p, q), h('h2', { class: 'pregunta', 'data-k': 'pr' }, q.texto),
        opcionesFijas(q, eligieron(p)), q.revelada && h('p', { class: 'explica', 'data-k': 'ex' }, q.explicacion), p.final && p.final.pct && h('div', { class: 'barras', 'data-k': 'ba' }, LISTA.map((e) => h('p', { 'data-k': e, class: `eq-${e}`, vars: { '--p': String(p.final.pct[e]) } }, h('span', null, `${EQ[e].nombre}: ${pct(p.final.pct[e])} de acierto`), h('strong', null, `+${p.final.reparto[e]}`)))), progreso(p)];
    }
    switch (p.fase) {
      case 'tutorial': return [h('p', { class: 'palabra' }, 'Tutorial en el móvil'), h('ol', { class: 'pistas' }, ['El objetivo es acabar con más puntos que el otro equipo.', 'Votad una casilla pegada a vuestro territorio.', 'Superad la prueba para encenderla. Si falláis, el rival puede robarla.', 'Apostad si os veis fuertes y usad bien los comodines.', 'Gana quien tenga más puntos tras la Última campanada.'].map((t) => h('li', null, t))), progreso(p)];
      case 'elegir': return [h('p', { class: 'palabra' }, `Turno de los ${EQ[p.atacante].nombre}`), h('p', null, 'Las casillas con borde brillante se pueden atacar. Las rivales suben un nivel.'), meta(p), h('ul', { class: 'leyenda' }, Object.keys(p.categorias).map((c) => h('li', null, glifo(c), p.categorias[c]))), progreso(p)];
      case 'anuncio': { const a = p.ataque, c = p.tablero[a.casilla]; return [h('p', { class: 'palabra' }, a.nombrePrueba), h('p', null, `${c.lugar}, ${a.valor} puntos.`), enJuego(p), a.sorpresa && h('p', { class: 'sorpresa' }, glifo(a.sorpresa), `¡Sorpresa! ${SORPRESA[a.sorpresa]}`)]; }
      case 'apuesta': return [h('p', { class: 'palabra' }, '¿Cuánto apostáis?'), h('div', { class: 'apuestas' }, [0, 100, 200].map((n) => h('div', { class: 'ficha-apuesta', 'data-k': String(n) }, h('strong', null, n ? String(n) : 'Nada'), h('span', null, plural(p.votos[n] || 0, 'voto', 'votos'))))), progreso(p)];
      case 'diccEscribir': return [h('p', { class: 'palabra' }, p.dicc.palabra), h('p', null, `Una palabra de los ${EQ[p.dicc.escritores].nombre}.`), progreso(p)];
      case 'linea': case 'roboLinea': return [h('p', { class: 'palabra' }, p.linea.titulo), h('ul', { class: 'hechos' }, p.linea.hechos.map((x) => h('li', { class: 'hecho fijo' }, x.texto))), progreso(p)];
      case 'dueloPrediccion': return [h('div', { class: 'rivales grandes', 'data-k': 'riv' }, LISTA.map((e) => cara(p, e))), progreso(p)];
      case 'pista': return [h('p', { class: 'palabra' }, `Es ${/^(serie|canción)$/.test(p.pista.tipo) ? 'una' : 'un'} ${p.pista.tipo}`), h('ol', { class: 'pistas' }, p.pista.pistas.map((t, i) => h('li', { 'data-k': String(i), class: i === p.pista.n - 1 ? 'nueva' : '' }, t))), progreso(p)];
      case 'resultado': return resumen(p); case 'recuento': return recuento(p); default: return null;
    }
  }
  function podio(p) {
    const g = p.ganador, o = LISTA.find((e) => e !== g);
    return h('div', { class: 'tele-podio', 'data-k': 'podio' }, h('section', { class: 'gradas' }, [g, o].map((e, i) => h('div', { 'data-k': e, class: `grada eq-${e} puesto-${i + 1}` }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre), h('span', { class: 'grada-base' }, String(p.puntos[e]))))),
      h('section', { class: 'podio-lado' }, h('h1', null, `¡Ganan los ${EQ[g].nombre}!`), premiosLista(p)), h('ul', { class: `frases ${p.podio.personas.length > 12 ? 'muchas' : ''}` }, p.podio.personas.map((x) => h('li', { 'data-k': x.id, class: `eq-${x.equipo}` }, h('strong', null, x.nombre), ' ', x.frase))));
  }
  return {
    pintar(estado) {
      const p = estado.juego; if (fase !== p.nFase) { if (fase !== null) api.sonidos.tocar('fase'); fase = p.nFase; }
      const cab = h('header', { class: 'tele-cab', 'data-k': 'cab' }, marcador(p, true), h('p', { class: 'tele-turno' }, p.final ? 'Última campanada' : p.muerte ? 'Muerte súbita' : p.podio ? 'Final' : p.recuento ? 'Recuento' : p.turno ? `Turno ${p.turno} de ${p.totalTurnos}` : 'Preparados'));
      if (p.podio) return [cab, podio(p)];
      return [cab, h('div', { class: 'tele-cuerpo', 'data-k': 'cu' }, h('div', { class: 'tele-pueblo', 'data-k': 'pu' }, pueblo(p, anima), cartel && h('div', { class: `cartel eq-${cartel.equipo || ''} ${cartel.tipo}`, 'data-k': `ca${cartel.k}`, role: 'status' }, cartel.icono, h('strong', null, cartel.texto))),
        h('section', { class: 'tele-lado', 'data-k': 'la' }, h('h1', { class: `tele-consigna ${p.atacante && !p.final && !p.muerte ? `eq-${p.atacante}` : ''}`, 'aria-live': 'polite', 'data-k': 'co' }, p.instruccion), h('div', { class: `cuerpo ${p.q && p.q.opciones.some((o) => o.length > 60) ? 'denso' : ''}`, 'data-k': `f${p.nFase}` }, lado(p))))];
    },
    efecto(e) {
      api.sonidos.tocar({ conquista: 'conquista', robo: 'robo', fallo: 'fallo', comodin: 'comodin', sorpresa: 'comodin', remontada: 'comodin', final: 'final' }[e.tipo]); const k = Date.now();
      if (e.casilla !== undefined && e.casilla !== null) anima = { casilla: e.casilla, tipo: e.tipo };
      if (e.tipo === 'conquista') { mostrar({ k, tipo: 'conquista', equipo: e.equipo, icono: icono(EQ[e.equipo].icono), texto: `+${e.puntos}` }, 2600); api.confeti({ ms: 2200, cantidad: 60, colores: e.equipo === 'jovenes' ? ['#8fd8ff', '#fff'] : ['#ffc247', '#fff'] }); }
      else if (e.tipo === 'robo') mostrar({ k, tipo: 'robo', equipo: e.equipo, icono: icono(EQ[e.equipo].icono), texto: `¡Robo! +${e.puntos}` }, 2800);
      else if (e.tipo === 'comodin') mostrar({ k, tipo: 'comodin', equipo: e.equipo, icono: glifo(e.cual), texto: COMODIN[e.cual].nombre }, 2400);
      else if (e.tipo === 'sorpresa') mostrar({ k, tipo: 'comodin', icono: glifo(e.cual), texto: SORPRESA[e.cual] }, 3000);
      else if (e.tipo === 'fallo') mostrar({ k, tipo: 'fallo', equipo: e.equipo, icono: null, texto: '¡Han fallado!' }, 2400);
      else if (e.tipo === 'final') { api.confeti({ ms: 7000, cantidad: 260 }); api.repintar(); }
    },
    desmontar() { clearTimeout(reloj); },
  };
}
