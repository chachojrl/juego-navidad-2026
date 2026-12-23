// Duelo de generaciones: máquina de estados. Cumple el contrato común de juegos.
import { EQUIPOS, rival, TURNOS_ESCUDO, barajar, crearTablero, atacables, nivelAtaque, valor, bonusTablero } from './tablero.js';
import { masVotada, porcentaje, repartir, mereceRemontada } from './reglas.js';
import { Mazo, validarContenido, heredar } from './mazo.js';
import { premios, frases } from './estadisticas.js';
import pregunta from './pruebas/pregunta.js';
import diccionario from './pruebas/diccionario.js';
import linea from './pruebas/linea.js';
import duelo from './pruebas/duelo.js';
import pistas from './pruebas/pistas.js';

export { validarContenido, heredar };
export const PRUEBAS = { pregunta, diccionario, linea, duelo, pistas };
export const APUESTAS = [0, 100, 200];
const COMODINES = ['cincuenta', 'tiempo', 'escudo'];
const NOMBRES = { jovenes: 'Jóvenes', mayores: 'Mayores' };
/** Pantallas de lectura: con avance «mano», esperan a que el anfitrión pulse Continuar. */
const LECTURA = ['anuncio', 'relampagoFin', 'dueloFin', 'resultado', 'campanadaFin', 'recuento', 'subitaFin'];
const FASES_FINALES = ['campanada', 'campanadaFin', 'recuento', 'subita', 'subitaFin', 'podio'];
const MAX_TURNOS = 30;
const RONDAS_FINAL = 5, MAX_SUBITA = 5;

/** Qué fase puede seguir a cuál. Cualquier otro salto es un error de programación. */
const INICIO_PRUEBA = ['pregunta', 'diccEscribir', 'linea', 'dueloPrediccion', 'dueloPregunta', 'pista'];
const TRANSICIONES = {
  inicio: ['tutorial', 'elegir'], tutorial: ['elegir'],
  elegir: ['anuncio'], anuncio: ['relampago', 'apuesta', ...INICIO_PRUEBA],
  relampago: ['relampagoFin'], relampagoFin: ['apuesta', ...INICIO_PRUEBA], apuesta: INICIO_PRUEBA,
  pregunta: ['avisoRobo', 'resultado'], diccEscribir: ['diccAdivinar'], diccAdivinar: ['avisoRobo', 'resultado'], linea: ['avisoRobo', 'resultado'],
  avisoRobo: ['roboPregunta', 'roboDiccionario', 'roboLinea'],
  roboPregunta: ['resultado'], roboDiccionario: ['resultado'], roboLinea: ['resultado'],
  dueloPrediccion: ['dueloPregunta'], dueloPregunta: ['dueloFin'], dueloFin: ['dueloPregunta', 'resultado'],
  pista: ['pista', 'resultado'], resultado: ['elegir', 'campanada'],
  campanada: ['campanadaFin'], campanadaFin: ['campanada', 'recuento'], recuento: ['subita', 'podio'],
  subita: ['subitaFin'], subitaFin: ['subita', 'podio'], podio: [],
};

const todos = (j) => j.activos().map((p) => p.id);
const haVotado = (j, id) => id in j.S.votos;

