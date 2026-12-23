import { h } from '/js/dom.js';
import { icono } from '/js/iconos.js';
import { EQ, LISTA, COMODIN, SORPRESA, LETRAS, plural, pct, marcador, cuadricula, opcionesFijas, resumen, recuento, premiosLista, etiquetas, enJuego, meta, eligieron } from './comun.js';
import { glifo } from './dibujos.js';

export function crearVista(api) {
  let fase = null, local = {}, destello = null;
  const poner = (d) => () => { Object.assign(local, d); api.repintar(); };
  const enviar = async (t, d) => { if (local.enviando) return; local.enviando = true; api.sonidos.tocar('toque'); const l = local; await api.enviar(t, d); l.enviando = false; };

  function tutorial(p, y) {
    if (y.hecho) return espera('¡Listo! Esperando al resto.', p);
    const paso = local.paso || 0; const sig = (d) => poner({ ...d, paso: paso + 1 });
    const marco = (t, cuerpo, k) => h('section', { class: 'tutorial', 'data-k': `t${k}` }, h('p', { class: 'nota' }, `Paso ${k + 1} de 5`), h('h2', null, t), cuerpo);
    if (paso === 0) return marco(`El objetivo: acabar con más puntos que los ${EQ[LISTA.find((e) => e !== y.equipo)].nombre}.`, h('div', { class: 'tuto-meta' }, h('p', null, `Sois los ${EQ[y.equipo].nombre}. Ganáis puntos conquistando casillas del pueblo, de 100 a 300 cada una, y en una ronda final de cinco preguntas.`), h('button', { type: 'button', class: 'boton grande', onclick: sig({}) }, 'Vale, ¿cómo se conquista?')), 0);
    if (paso === 1) return marco('Conquistad el pueblo casilla a casilla. Toca la que está pegada a tu casa.', h('div', { class: 'tuto-casillas' }, h('span', { class: `tuto-c eq-${y.equipo}` }, icono(EQ[y.equipo].icono), 'Tu casa'), h('button', { type: 'button', class: 'tuto-c puede', onclick: sig({}) }, 'Horno', h('strong', null, '100')), h('span', { class: 'tuto-c' }, 'Molino', h('strong', null, '300'))), 1);
    if (paso === 2) return marco('Para quedárosla, superad una prueba. Si falláis, el rival puede robarla. ¿Qué se toma con las campanadas?', h('div', null, h('div', { class: 'opciones' }, ['Uvas', 'Macarrones'].map((o, i) => h('button', { type: 'button', class: 'opcion-b', onclick: i ? poner({ mal: true }) : sig({}) }, h('span', { class: 'letra' }, LETRAS[i]), o))), local.mal && h('p', { role: 'status' }, 'Casi. Ahora el rival intentaría robar. Prueba otra vez.')), 2);
    if (paso === 3) return marco('Antes de algunas pruebas votáis una apuesta: si acertáis la ganáis, si falláis la perdéis. Elige una.', h('div', { class: 'apuestas' }, [0, 100, 200].map((n) => h('button', { type: 'button', class: 'boton claro', onclick: sig({ ap: n }) }, String(n)))), 3);
    return marco('Tenéis tres comodines. Se activan cuando los vota más de la mitad del equipo.', h('div', null, h('ul', { class: 'tuto-lista' }, Object.keys(COMODIN).map((c) => h('li', null, glifo(c), h('strong', null, COMODIN[c].nombre), ` ${COMODIN[c].que}.`))), h('button', { type: 'button', class: 'boton grande', onclick: () => enviar('listo') }, 'Entendido, a jugar')), 4);
  }
  const espera = (t, p) => h('div', { class: 'espera', 'data-k': 'espera', role: 'status' }, h('p', null, t), p.progreso && h('p', { class: 'nota' }, `${p.progreso.hechos} de ${p.progreso.total} listos`));

  function comodines(y, p) {
    if (!y.comodines) return null;
    const utiles = y.comodines.filter((c) => (p.fase === 'elegir' ? c.tipo === 'escudo' : c.tipo === 'tiempo' || (c.tipo === 'cincuenta' && !!p.q))); 
    return h('div', { class: 'comodines', 'data-k': 'comodines' }, utiles.map((c) => {
      const abre = c.tipo === 'escudo'; const activo = c.mio !== null;
      return h('button', { type: 'button', 'data-k': c.tipo, class: `comodin ${activo ? 'votado' : ''}`, disabled: !!c.bloqueo, 'aria-pressed': String(activo), title: c.bloqueo || COMODIN[c.tipo].que,
        onclick: abre ? () => { if (activo) enviar('comodin', { tipo: 'escudo', casilla: null }); else poner({ escudando: !local.escudando })(); } : () => enviar('comodin', { tipo: c.tipo }) },
      glifo(c.tipo), h('span', null, h('strong', null, COMODIN[c.tipo].nombre), h('span', { class: 'nota' }, c.votos ? `${c.votos} de ${c.hacenFalta} votos` : c.quedan ? (c.bloqueo && abre ? 'Aún no hay qué proteger' : COMODIN[c.tipo].que) : 'Gastado')));
    }));
  }
  function test(p, y) {
    const q = p.q; const cab = [etiquetas(p, q), h('h2', { class: 'pregunta', 'data-k': 'preg' }, q.texto)];
    if (q.revelada) return h('section', { class: 'prueba', 'data-k': 'test' }, cab, opcionesFijas(q, p.duelo ? eligieron(p) : (i) => y.respuesta === i && h('span', { class: 'tuya' }, 'Tu respuesta')), h('p', { class: 'explica', 'data-k': 'exp' }, q.explicacion));
    const c = y.companero;
    if (c) return h('section', { class: 'prueba', 'data-k': 'test' }, cab, h('p', { class: `companero eq-${y.equipo}`, role: 'status', 'data-k': 'comp' }, icono(EQ[y.equipo].icono), h('span', null, c.respuesta !== null ? `${c.nombre} ha elegido la ${LETRAS[c.respuesta]}` : c.conectado ? `${c.nombre} está pensando…` : `${c.nombre} se ha quedado sin conexión`)),
      opcionesFijas(q, (i) => c.respuesta === i && h('span', { class: 'eligieron' }, h('span', { class: `eligio eq-${y.equipo}` }, icono(EQ[y.equipo].icono), h('span', null, c.nombre)))), h('p', { class: 'nota' }, 'Esto solo lo ve vuestro equipo.'));
    if (!y.puede) return h('section', { class: 'prueba', 'data-k': 'test' }, cab, opcionesFijas(q));
    return h('section', { class: 'prueba', 'data-k': 'test' }, cab, h('div', { class: `opciones ${q.opciones.some((o) => o.length > 34) ? 'largas' : ''}`, 'data-k': 'opsb' }, q.opciones.map((o, i) => {
      const fuera = q.ocultas.includes(i);
      return h('button', { type: 'button', 'data-k': String(i), disabled: fuera || y.respuesta !== null, 'aria-pressed': String(y.respuesta === i), class: `opcion-b ${fuera ? 'fuera' : ''} ${y.respuesta === i ? 'elegida' : ''}`, onclick: () => enviar('responder', { opcion: i }) }, h('span', { class: 'letra' }, LETRAS[i]), h('span', null, o));
    })), y.respuesta !== null && h('p', { class: 'nota', role: 'status', 'data-k': 'ok' }, `Respuesta enviada. ${p.progreso ? `${p.progreso.hechos} de ${p.progreso.total} han contestado.` : ''}`), comodines(y, p));
  }
  function ordenar(p, y) {
    const l = p.linea; const orden = y.orden || local.orden || []; const cerrado = y.orden !== null || !y.puede;
    if (!y.puede) return h('section', { class: 'prueba', 'data-k': 'linea' }, h('h2', null, l.titulo), h('ul', { class: 'hechos' }, l.hechos.map((x) => h('li', { class: 'hecho fijo' }, x.texto))));
    return h('section', { class: 'prueba', 'data-k': 'linea' }, h('h2', null, l.titulo), h('p', { class: 'nota' }, cerrado ? 'Tu orden ya está enviado.' : 'El 1 es el más antiguo. Toca otra vez para quitarlo.'),
      h('div', { class: 'hechos' }, l.hechos.map((x) => { const n = orden.indexOf(x.id); return h('button', { type: 'button', 'data-k': String(x.id), class: `hecho ${n >= 0 ? 'puesto' : ''}`, disabled: cerrado, 'aria-label': `${x.texto}${n >= 0 ? `, posición ${n + 1}` : ', sin colocar'}`, onclick: () => { local.orden = n >= 0 ? orden.filter((i) => i !== x.id) : [...orden, x.id]; api.sonidos.tocar('toque'); api.repintar(); } }, h('span', { class: 'letra' }, n >= 0 ? String(n + 1) : ''), h('span', null, x.texto)); })),
      !cerrado && h('button', { type: 'button', class: 'boton grande', 'data-k': 'env', disabled: orden.length !== 5, onclick: () => enviar('ordenar', { orden }) }, orden.length === 5 ? 'Enviar este orden' : `Faltan ${5 - orden.length}`), cerrado && p.progreso && h('p', { class: 'nota', role: 'status' }, `${p.progreso.hechos} de ${p.progreso.total} han ordenado.`), comodines(y, p));
  }
  function escribir(p, y) {
    const palabra = h('p', { class: 'palabra' }, p.dicc.palabra);
    if (!y.escribe) return h('section', { class: 'prueba', 'data-k': 'dicc' }, palabra, espera('Id pensando qué significa.', p));
    if (y.escribe.texto !== null) return h('section', { class: 'prueba', 'data-k': 'dicc' }, palabra, h('p', null, 'Tu trola:'), h('p', { class: 'cita' }, `«${y.escribe.texto}»`), espera('Ahora, cara de póker.', p));
    return h('form', { class: 'prueba', 'data-k': 'diccf', onsubmit: (e) => { e.preventDefault(); const t = e.currentTarget.elements.t.value; if (t.trim()) enviar('escribir', { texto: t }); } }, palabra, h('p', { class: 'secreto' }, h('strong', null, 'Significa de verdad: '), y.escribe.definicion, '.'),
      h('label', { for: 'trola' }, 'Tu definición falsa'), h('textarea', { id: 'trola', name: 't', maxlength: 110, rows: 3, 'data-k': 'ta' }), h('button', { type: 'submit', class: 'boton grande' }, 'Enviar mi trola'));
  }
  function pista(p, y) {
    const listo = y.intento !== null;
    return h('section', { class: 'prueba', 'data-k': 'pista' }, h('p', { class: 'etiquetas' }, h('span', null, `Es ${/^(serie|canción)$/.test(p.pista.tipo) ? 'una' : 'un'} ${p.pista.tipo}`)), h('ol', { class: 'pistas' }, p.pista.pistas.map((t, i) => h('li', { 'data-k': String(i), class: i === p.pista.n - 1 ? 'nueva' : '' }, t))),
      !y.puede ? null : listo ? espera(y.intento ? `Has dicho «${y.intento}». Sabrás si es al cerrarse la pista.` : 'Has pasado. Atento a la siguiente pista.', p)
        : h('form', { 'data-k': `f${p.pista.n}`, onsubmit: (e) => { e.preventDefault(); const t = e.currentTarget.elements.t.value; if (t.trim()) enviar('intentar', { texto: t }); } }, h('label', { for: 'intento' }, '¿Qué es?'), h('input', { id: 'intento', name: 't', maxlength: 50, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }), h('div', { class: 'fila' }, h('button', { type: 'button', class: 'boton claro', onclick: () => enviar('intentar', { paso: true }) }, 'Paso'), h('button', { type: 'submit', class: 'boton' }, 'Responder'))));
  }
  function elegir(p, y) {
    const escudo = y.comodines && y.comodines[2]; const escudando = local.escudando && y.escudables.length;
    return h('section', { class: 'prueba', 'data-k': 'elegir' }, escudando && h('p', { class: 'explica', role: 'status' }, 'Toca la casilla vuestra que quieres proteger.'), cuadricula(p, y.puede ? { atacante: y.equipo, activas: escudando ? y.escudables : p.atacables, elegida: escudando ? escudo.mio : y.voto, elegir: (i) => { if (escudando) { local.escudando = false; enviar('comodin', { tipo: 'escudo', casilla: i }); } else enviar('votar', { valor: i }); } } : {}),
      y.puede && y.voto !== null && h('p', { class: 'nota', role: 'status' }, `Has votado ${p.tablero[y.voto].lugar}. Puedes cambiar hasta que voten todos.`), comodines(y, p), meta(p, y.equipo));
  }
  const apuesta = (p, y) => h('section', { class: 'prueba', 'data-k': 'apuesta' }, y.puede ? h('div', { class: 'apuestas' }, [0, 100, 200].map((n) => h('button', { type: 'button', 'data-k': String(n), class: `boton ${y.voto === n ? '' : 'claro'}`, 'aria-pressed': String(y.voto === n), disabled: n > p.puntos[y.equipo], onclick: () => enviar('votar', { valor: n }) }, n ? String(n) : 'Nada', p.votos[n] ? h('span', { class: 'votos' }, plural(p.votos[n], 'voto', 'votos')) : null))) : espera('El otro equipo está apostando.', p));
  function prediccion(p, y) {
    const d = p.duelo; const cara = (e) => [icono(EQ[e].icono), h('strong', null, d.nombres[e]), h('span', null, EQ[e].nombre)];
    return h('section', { class: 'prueba', 'data-k': 'pred' }, h('div', { class: 'equipos' }, LISTA.map((e) => (y.puede ? h('button', { type: 'button', 'data-k': e, class: `equipo eq-${e} ${y.voto === e ? 'elegido' : ''}`, 'aria-pressed': String(y.voto === e), onclick: () => enviar('votar', { valor: e }) }, cara(e)) : h('div', { 'data-k': `${e}f`, class: `equipo eq-${e}` }, cara(e))))));
  }
  const anuncio = (p) => { const a = p.ataque, c = p.tablero[a.casilla]; return h('section', { class: 'prueba anuncio', 'data-k': 'anuncio' }, h('p', { class: 'palabra' }, c.lugar), h('p', null, `${p.categorias[c.categoria]}, ${a.valor} puntos`), enJuego(p), a.sorpresa && h('p', { class: 'sorpresa' }, glifo(a.sorpresa), `¡Sorpresa! ${SORPRESA[a.sorpresa]}`)); };
  const podio = (p, estado) => { const yo = p.podio.personas.find((x) => x.id === estado.yo.id); return h('section', { class: 'prueba', 'data-k': 'podio' }, yo && h('div', { class: `tuya-final eq-${yo.equipo}` }, h('strong', null, `${yo.nombre}, ${yo.puntos} puntos`), h('p', null, yo.frase)), premiosLista(p), h('ol', { class: 'personas' }, p.podio.personas.map((x) => h('li', { 'data-k': x.id }, h('span', null, icono(EQ[x.equipo].icono, `tinta-${x.equipo}`), h('strong', null, x.nombre), ` ${x.puntos}`), h('span', { class: 'nota' }, x.frase))))); };

  function cuerpo(p, y, estado) {
    if (p.q) return [p.duelo && h('p', { class: 'duelo-marca', 'data-k': 'dm' }, `${p.duelo.nombres.jovenes} ${p.duelo.aciertos.jovenes} – ${p.duelo.aciertos.mayores} ${p.duelo.nombres.mayores}`), test(p, y), p.final && p.final.pct && h('p', { class: 'nota', 'data-k': 'pct' }, `Aciertos: Jóvenes ${pct(p.final.pct.jovenes)}, Mayores ${pct(p.final.pct.mayores)}.`)];
    switch (p.fase) {
      case 'tutorial': return tutorial(p, y); case 'elegir': return elegir(p, y); case 'anuncio': return anuncio(p); case 'apuesta': return apuesta(p, y);
      case 'diccEscribir': return escribir(p, y); case 'linea': case 'roboLinea': return ordenar(p, y); case 'dueloPrediccion': return prediccion(p, y); case 'pista': return pista(p, y);
      case 'resultado': return [resumen(p), cuadricula(p)]; case 'recuento': return [recuento(p), cuadricula(p)]; case 'podio': return podio(p, estado); default: return cuadricula(p);
    }
  }
  return {
    pintar(estado) {
      const p = estado.juego, y = estado.yo.juego;
      const k = p.nFase; if (fase !== k) { if (fase !== null) { api.sonidos.tocar('fase'); window.scrollTo(0, 0); } fase = k; local = {}; }
      if (!y || !y.equipo) return h('section', { class: 'prueba', 'data-k': 'sineq' }, h('h1', null, 'La partida ya ha empezado'), h('p', null, 'Elige equipo y entra en la siguiente fase.'), h('div', { class: 'equipos' }, LISTA.map((e) => h('button', { type: 'button', 'data-k': e, class: `equipo eq-${e}`, onclick: () => api.elegirEquipo(e) }, icono(EQ[e].icono), h('strong', null, EQ[e].nombre)))));
      return [marcador(p), h('div', { class: `consigna eq-${y.equipo} ${y.puede && !y.hecho ? 'actua' : ''}`, 'data-k': 'consigna' }, h('p', { class: 'consigna-yo' }, icono(EQ[y.equipo].icono), `Vas con los ${EQ[y.equipo].nombre}. Llevas ${plural(y.puntos, 'punto', 'puntos')}.`), h('h1', { 'aria-live': 'polite' }, y.instruccion)), destello && h('p', { class: 'destello', 'data-k': 'dest', role: 'status' }, destello), h('div', { class: 'cuerpo', 'data-k': `f${k}` }, cuerpo(p, y, estado))];
    },
    efecto(e) {
      api.sonidos.tocar({ conquista: 'conquista', robo: 'robo', fallo: 'fallo', comodin: 'comodin', sorpresa: 'comodin', remontada: 'comodin', final: 'final' }[e.tipo]);
      if (e.tipo === 'comodin') { destello = `Los ${EQ[e.equipo].nombre} activan ${COMODIN[e.cual].nombre}`; api.repintar(); setTimeout(() => { destello = null; api.repintar(); }, 3500); }
      if (e.tipo === 'final') api.confeti({ cantidad: 80 });
    },
  };
}
