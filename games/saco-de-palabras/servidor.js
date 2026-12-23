// El saco de palabras: tres rondas, con palabras nuevas en cada una o con las mismas. La adivinanza ocurre en voz alta;
// el servidor reparte tarjetas, lleva el reloj y cuenta los puntos. Cumple el contrato común de juegos.
const EQUIPOS = ['estrellas', 'abetos'];
const NOMBRES = { estrellas: 'Estrellas', abetos: 'Abetos' };
const rival = (e) => (e === EQUIPOS[0] ? EQUIPOS[1] : EQUIPOS[0]);
export const RONDAS = [
  { nombre: 'Con frases', regla: 'Di lo que quieras menos la palabra, una parte de ella o su traducción.' },
  { nombre: 'Una sola palabra', regla: 'Solo puedes decir una palabra por tarjeta.' },
  { nombre: 'Mímica', regla: 'Solo gestos: sin hablar ni hacer ruidos.' },
];
const MAX_TURNOS_RONDA = 16; // si el saco no se vacía, la ronda acaba igualmente
const LARGO = 32;
const MIMABLES = ['acciones', 'animales', 'oficios', 'casa', 'deportes', 'personajes', 'navidad']; // lo que mejor se hace con gestos
const TRANSICIONES = {
  inicio: ['escribir', 'ronda'], escribir: ['ronda'], ronda: ['preparar'], preparar: ['turno'], turno: ['finTurno'],
  finTurno: ['preparar', 'ronda', 'podio'], podio: [],
};
const TARDE = Symbol('tarjeta anterior'); // toque sobre una tarjeta que ya ha cambiado: se ignora sin molestar
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Al estrenar el historial, aprovecha lo que recuerdan las salas guardadas. */
export function heredar(memoria, historial) {
  const v = (historial.vistas ??= []);
  for (const id of memoria?.usadas || []) if (!v.includes(id)) v.push(id);
}
export function validarContenido(c) {
  const l = c.palabras; const ids = new Set(), textos = new Set();
  if (!Array.isArray(l) || l.length < 42) throw new Error('palabras.json necesita al menos 42 palabras');
  for (const p of l) {
    if (!p.id || ids.has(p.id)) throw new Error(`palabras.json: id vacío o repetido (${p.id})`);
    if (typeof p.texto !== 'string' || !p.texto.trim() || p.texto.length > LARGO) throw new Error(`${p.id}: "texto" vacío o demasiado largo`);
    if (textos.has(p.texto.toLowerCase())) throw new Error(`${p.id}: palabra repetida (${p.texto})`);
    ids.add(p.id); textos.add(p.texto.toLowerCase());
  }
}