const FASES = {
  tutorial: {
    participan: todos, hecho: haVotado,
    acciones: { listo(j, p) { j.S.votos[p.id] = true; } },
    fin: (j) => j.nuevoTurno(),
    instruccion: () => 'Haz el tutorial en tu móvil: unos toques y listo.',
  },
  elegir: {
    participan: (j) => j.conectados(j.S.atacante),
    // Si hay una votación de escudo a medias, se espera al reloj.
    hecho: (j, id) => haVotado(j, id) && !j.deEquipo(j.S.votosComodin.escudo || {}, j.S.atacante).length,
    acciones: {
      votar(j, p, d) {
        if (p.equipo !== j.S.atacante) return 'Ahora elige el otro equipo.';
        if (!atacables(j.S.tablero, p.equipo).includes(d.valor)) return 'Esa casilla no se puede atacar ahora.';
        j.anotarVoto(p.id, d.valor);
      },
      comodin: true,
    },
    fin(j) {
      const S = j.S; const posibles = atacables(S.tablero, S.atacante);
      const votos = j.deEquipo(S.votos, S.atacante).map(([, v]) => v).filter((v) => posibles.includes(v));
      const i = masVotada(votos, (l) => j.unoDe(l)) ?? j.casillaSegura(posibles);
      j.empezarAtaque(i);
    },
    instruccion: (j, p) => (p?.equipo === j.S.atacante ? 'Vota qué casilla queréis atacar.' : `${j.los(j.S.atacante)} están eligiendo casilla.`),
  },
  anuncio: {
    fin: (j) => {
      if (j.S.ataque.sorpresa !== 'relampago') return j.apuestaOPrueba();
      j.S.q = j.nuevaPregunta(j.mazo.pregunta(j.unoDe(EQUIPOS), { nivel: 1 }), {});
      return j.ir('relampago');
    },
    instruccion: (j) => `${PRUEBAS[j.S.ataque.tipo].nombre}: ${PRUEBAS[j.S.ataque.tipo].explicacion}`,
  },
  relampago: {
    participan: todos, acciones: ['responder'],
    fin(j) {
      j.puntuarPregunta(); j.S.q.revelada = true;
      const g = j.mejorEn();
      if (g) j.S.puntos[g] += 100;
      j.S.relampago = { ganador: g, pct: j.porcentajes() };
      j.ir('relampagoFin');
    },
    instruccion: () => '¡Reto relámpago! Responded todos: el equipo con más porcentaje de acierto gana 100 puntos.',
  },
  relampagoFin: {
    fin: (j) => j.apuestaOPrueba(),
    instruccion: (j) => (j.S.relampago.ganador ? `${j.los(j.S.relampago.ganador)} ganan 100 puntos. Ahora, la prueba de la casilla.` : 'Nadie se lleva el relámpago. Ahora, la prueba de la casilla.'),
  },
  apuesta: {
    participan: (j) => j.conectados(j.S.ataque.equipo), hecho: haVotado,
    acciones: {
      votar(j, p, d) {
        if (p.equipo !== j.S.ataque.equipo) return 'Solo apuesta el equipo que ataca.';
        if (!APUESTAS.includes(d.valor)) return 'Apuesta 0, 100 o 200.';
        if (d.valor > j.S.puntos[p.equipo]) return 'No tenéis tantos puntos.';
        j.anotarVoto(p.id, d.valor);
      },
    },
    fin(j) {
      const v = j.deEquipo(j.S.votos, j.S.ataque.equipo).map(([, x]) => x);
      j.S.ataque.apuesta = masVotada(v, (l) => Math.min(...l)) ?? 0; // empate: la más prudente
      j.iniciarPrueba();
    },
    instruccion: (j, p) => (p?.equipo === j.S.ataque.equipo ? 'Vota cuántos puntos apostáis: si superáis la prueba los ganáis; si no, los perdéis.' : `${j.los(j.S.ataque.equipo)} deciden su apuesta.`),
  },
  avisoRobo: {
    fin: (j) => PRUEBAS[j.S.ataque.tipo].robar(j),
    instruccion: (j) => `¡Han fallado! ${j.los(rival(j.S.ataque.equipo))} pueden robar la casilla por la mitad de puntos.`,
  },
  resultado: {
    fin: (j) => j.nuevoTurno(),
    instruccion: (j) => j.S.resultado.frase,
  },
  campanada: {
    participan: todos, acciones: ['responder'],
    fin(j) {
      j.puntuarPregunta(); j.S.q.revelada = true;
      const p = j.porcentajes(); const [a, b] = repartir(p.jovenes, p.mayores);
      j.S.puntos.jovenes += a; j.S.puntos.mayores += b;
      Object.assign(j.S.final, { pct: p, reparto: { jovenes: a, mayores: b } });
      j.ir('campanadaFin');
    },
    instruccion: (j) => `Última campanada, pregunta ${j.S.final.ronda} de ${RONDAS_FINAL}: responded todos. Se reparten 200 puntos.`,
  },
  campanadaFin: {
    fin: (j) => (j.S.final.ronda < RONDAS_FINAL ? j.campanada() : j.recuentoFinal()),
    instruccion: (j) => { const { jovenes: a, mayores: b } = j.S.final.reparto; return a + b ? `Reparto: Jóvenes ${a}, Mayores ${b}.` : 'Nadie ha acertado: esta vez no se reparten puntos.'; },
  },
  recuento: {
    fin(j) { if (j.S.puntos.jovenes === j.S.puntos.mayores) j.subita(); else j.acabar(); },
    instruccion: () => 'Contamos el pueblo: 150 puntos por fila o columna completa y 50 por casilla de la mayor zona unida.',
  },
  subita: {
    participan: todos, acciones: ['responder'],
    fin(j) {
      j.puntuarPregunta(); j.S.q.revelada = true;
      let g = j.mejorEn();
      if (!g && j.S.muerte.ronda >= MAX_SUBITA) g = j.unoDe(EQUIPOS);
      Object.assign(j.S.muerte, { ganador: g, pct: j.porcentajes() });
      j.ir('subitaFin');
    },
    instruccion: () => '¡Empate! Muerte súbita: gana el equipo con más porcentaje de acierto y, si empatan, el más rápido.',
  },
  subitaFin: {
    fin: (j) => (j.S.muerte.ganador ? j.acabar() : j.subita()),
    instruccion: (j) => (j.S.muerte.ganador ? `¡${j.los(j.S.muerte.ganador)} deshacen el empate!` : 'Seguís empatados. ¡Otra pregunta!'),
  },
  podio: { fin() {}, instruccion: (j) => `¡Ganan los ${j.nombre(j.S.ganador)}! Feliz Nochebuena a todos.` },
  ...pregunta.fases, ...diccionario.fases, ...linea.fases, ...duelo.fases, ...pistas.fases,
};
export { FASES, TRANSICIONES };