export class Saco {
  #accionesDe = { escribir: ['escribir'], preparar: ['listo'], turno: ['acertada', 'pasar', 'deshacer', 'falta'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    const o = this.ctx.opciones;
    this.S = {
      fase: 'inicio', nFase: 0, distintas: o.reparto !== 'mismas', ronda: 0, totalRondas: RONDAS.length, segundos: [30, 45, 60].includes(o.segundos) ? o.segundos : 45,
      cartas: [], saco: [], escritas: {}, porPersona: 0, equipo: EQUIPOS[Math.floor(this.ctx.azar() * 2)], turnosRonda: 0,
      actor: null, veces: {}, turno: null, puntos: { estrellas: 0, abetos: 0 }, porRonda: [], est: {}, dificultad: {}, ganador: null, podio: null,
    };
  }
  start() {
    const modo = this.ctx.opciones.palabras;
    if (modo !== 'mezcla' && modo !== 'propias') return this.#llenarSaco();
    const todas = this.total * (this.S.distintas ? RONDAS.length : 1); const quieren = modo === 'mezcla' ? todas / 2 : todas;
    this.S.porPersona = Math.min(6, Math.max(1, Math.ceil(quieren / Math.max(1, this.#activos().length))));
    return this.#ir('escribir');
  }
  onAction(id, tipo, datos) {
    const p = this.ctx.jugador(id);
    if (!p) return { error: 'No estás en la partida.' };
    if (!EQUIPOS.includes(p.equipo)) return { error: 'Elige equipo para poder jugar.' };
    if (!this.#accionesDe[this.S.fase]?.includes(tipo)) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    const error = this[`accion_${tipo}`](p, datos || {});
    if (error === TARDE) return { ok: true };
    if (error) return { error };
    this.ctx.cambio();
    return { ok: true };
  }
  onTimeout() {
    switch (this.S.fase) {
      case 'escribir': this.#llenarSaco(); break;
      case 'ronda': this.#preparar(); break;
      case 'preparar': this.#empezarTurno(); break;
      case 'turno': this.#cerrarTurno(); break;
      case 'finTurno': this.#seguir(); break;
      default:
    }
  }
  onPlayerJoin() { this.ctx.cambio(); }
  onPlayerReconnect() { this.ctx.cambio(); }
  onPlayerLeave(id) { this.#falta(id); }
  onTeamChange(id) { if (this.S.turno) delete this.S.turno.faltas[id]; this.#falta(id); }
  hasPending() { return ['escribir', 'preparar', 'turno'].includes(this.S.fase); }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { puntos: p, est } = this.S; const max = Math.max(p.estrellas, p.abetos);
    const de = (k) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e[k]]));
    return {
      ganador: this.S.ganador, meritos: { explicador: de('aciertos'), racha: de('mejor') },
      jugadores: this.ctx.jugadores().filter((j) => EQUIPOS.includes(j.equipo)).map((j) => ({ id: j.id, puntos: (est[j.id]?.aciertos || 0) * 40 + p[j.equipo] * 10, gana: max > 0 && p[j.equipo] === max })),
    };
  }

  // ---------- Controles del anfitrión ----------
  getHostControls() {
    const S = this.S; if (S.fase === 'podio') return [];
    return [S.fase === 'turno' && this.#deRonda().length > 6 && 'quitar', S.fase === 'preparar' && this.#conectados(S.equipo).length > 1 && 'relevo',
      S.segundos < 90 && 'calma', S.segundos > 30 && 'prisa', S.fase !== 'escribir' && S.ronda + 1 < S.totalRondas && 'acortar'].filter(Boolean);
  }
  onHostAction(id) {
    const S = this.S;
    switch (id) {
      case 'quitar': {
        const n = S.saco.shift(); S.cartas[n].fuera = true; S.turno.n++; S.turno.faltas = {};
        if (!S.saco.length) this.#cerrarTurno(); else this.ctx.cambio();
        return { ok: true, aviso: 'El anfitrión quita una palabra del saco.' };
      }
      case 'relevo': this.#elegirActor(S.actor); this.ctx.cambio(); return { ok: true, aviso: `Ahora explica ${this.#nombre(S.actor)}.` };
      case 'calma': S.segundos += 15; this.ctx.cambio(); return { ok: true, aviso: `Los próximos turnos durarán ${S.segundos} segundos.` };
      case 'prisa': S.segundos -= 15; this.ctx.cambio(); return { ok: true, aviso: `Los próximos turnos durarán ${S.segundos} segundos.` };
      case 'acortar': S.totalRondas = S.ronda + 1; this.ctx.cambio(); return { ok: true, aviso: 'Esta será la última ronda.' };
      default: return { error: 'Ese control no existe.' };
    }
  }

  // ---------- Acciones ----------
  accion_escribir(p, d) {
    const S = this.S; if (S.escritas[p.id]) return 'Ya has enviado tus palabras.';
    if (!Array.isArray(d.palabras) || d.palabras.length > S.porPersona) return 'Esa lista no vale.';
    const vistas = new Set(); const buenas = [];
    for (const x of d.palabras) { const t = this.ctx.limpiarTexto(x, LARGO); const k = this.ctx.clave(t); if (k.length > 1 && !vistas.has(k)) { vistas.add(k); buenas.push(t); } }
    if (!buenas.length) return 'Escribe al menos una palabra.';
    S.escritas[p.id] = buenas; this.#comprobarEscritura();
    return undefined;
  }
  accion_listo(p) { if (p.id !== this.S.actor) return 'Ahora explica otra persona.'; this.#empezarTurno(); return undefined; }
  /** Quien explica manda el número de tarjeta: así un doble toque no cuenta dos veces. */
  #esDelActor(p, d) {
    if (p.id !== this.S.actor) return 'Solo puede tocar eso quien explica.';
    return this.#tarjeta(d);
  }
  #tarjeta(d) { const { n } = this.S.turno; return d.n === n ? null : Number.isInteger(d.n) && d.n > 0 && d.n < n ? TARDE : 'Esa tarjeta no vale.'; }
  accion_acertada(p, d) {
    const no = this.#esDelActor(p, d); if (no) return no;
    const S = this.S, t = S.turno; const n = S.saco.shift();
    t.aciertos.push(n); t.n++; t.faltas = {};
    this.ctx.efecto({ tipo: 'acierto', equipo: S.equipo });
    if (!S.saco.length) this.#cerrarTurno();
    return undefined;
  }
  accion_pasar(p, d) {
    const no = this.#esDelActor(p, d); if (no) return no;
    const S = this.S; if (S.saco.length < 2) return 'Es la última del saco: no se puede pasar.';
    this.#alFondo(); return undefined;
  }
  accion_deshacer(p, d) {
    const no = this.#esDelActor(p, d); if (no) return no;
    const t = this.S.turno; if (!t.aciertos.length) return 'No hay nada que deshacer.';
    this.S.saco.unshift(t.aciertos.pop()); t.n++; t.faltas = {}; return undefined;
  }
  accion_falta(p, d) {
    const S = this.S, t = S.turno;
    if (p.equipo === S.equipo) return 'Las faltas las pita el otro equipo.';
    const no = this.#tarjeta(d); if (no) return no;
    if (t.faltas[p.id]) delete t.faltas[p.id]; else t.faltas[p.id] = true;
    this.#comprobarFalta(); return undefined;
  }

  // ---------- Interior ----------
  get total() { return [12, 18, 30, 42].includes(this.ctx.opciones.cartas) ? this.ctx.opciones.cartas : 18; }
  #activos() { return this.ctx.jugadores().filter((p) => p.conectado && EQUIPOS.includes(p.equipo)); }
  #conectados(e) { return this.#activos().filter((p) => p.equipo === e); }
  #nombre(id) { return this.ctx.jugador(id)?.nombre || 'Nadie'; }
  #est(id) { return (this.S.est[id] ??= { aciertos: 0, turnos: 0, mejor: 0 }); }
  #ir(fase) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++;
    // Solo hay reloj al escribir y al explicar. Entre turnos se espera al anfitrión y, en «preparar», a que quien explica esté listo.
    const s = { escribir: 40 + 20 * S.porPersona, turno: S.segundos }[fase]; if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo();
    this.ctx.cambio();
  }
  /** Alguien ya no puede seguir con lo que hacía: se ha ido o ha cambiado de equipo. */
  #falta(id) {
    const S = this.S;
    if (S.fase === 'escribir') this.#comprobarEscritura();
    if (id === S.actor && this.ctx.jugador(id)?.equipo === S.equipo && this.ctx.jugador(id).conectado) { this.ctx.cambio(); return; }
    if (S.fase === 'preparar' && id === S.actor) this.#elegirActor(id);
    else if (S.fase === 'turno' && id === S.actor) this.#cerrarTurno();
    else if (S.fase === 'turno') this.#comprobarFalta();
    this.ctx.cambio();
  }
  #comprobarEscritura() { const l = this.#activos(); if (l.length && l.every((p) => this.S.escritas[p.id])) this.#llenarSaco(); }
  #comprobarFalta() {
    const S = this.S; const rivales = this.#conectados(rival(S.equipo)); const votos = rivales.filter((p) => S.turno.faltas[p.id]).length;
    if (!rivales.length || votos * 2 <= rivales.length) return;
    S.turno.pitadas++; this.ctx.efecto({ tipo: 'falta', equipo: S.equipo }); this.#alFondo();
  }
  /** La tarjeta actual vuelve al saco, detrás de las demás. */
  #alFondo() {
    const S = this.S, t = S.turno; const n = S.saco.shift();
    S.saco.push(n); S.dificultad[n] = (S.dificultad[n] || 0) + 1; t.n++; t.pasadas++; t.faltas = {};
  }
  /** Mete en el saco lo que ha escrito la gente y arranca. */
  #llenarSaco() {
    const S = this.S, { azar, clave } = this.ctx; const claves = new Set(); const rondas = S.distintas ? RONDAS.length : 1;
    // Por turnos, una de cada persona, para que nadie se quede fuera.
    const listas = barajar(Object.entries(S.escritas), azar); const max = Math.max(0, ...listas.map(([, l]) => l.length));
    for (let i = 0; i < max; i++) for (const [autor, l] of listas) {
      const k = l[i] && clave(l[i]); if (!k || claves.has(k) || S.cartas.length >= this.total * rondas) continue;
      claves.add(k); S.cartas.push({ texto: l[i], autor, ronda: S.cartas.length % rondas });
    }
    S.escritas = {}; this.#empezarRonda();
  }
  /** Completa la ronda con palabras del juego. Se cogen al empezar cada ronda: si la partida se acorta, no se gastan. */
  #completar() {
    const S = this.S, { azar, clave, memoria, historial } = this.ctx; const claves = new Set(S.cartas.map((c) => clave(c.texto)));
    const usadas = (memoria.usadas ??= []); const vistas = (historial.vistas ??= []); const mimica = S.distintas && S.ronda === 2;
    // Nuevas primero (en mímica, las que se prestan a ello); después, las que hace más tiempo que salieron.
    const cuando = (p) => { const i = vistas.indexOf(p.id); return (usadas.includes(p.id) ? 1e6 : 0) + (i < 0 && mimica && !MIMABLES.includes(p.categoria) ? -0.5 : i); };
    let faltan = this.total - this.#deRonda().length;
    for (const [p] of barajar(this.ctx.contenido.palabras, azar).map((x) => [x, cuando(x)]).sort((a, b) => a[1] - b[1])) {
      if (faltan <= 0) break;
      const k = clave(p.texto); if (claves.has(k)) continue;
      claves.add(k); faltan--; S.cartas.push({ texto: p.texto, autor: null, ronda: S.ronda });
      if (!usadas.includes(p.id)) usadas.push(p.id);
      const i = vistas.indexOf(p.id); if (i >= 0) vistas.splice(i, 1); vistas.push(p.id);
    }
  }
  /** Tarjetas en juego esta ronda: las suyas o, si se repiten, todas. */
  #deRonda() { const S = this.S; return S.cartas.map((_, i) => i).filter((i) => !S.cartas[i].fuera && (!S.distintas || S.cartas[i].ronda === S.ronda)); }
  #empezarRonda() {
    const S = this.S; if (S.distintas || !S.ronda) this.#completar(); S.saco = barajar(this.#deRonda(), this.ctx.azar);
    S.turnosRonda = 0; S.turno = null; S.porRonda[S.ronda] = { estrellas: 0, abetos: 0 }; this.#ir('ronda');
  }
  /** Le toca a quien menos veces haya explicado. */
  #elegirActor(menos = null) {
    const S = this.S; let l = this.#conectados(S.equipo); if (l.length > 1) l = l.filter((p) => p.id !== menos);
    if (!l.length) l = this.ctx.jugadores().filter((p) => p.equipo === S.equipo);
    const min = Math.min(...l.map((p) => S.veces[p.id] || 0));
    S.actor = barajar(l.filter((p) => (S.veces[p.id] || 0) === min), this.ctx.azar)[0]?.id ?? null;
  }
  #preparar() {
    const S = this.S; if (!this.#conectados(S.equipo).length && this.#conectados(rival(S.equipo)).length) S.equipo = rival(S.equipo);
    S.turno = null; this.#elegirActor(); this.#ir('preparar');
  }
  #empezarTurno() {
    const S = this.S; if (S.actor) S.veces[S.actor] = (S.veces[S.actor] || 0) + 1;
    S.turnosRonda++; S.turno = { n: 1, aciertos: [], pasadas: 0, pitadas: 0, faltas: {} }; this.#ir('turno');
  }
  #cerrarTurno() {
    const S = this.S, n = S.turno.aciertos.length; S.turno.faltas = {};
    S.puntos[S.equipo] += n; S.porRonda[S.ronda][S.equipo] += n;
    if (S.actor) { const e = this.#est(S.actor); e.aciertos += n; e.turnos++; e.mejor = Math.max(e.mejor, n); }
    if (S.saco.length) S.dificultad[S.saco[0]] = (S.dificultad[S.saco[0]] || 0) + 1;
    S.saco = barajar(S.saco, this.ctx.azar); this.ctx.efecto({ tipo: 'fin-turno', equipo: S.equipo, puntos: n }); this.#ir('finTurno');
  }
  get finDeRonda() { return !this.S.saco.length || this.S.turnosRonda >= MAX_TURNOS_RONDA; }
  #seguir() {
    const S = this.S; S.equipo = rival(S.equipo);
    if (!this.finDeRonda) return this.#preparar();
    if (S.ronda + 1 >= S.totalRondas) return this.#acabar();
    S.ronda++; return this.#empezarRonda();
  }
  #acabar() {
    const S = this.S, { estrellas: a, abetos: b } = S.puntos; S.ganador = a === b ? null : a > b ? 'estrellas' : 'abetos';
    const gente = this.ctx.jugadores().filter((p) => EQUIPOS.includes(p.equipo)).map((p) => ({ id: p.id, nombre: p.nombre, equipo: p.equipo, ...this.#est(p.id) })).sort((x, y) => y.aciertos - x.aciertos || y.mejor - x.mejor);
    const mayor = (f) => { const m = Math.max(0, ...gente.map(f)); return m ? gente.filter((g) => f(g) === m) : []; };
    const [dificil] = Object.entries(S.dificultad).filter(([i]) => !S.cartas[i].fuera).sort((x, y) => y[1] - x[1]);
    S.podio = { gente, explicador: mayor((g) => g.aciertos), racha: mayor((g) => g.mejor), dificil: dificil ? S.cartas[dificil[0]].texto : null, porRonda: S.porRonda };
    this.#ir('podio'); this.ctx.efecto({ tipo: 'final', equipo: S.ganador }); this.ctx.terminar();
  }

  // ---------- Vistas: la tarjeta actual nunca va en el estado público ----------
  #instruccion(papel) {
    const S = this.S, quien = this.#nombre(S.actor), los = NOMBRES[S.equipo];
    switch (S.fase) {
      case 'escribir': return papel ? 'Escribe palabras, personas o cosas que conozca toda la familia.' : 'Cada uno escribe sus palabras en el móvil. ¡Que no las vea nadie!';
      case 'ronda': return `Ronda ${S.ronda + 1} de ${S.totalRondas}: ${RONDAS[S.ronda].nombre}.`;
      case 'preparar': return papel === 'actor' ? 'Te toca explicar. Ponte donde te vea tu equipo.' : papel === 'equipo' ? `Mirad a ${quien}: vais a adivinar vosotros.` : `Le toca a ${quien}, de ${los}.`;
      case 'turno': return papel === 'actor' ? RONDAS[S.ronda].regla : papel === 'equipo' ? `¡Adivinad en voz alta lo que explica ${quien}!` : papel === 'rival' ? `Vigilad a ${quien} y no digáis la palabra.` : `Explica ${quien}. Adivina el equipo ${los}.`;
      case 'finTurno': { const n = S.turno.aciertos.length; return `${los}: ${n} ${n === 1 ? 'palabra acertada' : 'palabras acertadas'}.${this.finDeRonda ? ' Fin de la ronda.' : ''}`; }
      case 'podio': return S.ganador ? `¡Gana el equipo ${NOMBRES[S.ganador]}!` : '¡Empate! Ganáis los dos equipos.';
      default: return '';
    }
  }
  /** Texto del botón con el que el anfitrión da paso. */
  #continuar() {
    const S = this.S; if (S.fase === 'ronda') return 'Empezar la ronda'; if (S.fase !== 'finTurno') return null;
    return !this.finDeRonda ? `Pasar el turno a ${NOMBRES[rival(S.equipo)]}` : S.ronda + 1 >= S.totalRondas ? 'Ver el resultado' : 'Siguiente ronda';
  }
  getPublicState() {
    const S = this.S, t = S.turno; const activos = S.fase === 'escribir' ? this.#activos() : [];
    return {
      fase: S.fase, nFase: S.nFase, sinReloj: S.fase === 'preparar', continuar: this.#continuar(), instruccion: this.#instruccion(null), ronda: S.ronda, totalRondas: S.totalRondas, regla: RONDAS[S.ronda], reglas: RONDAS,
      equipo: ['preparar', 'turno', 'finTurno'].includes(S.fase) ? S.equipo : null, actor: ['preparar', 'turno', 'finTurno'].includes(S.fase) ? { id: S.actor, nombre: this.#nombre(S.actor) } : null,
      puntos: S.fase === 'turno' ? { ...S.puntos, [S.equipo]: S.puntos[S.equipo] + t.aciertos.length } : S.puntos, porRonda: S.porRonda, segundos: S.segundos,
      quedan: S.saco.length, total: this.#deRonda().length, distintas: !!S.distintas, progreso: activos.length ? { hechos: activos.filter((p) => S.escritas[p.id]).length, total: activos.length } : null,
      turno: t && ['turno', 'finTurno'].includes(S.fase) ? { aciertos: t.aciertos.map((i) => S.cartas[i].texto), pasadas: t.pasadas, pitadas: t.pitadas, faltas: Object.keys(t.faltas).length } : null,
      finDeRonda: S.fase === 'finTurno' && this.finDeRonda, ganador: S.ganador, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S, p = this.ctx.jugador(id);
    if (!p || !EQUIPOS.includes(p.equipo)) return { equipo: null, puede: false, instruccion: 'Elige equipo para entrar en la partida.' };
    const papel = !['preparar', 'turno', 'finTurno'].includes(S.fase) ? 'todos' : id === S.actor ? 'actor' : p.equipo === S.equipo ? 'equipo' : 'rival'; const t = S.turno;
    const ve = S.fase === 'turno' && (papel === 'actor' || papel === 'rival');
    return {
      equipo: p.equipo, papel, instruccion: this.#instruccion(papel), explicadas: S.est[id]?.aciertos || 0,
      puede: S.fase === 'escribir' ? !S.escritas[id] : (S.fase === 'preparar' || S.fase === 'turno') && papel === 'actor', hecho: false,
      carta: ve ? { n: t.n, texto: S.cartas[S.saco[0]].texto } : null, ultima: ve && S.saco.length < 2,
      falta: S.fase === 'turno' && papel === 'rival' ? { mia: !!t.faltas[id], votos: Object.keys(t.faltas).length, hacenFalta: Math.floor(this.#conectados(p.equipo).length / 2) + 1 } : null,
      escribe: S.fase === 'escribir' ? { cuantas: S.porPersona, mias: S.escritas[id] || null } : null,
    };
  }
}
export const crear = (ctx) => new Saco(ctx);