const FASES_CON_50 = ['pregunta', 'roboPregunta', 'diccAdivinar', 'roboDiccionario'];
const FASES_CON_TIEMPO = [...FASES_CON_50, 'linea', 'roboLinea'];

export class Duelo {
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    const { contenido, azar, opciones } = this.ctx;
    this.S = {
      fase: 'inicio', nFase: 0, turno: 0, totalTurnos: opciones.turnos === 6 ? 6 : 12, ritmo: Number(opciones.ritmo) || 1,
      primero: this.unoDe(EQUIPOS), atacante: null, tablero: crearTablero(contenido.ajustes, azar),
      puntos: { jovenes: 0, mayores: 0 },
      comodines: Object.fromEntries(EQUIPOS.map((e) => [e, { cincuenta: 1, tiempo: 1, escudo: 1 }])),
      remontada: { jovenes: false, mayores: false },
      votos: {}, votosComodin: {}, bolsa: [], ultimoTipo: null, representantes: {}, est: {},
      ataque: null, q: null, dicc: null, linea: null, duelo: null, pista: null, relampago: null, resultado: null,
      revelaciones: [], final: null, recuento: null, muerte: null, ganador: null, podio: null,
    };
  }
  start() { if (this.ctx.opciones.tutorial === false) this.nuevoTurno(); else this.ir('tutorial'); }
  onAction(id, tipo, datos) {
    const p = this.ctx.jugador(id); const f = FASES[this.S.fase];
    if (!p) return { error: 'No estás en la partida.' };
    if (!EQUIPOS.includes(p.equipo)) return { error: 'Elige equipo para poder jugar.' };
    const ac = f?.acciones;
    const permitida = Array.isArray(ac) ? ac.includes(tipo) : !!ac && Object.hasOwn(ac, tipo);
    if (!permitida) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    const propia = Array.isArray(ac) ? null : ac[tipo];
    const error = typeof propia === 'function' ? propia(this, p, datos) : tipo === 'responder' ? this.responder(p, datos) : this.comodin(p, datos);
    if (error) return { error };
    this.ctx.cambio(); this.comprobar();
    return { ok: true };
  }
  // ---------- Controles del anfitrión (opcionales en el contrato) ----------
  hasPending() { return this.participantes().some((id) => !this.hecho(id)); }
  turnosAlAcortar() { return Math.max(2, this.S.turno + (this.S.turno % 2)); }
  getHostControls() {
    const S = this.S, enJuego = !FASES_FINALES.includes(S.fase); const r = this.ritmo;
    return [this.#otra() && 'cambiar', S.fase !== 'podio' && r < 2 && 'calma', S.fase !== 'podio' && r > 0.5 && 'prisa',
      enJuego && S.totalTurnos + 2 <= MAX_TURNOS && 'alargar', enJuego && this.turnosAlAcortar() < S.totalTurnos && 'acortar'].filter(Boolean);
  }
  onHostAction(id) {
    const S = this.S;
    switch (id) {
      case 'cambiar': {
        // Un 50/50 gastado en la pregunta descartada se devuelve.
        if (S.q?.ocultas.length) S.comodines[S.q.equipo].cincuenta++;
        this.#otra()();
        S.nFase++; S.votos = {}; S.votosComodin = {}; this.ctx.iniciarTiempo(this.duracion(S.fase));
        return { ok: true, aviso: 'El anfitrión cambia la pregunta. Se empieza de cero.' };
      }
      case 'calma': S.ritmo = Math.min(2, this.ritmo + 0.25); return { ok: true, aviso: 'El anfitrión da más tiempo a partir de la próxima fase.' };
      case 'prisa': S.ritmo = Math.max(0.5, this.ritmo - 0.25); return { ok: true, aviso: 'El anfitrión acelera a partir de la próxima fase.' };
      case 'alargar': S.totalTurnos += 2; return { ok: true, aviso: `Dos turnos más: ahora son ${S.totalTurnos}.` };
      case 'acortar': S.totalTurnos = this.turnosAlAcortar(); return { ok: true, aviso: `La partida se acorta: la Última campanada llega tras el turno ${S.totalTurnos}.` };
      default: return { error: 'Ese control no existe.' };
    }
  }
  /** Función que cambia el contenido de la fase actual por otro, o null si no hay nada que cambiar. */
  #otra() {
    const S = this.S, f = S.fase;
    const propia = FASES[f]?.otra;
    if (propia) return () => propia(this);
    if (!['relampago', 'pregunta', 'roboPregunta', 'dueloPregunta', 'campanada', 'subita'].includes(f)) return null;
    return () => { const q = S.q; S.q = this.nuevaPregunta(this.mazo.pregunta(q.generacion, { nivel: q.nivel, categoria: q.categoria }), { equipo: q.equipo, ids: q.ids }); };
  }
  onTimeout() { FASES[this.S.fase]?.fin?.(this); }
  onPlayerJoin() { this.ctx.cambio(); }
  onPlayerLeave() { this.comprobar(); }
  onPlayerReconnect() { this.ctx.cambio(); }
  onTeamChange(id) {
    // Lo que hubiera votado o respondido con el otro equipo deja de contar.
    const S = this.S;
    delete S.votos[id];
    for (const v of Object.values(S.votosComodin)) delete v[id];
    if (S.q && !S.q.ids && !S.q.revelada) delete S.q.respuestas[id];
    if (S.fase === 'pista') delete S.pista.intentos[id];
    this.comprobar(); this.ctx.cambio();
  }
  serialize() { return this.S; }
  restore(d) { if (!FASES[d?.fase]) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const de = (k) => Object.fromEntries(Object.entries(this.S.est).map(([id, e]) => [id, e[k]]));
    return {
      ganador: this.S.ganador, meritos: { aciertos: de('aciertos'), duelos: de('duelosGanados'), trolas: de('enganados') },
      jugadores: this.ctx.jugadores().filter((p) => p.equipo && this.S.est[p.id]).map((p) => ({ id: p.id, puntos: Math.round(this.S.est[p.id].puntos), gana: p.equipo === this.S.ganador })),
    };
  }

  // ---------- Utilidades ----------
  nombre(e) { return NOMBRES[e]; }
  los(e) { return `Los ${NOMBRES[e]}`; }
  unoDe(l) { return l[Math.floor(this.ctx.azar() * l.length)]; }
  miembros(e) { return this.ctx.jugadores().filter((p) => p.equipo === e); }
  conectados(e) { return this.miembros(e).filter((p) => p.conectado); }
  activos() { return this.ctx.jugadores().filter((p) => p.conectado && EQUIPOS.includes(p.equipo)); }
  deEquipo(mapa, e) { return Object.entries(mapa).filter(([id]) => this.ctx.jugador(id)?.equipo === e); }
  est(id) {
    return (this.S.est[id] ??= { puntos: 0, respuestas: 0, aciertos: 0, ms: 0, trolas: 0, enganados: 0, escritas: 0, picadas: 0, duelos: 0, duelosGanados: 0, predicciones: 0, prediccionesOk: 0, posiciones: 0, lineas: 0, pistasOk: 0, votos: 0, cambios: 0 });
  }
  get mazo() { return new Mazo(this.ctx.contenido, this.ctx.memoria, this.ctx.azar, this.ctx.historial); }
  duracion(fase) { return this.ctx.contenido.ajustes.tiempos[fase] * 1000 * this.ritmo; }
  get ritmo() { return this.S.ritmo ?? (Number(this.ctx.opciones.ritmo) || 1); }

  ir(fase) {
    const S = this.S;
    if (!TRANSICIONES[S.fase]?.includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++; S.votos = {}; S.votosComodin = {};
    if (fase === 'podio' || (this.ctx.opciones.avance === 'mano' && LECTURA.includes(fase))) this.ctx.pararTiempo(); else this.ctx.iniciarTiempo(this.duracion(fase));
    this.ctx.cambio();
  }
  participantes() { return (FASES[this.S.fase].participan?.(this) || []).map((p) => p.id ?? p); }
  hecho(id) { const f = FASES[this.S.fase]; return f.hecho ? f.hecho(this, id) : !!this.S.q && id in this.S.q.respuestas; }
  /** Cierra la fase antes de tiempo si ya han cumplido todos los conectados. */
  comprobar() { const l = this.participantes(); if (l.length && l.every((id) => this.hecho(id))) FASES[this.S.fase].fin(this); }
  anotarVoto(id, v) {
    const e = this.est(id);
    if (!(id in this.S.votos)) e.votos++; else if (this.S.votos[id] !== v) e.cambios++;
    this.S.votos[id] = v;
  }

  // ---------- Turnos ----------
  nuevoTurno() {
    const S = this.S;
    if (S.turno > 0) for (const c of S.tablero) if (c.escudo && c.dueno !== S.atacante) c.escudo--;
    if (S.turno >= S.totalTurnos) return this.campanada();
    S.turno++;
    S.atacante = S.turno % 2 === 1 ? S.primero : rival(S.primero);
    Object.assign(S, { ataque: null, q: null, dicc: null, linea: null, duelo: null, pista: null, relampago: null, resultado: null, revelaciones: [] });
    return this.ir('elegir');
  }
  casillaSegura(posibles) {
    const nivel = (i) => nivelAtaque(this.S.tablero[i], this.S.atacante);
    const min = Math.min(...posibles.map(nivel));
    return this.unoDe(posibles.filter((i) => nivel(i) === min));
  }
  /** Bolsa barajada con las pruebas elegidas: se alternan y nunca sale la misma dos veces seguidas. */
  siguienteTipo() {
    const S = this.S;
    if (!S.bolsa.length) {
      const elegidas = Object.keys(PRUEBAS).filter((t) => this.ctx.opciones.pruebas?.includes(t));
      S.bolsa = barajar(elegidas.length > 1 ? elegidas : Object.keys(PRUEBAS), this.ctx.azar);
      if (S.bolsa[0] === S.ultimoTipo) S.bolsa.push(S.bolsa.shift());
    }
    return (S.ultimoTipo = S.bolsa.shift());
  }
  empezarAtaque(i) {
    const S = this.S, c = S.tablero[i];
    const nivel = nivelAtaque(c, S.atacante); const sorpresa = c.sorpresa;
    if (sorpresa) c.vista = true;
    if (sorpresa === 'relampago') c.sorpresa = null; // se gasta ahora
    S.ataque = { casilla: i, equipo: S.atacante, nivel, valor: valor(nivel) * (sorpresa === 'dobles' ? 2 : 1), tipo: this.siguienteTipo(), sorpresa, apuesta: 0, antes: c.dueno };
    if (sorpresa) this.ctx.efecto({ tipo: 'sorpresa', cual: sorpresa, casilla: i });
    this.ir('anuncio');
  }
  apuestaOPrueba() {
    const a = this.S.ataque;
    if (this.ctx.opciones.apuestas !== false && PRUEBAS[a.tipo].conRobo && this.S.puntos[a.equipo] >= 100 && this.conectados(a.equipo).length) this.ir('apuesta');
    else this.iniciarPrueba();
  }
  iniciarPrueba() { PRUEBAS[this.S.ataque.tipo].iniciar(this); }

  // ---------- Preguntas tipo test ----------
  nuevaPregunta(p, { equipo = null, ids = null }) {
    const ops = barajar([p.correcta, ...p.incorrectas], this.ctx.azar);
    return { id: p.id, texto: p.pregunta, opciones: ops, correcta: ops.indexOf(p.correcta), explicacion: p.explicacion, categoria: p.categoria, generacion: p.generacion, nivel: p.dificultad, equipo, ids, respuestas: {}, ocultas: [], revelada: false };
  }
  responder(p, d) {
    const q = this.S.q;
    if (q.ids ? !q.ids.includes(p.id) : q.equipo && q.equipo !== p.equipo) return 'Esta pregunta no es para ti.';
    if (p.id in q.respuestas) return 'Ya has respondido.';
    if (!Number.isInteger(d.opcion) || d.opcion < 0 || d.opcion >= q.opciones.length || q.ocultas.includes(d.opcion)) return 'Esa opción no vale.';
    q.respuestas[p.id] = { op: d.opcion, ms: Math.round(this.ctx.transcurrido()) };
    return undefined;
  }
  /** Aciertos sobre los conectados (y quien respondió antes de que se le apagara el móvil). */
  recuento(e) {
    const q = this.S.q; const r = this.deEquipo(q.respuestas, e);
    const total = new Set([...this.conectados(e).map((p) => p.id), ...r.map(([id]) => id)]).size;
    const buenos = r.filter(([, x]) => x.op === q.correcta);
    return { ok: buenos.length, total, ms: buenos.length ? buenos.reduce((s, [, x]) => s + x.ms, 0) / buenos.length : Infinity };
  }
  porcentajes() { return Object.fromEntries(EQUIPOS.map((e) => { const r = this.recuento(e); return [e, porcentaje(r.ok, r.total)]; })); }
  /** Equipo con más porcentaje; en empate, el más rápido; null si nadie acierta o empatan del todo. */
  mejorEn() {
    const [a, b] = EQUIPOS.map((e) => { const r = this.recuento(e); return { e, pct: porcentaje(r.ok, r.total), ms: r.ms }; });
    if (a.pct !== b.pct) return a.pct > b.pct ? a.e : b.e;
    if (!a.pct || a.ms === b.ms) return null;
    return a.ms < b.ms ? a.e : b.e;
  }
  puntuarPregunta() {
    const q = this.S.q; const total = this.duracion(this.S.fase);
    for (const [id, r] of Object.entries(q.respuestas)) {
      if (!this.ctx.jugador(id)) continue;
      const e = this.est(id); e.respuestas++;
      if (r.op === q.correcta) { e.aciertos++; e.ms += r.ms; e.puntos += 50 + Math.round(50 * Math.max(0, 1 - r.ms / total)); }
    }
  }
  fichaPregunta() { const { texto, palabra, opciones, correcta, explicacion } = this.S.q; return { tipo: palabra ? 'diccionario' : 'pregunta', texto, palabra, opciones, correcta, explicacion }; }
  revelar(x) { this.S.revelaciones.push(x); }

  // ---------- Resolución ----------
  finAtaque(superada, detalle) {
    const S = this.S, a = S.ataque;
    if (a.apuesta) S.puntos[a.equipo] = Math.max(0, S.puntos[a.equipo] + (superada ? a.apuesta : -a.apuesta));
    a.superada = superada; a.detalle = detalle;
    if (superada) { if (!S.revelaciones.length) this.revelar(PRUEBAS[a.tipo].ficha(this)); return this.resolver(a.equipo, a.valor, 'ataque'); }
    this.ctx.efecto({ tipo: 'fallo', equipo: a.equipo });
    if (!this.conectados(rival(a.equipo)).length) return this.finRobo(false, null);
    return this.ir('avisoRobo');
  }
  finRobo(ok, detalle) {
    const a = this.S.ataque; a.detalleRobo = detalle;
    if (!this.S.revelaciones.length) this.revelar(PRUEBAS[a.tipo].ficha(this));
    if (ok) this.resolver(rival(a.equipo), Math.floor(a.valor / 2), 'robo'); else this.resolver(null, 0, 'nada');
  }
  cerrarCompeticion(ganador, factor) { this.resolver(ganador, ganador ? Math.round(this.S.ataque.valor * factor) : 0, 'competicion'); }
  resolver(ganador, puntos, modo) {
    const S = this.S, a = S.ataque, c = S.tablero[a.casilla]; const r = { ganador, puntos, modo, casilla: a.casilla, extra: null, remontada: null };
    if (ganador) {
      S.puntos[ganador] += puntos;
      if (c.dueno !== ganador) c.escudo = 0;
      r.cambia = c.dueno !== ganador; c.dueno = ganador;
      if (c.sorpresa === 'comodin') r.extra = this.regalarComodin(ganador);
      c.sorpresa = null;
      this.ctx.efecto({ tipo: modo === 'robo' ? 'robo' : 'conquista', equipo: ganador, casilla: a.casilla, puntos });
    }
    for (const e of EQUIPOS) {
      if (!mereceRemontada(S.puntos[e], S.puntos[rival(e)], S.remontada[e])) continue;
      S.remontada[e] = true; r.remontada = { equipo: e, comodin: this.regalarComodin(e) };
      this.ctx.efecto({ tipo: 'remontada', equipo: e });
    }
    const quien = ganador && this.los(ganador);
    r.frase = !ganador ? `Nadie se lleva la casilla «${c.lugar}». Todo queda como estaba.`
      : modo === 'robo' ? `¡Robo! ${quien} se quedan la casilla «${c.lugar}» y suman ${puntos} puntos.`
        : `${quien} ${r.cambia ? 'encienden' : 'defienden'} la casilla «${c.lugar}» y suman ${puntos} puntos.`;
    S.resultado = r;
    this.ir('resultado');
  }

  // ---------- Comodines ----------
  regalarComodin(e) { const t = this.unoDe(COMODINES); this.S.comodines[e][t]++; return t; }
  equipoActivo() { const S = this.S; return S.fase === 'elegir' ? S.atacante : ['linea', 'roboLinea'].includes(S.fase) ? S.linea.equipo : FASES_CON_50.includes(S.fase) ? S.q.equipo : null; }
  escudables(e) { return this.S.tablero.filter((c) => c.dueno === e && !c.base && !c.escudo).map((c) => c.i); }
  /** Motivo por el que un comodín no se puede usar ahora, o null. */
  bloqueo(e, tipo) {
    const S = this.S;
    if (!COMODINES.includes(tipo)) return 'Ese comodín no existe.';
    if (e !== this.equipoActivo()) return 'Ahora no podéis usar comodines.';
    if (!S.comodines[e][tipo]) return 'Ese comodín ya está gastado.';
    if (tipo === 'cincuenta' && !FASES_CON_50.includes(S.fase)) return 'El 50/50 solo sirve en preguntas tipo test.';
    if (tipo === 'cincuenta' && S.q.ocultas.length) return 'Ya habéis usado un 50/50 en esta pregunta.';
    if (tipo === 'tiempo' && !FASES_CON_TIEMPO.includes(S.fase)) return 'El tiempo extra se usa durante una prueba.';
    if (tipo === 'escudo' && S.fase !== 'elegir') return 'El escudo se pone al principio de vuestro turno.';
    if (tipo === 'escudo' && !this.escudables(e).length) return 'Todavía no tenéis casillas que proteger.';
    return null;
  }
  /** Votar un comodín. Se activa en cuanto lo pide más de la mitad de los conectados. Repetir el voto lo retira. */
  comodin(p, d) {
    const S = this.S, e = p.equipo, no = this.bloqueo(e, d.tipo);
    if (no) return no;
    const votos = (S.votosComodin[d.tipo] ??= {});
    if (d.tipo === 'escudo') {
      if (d.casilla === null || votos[p.id] === d.casilla) { delete votos[p.id]; return undefined; }
      if (!this.escudables(e).includes(d.casilla)) return 'Elige una casilla vuestra que no sea la base.';
      votos[p.id] = d.casilla;
    } else if (votos[p.id]) { delete votos[p.id]; return undefined; } else votos[p.id] = true;
    const mios = this.deEquipo(votos, e).filter(([id]) => this.ctx.jugador(id).conectado);
    if (mios.length * 2 <= this.conectados(e).length) return undefined;
    S.comodines[e][d.tipo]--; S.votosComodin[d.tipo] = {};
    let casilla = null;
    if (d.tipo === 'cincuenta') {
      const q = S.q; const malas = q.opciones.map((_, i) => i).filter((i) => i !== q.correcta);
      q.ocultas = barajar(malas, this.ctx.azar).slice(0, Math.floor(q.opciones.length / 2));
      for (const [id, r] of Object.entries(q.respuestas)) if (q.ocultas.includes(r.op)) delete q.respuestas[id];
    } else if (d.tipo === 'tiempo') this.ctx.ampliarTiempo(this.ctx.contenido.ajustes.segundosExtra * 1000);
    else { casilla = masVotada(mios.map(([, v]) => v), (l) => this.unoDe(l)); S.tablero[casilla].escudo = TURNOS_ESCUDO; }
    this.ctx.efecto({ tipo: 'comodin', cual: d.tipo, equipo: e, casilla });
    return undefined;
  }

  // ---------- Final ----------
  campanada() {
    const S = this.S; Object.assign(S, { ataque: null, resultado: null, duelo: null, revelaciones: [] });
    S.final ??= { ronda: 0, orden: barajar([...EQUIPOS, ...EQUIPOS, this.unoDe(EQUIPOS)], this.ctx.azar) };
    const nivel = [1, 1, 2, 2, 3][S.final.ronda];
    S.q = this.nuevaPregunta(this.mazo.pregunta(S.final.orden[S.final.ronda], { nivel }), {});
    S.final.ronda++;
    this.ir('campanada');
  }
  recuentoFinal() {
    const S = this.S; S.recuento = {};
    for (const e of EQUIPOS) { S.recuento[e] = { antes: S.puntos[e], ...bonusTablero(S.tablero, e) }; S.puntos[e] += S.recuento[e].puntos; }
    this.ir('recuento');
  }
  subita() {
    const S = this.S; S.muerte = { ronda: (S.muerte?.ronda || 0) + 1, ganador: null };
    S.q = this.nuevaPregunta(this.mazo.pregunta(this.unoDe(EQUIPOS), { nivel: 2 }), {});
    this.ir('subita');
  }
  acabar() {
    const S = this.S;
    S.ganador = S.muerte?.ganador || (S.puntos.jovenes > S.puntos.mayores ? 'jovenes' : 'mayores');
    const gente = this.ctx.jugadores().filter((p) => EQUIPOS.includes(p.equipo));
    for (const p of gente) this.est(p.id);
    const f = frases(S.est, gente);
    S.podio = {
      premios: premios(S.est, gente),
      personas: gente.map((p) => ({ id: p.id, nombre: p.nombre, equipo: p.equipo, puntos: Math.round(S.est[p.id].puntos), frase: f[p.id] })).sort((a, b) => b.puntos - a.puntos),
    };
    this.ir('podio');
    this.ctx.efecto({ tipo: 'final', equipo: S.ganador });
    this.ctx.terminar();
  }

  /** Lo que hace el duelista propio, solo para su equipo. No dice si ha acertado. */
  companeroDuelo(e) {
    const p = this.ctx.jugador(this.S.duelo.reps[e]);
    return p && { nombre: p.nombre, conectado: p.conectado, respuesta: this.S.q.respuestas[p.id]?.op ?? null };
  }

  // ---------- Vistas (aquí se decide qué es secreto) ----------
  nombresDuelo() { return Object.fromEntries(EQUIPOS.map((e) => [e, this.ctx.jugador(this.S.duelo.reps[e])?.nombre || 'Nadie'])); }
  getPublicState() {
    const S = this.S, f = S.fase; const l = this.participantes(); const q = S.q;
    const cuenta = (m) => m.reduce((o, [, v]) => ({ ...o, [v]: (o[v] || 0) + 1 }), {});
    const conPregunta = q && Array.isArray(FASES[f].acciones) || ['relampagoFin', 'dueloFin', 'campanadaFin', 'subitaFin'].includes(f);
    return {
      fase: f, nFase: S.nFase, turno: S.turno, totalTurnos: S.totalTurnos, atacante: S.atacante, puntos: S.puntos, comodines: S.comodines,
      instruccion: FASES[f].instruccion(this, null), progreso: l.length ? { hechos: l.filter((id) => this.hecho(id)).length, total: l.length } : null,
      categorias: this.ctx.contenido.ajustes.nombresCategorias,
      tablero: S.tablero.map(({ sorpresa, vista, ...c }) => ({ ...c, sorpresa: vista ? sorpresa : null })),
      atacables: f === 'elegir' ? atacables(S.tablero, S.atacante) : [],
      votos: f === 'elegir' || f === 'apuesta' ? cuenta(this.deEquipo(S.votos, S.atacante)) : f === 'dueloPrediccion' ? cuenta(Object.entries(S.votos)) : null,
      ataque: S.ataque && { ...S.ataque, nombrePrueba: PRUEBAS[S.ataque.tipo].nombre, explicacion: PRUEBAS[S.ataque.tipo].explicacion, conRobo: PRUEBAS[S.ataque.tipo].conRobo },
      q: conPregunta && q ? {
        texto: q.texto, palabra: q.palabra, opciones: q.opciones, ocultas: q.ocultas, categoria: q.categoria, generacion: q.generacion, nivel: q.nivel, equipo: q.equipo, ids: q.ids,
        ...(q.revelada && { revelada: true, correcta: q.correcta, explicacion: q.explicacion, respondieron: Object.fromEntries(Object.entries(q.respuestas).map(([id, r]) => [id, r.op])) }),
      } : null,
      dicc: f === 'diccEscribir' ? { palabra: S.dicc.palabra.palabra, escritores: S.dicc.escritores } : null,
      linea: ['linea', 'roboLinea'].includes(f) ? { titulo: S.linea.titulo, hechos: S.linea.hechos, equipo: S.linea.equipo } : null,
      duelo: S.duelo && !FASES_FINALES.includes(f) && { reps: S.duelo.reps, nombres: this.nombresDuelo(), ronda: S.duelo.ronda, aciertos: S.duelo.aciertos },
      pista: f === 'pista' ? { n: S.pista.n, tipo: S.pista.x.tipo, pistas: S.pista.x.pistas.slice(0, S.pista.n) } : null,
      relampago: f === 'relampagoFin' ? S.relampago : null,
      resultado: f === 'resultado' ? { ...S.resultado, revelaciones: S.revelaciones } : null,
      final: ['campanada', 'campanadaFin'].includes(f) ? { ronda: S.final.ronda, total: RONDAS_FINAL, ...(f === 'campanadaFin' && { pct: S.final.pct, reparto: S.final.reparto }) } : null,
      recuento: ['recuento', 'podio'].includes(f) ? S.recuento : null, muerte: ['subita', 'subitaFin'].includes(f) ? S.muerte : null,
      ganador: S.ganador, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S, p = this.ctx.jugador(id), f = S.fase;
    if (!p || !EQUIPOS.includes(p.equipo)) return { equipo: null, instruccion: 'Elige equipo para entrar en la partida.', puede: false };
    const puede = this.participantes().includes(id); const e = p.equipo; const activo = this.equipoActivo() === e;
    return {
      equipo: e, puede, hecho: puede && (f === 'elegir' ? id in S.votos : this.hecho(id)), instruccion: FASES[f].instruccion(this, p),
      ataca: S.atacante === e, puntos: Math.round(S.est[id]?.puntos || 0),
      voto: S.votos[id] ?? null, respuesta: S.q?.respuestas[id]?.op ?? null,
      escribe: f === 'diccEscribir' && e === S.dicc.escritores ? { definicion: S.dicc.palabra.definicion, texto: S.dicc.textos[id] ?? null } : null,
      orden: ['linea', 'roboLinea'].includes(f) ? S.linea.ordenes[id] ?? null : null,
      intento: f === 'pista' ? (S.pista.intentos[id]?.paso ? '' : S.pista.intentos[id]?.texto ?? null) : null,
      companero: f === 'dueloPregunta' && !puede ? this.companeroDuelo(e) : null,
      comodines: activo ? COMODINES.map((t) => {
        const v = S.votosComodin[t] || {};
        return { tipo: t, quedan: S.comodines[e][t], bloqueo: this.bloqueo(e, t), votos: this.deEquipo(v, e).length, hacenFalta: Math.floor(this.conectados(e).length / 2) + 1, mio: v[id] ?? null };
      }) : null,
      escudables: f === 'elegir' && activo ? this.escudables(e) : [],
    };
  }
}

export const crear = (ctx) => new Duelo(ctx);
