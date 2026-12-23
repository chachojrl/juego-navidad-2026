// ¿Quién lo dijo?: cada persona responde en secreto y después se adivina de quién es cada respuesta.
// Quién la escribió no sale del servidor hasta la revelación. Cumple el contrato común de juegos.
const EQUIPOS = ['estrellas', 'abetos'];
const NOMBRES = { estrellas: 'Estrellas', abetos: 'Abetos' };
const TEMAS = ['infancia', 'gustos', 'anecdotas', 'navidad', 'imagina'];
const rival = (e) => (e === EQUIPOS[0] ? EQUIPOS[1] : EQUIPOS[0]);
const SEGUNDOS = { votar: 40 };
const LARGO = 90, MAX_OPCIONES = 6, MAX_POR_PERSONA = 5, BONO = 50;
const TRANSICIONES = { inicio: ['secretos'], secretos: ['votar', 'podio'], votar: ['votar', 'revelar', 'podio'], revelar: ['votar', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function validarContenido(c) {
  const ids = new Set(), textos = new Set();
  if (!Array.isArray(c.preguntas)) throw new Error('falta preguntas.json');
  for (const p of c.preguntas) {
    if (!p.id || ids.has(p.id)) throw new Error(`preguntas.json: id vacío o repetido (${p.id})`);
    if (typeof p.texto !== 'string' || !p.texto.trim() || p.texto.length > 90) throw new Error(`${p.id}: "texto" vacío o demasiado largo`);
    if (!TEMAS.includes(p.tema)) throw new Error(`${p.id}: tema desconocido (${p.tema})`);
    if (textos.has(p.texto.toLowerCase())) throw new Error(`${p.id}: pregunta repetida`);
    ids.add(p.id); textos.add(p.texto.toLowerCase());
  }
  for (const t of TEMAS) if (c.preguntas.filter((p) => p.tema === t).length < 10) throw new Error(`hacen falta al menos 10 preguntas de "${t}"`);
}

export class QuienLoDijo {
  #accionesDe = { secretos: ['escribir', 'cambiar'], votar: ['votar'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    this.S = {
      fase: 'inicio', nFase: 0, porPersona: 1, hojas: {}, dadas: [], cola: [], total: 0, n: 0, carta: null, votos: {}, resultado: null,
      nombres: {}, puntos: { estrellas: 0, abetos: 0 }, est: {}, ganador: null, podio: null,
    };
  }
  start() {
    const S = this.S; const rondas = [8, 12, 20, 30].includes(this.ctx.opciones.rondas) ? this.ctx.opciones.rondas : 12; const gente = this.#activos();
    S.total = rondas; S.porPersona = Math.min(MAX_POR_PERSONA, Math.max(1, Math.ceil(rondas / Math.max(1, gente.length))));
    for (const p of gente) this.#darHoja(p.id);
    this.#ir('secretos');
  }
  onAction(id, tipo, datos) {
    const p = this.ctx.jugador(id);
    if (!p) return { error: 'No estás en la partida.' };
    if (!EQUIPOS.includes(p.equipo)) return { error: 'Elige equipo para poder jugar.' };
    if (!this.#accionesDe[this.S.fase]?.includes(tipo)) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    const error = this[`accion_${tipo}`](p, datos || {});
    if (error) return { error };
    this.ctx.cambio();
    return { ok: true };
  }
  onTimeout() {
    if (this.S.fase === 'secretos') this.#empezarVotos();
    else if (this.S.fase === 'votar') this.#revelar();
    else if (this.S.fase === 'revelar') this.#siguiente();
  }
  onPlayerJoin(id) { this.#entra(id); }
  onPlayerReconnect(id) { this.#entra(id); }
  onTeamChange(id) { this.#entra(id); this.#comprobar(); }
  onPlayerLeave() { this.#comprobar(); this.ctx.cambio(); }
  hasPending() { return ['secretos', 'votar'].includes(this.S.fase); }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { puntos: p, est } = this.S; const max = Math.max(p.estrellas, p.abetos);
    const de = (f) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, f(e)]));
    return {
      ganador: this.S.ganador, meritos: { detective: de((e) => e.aciertos), misterio: de((e) => e.posibles - e.descubierto) },
      jugadores: this.#equipados().map((j) => { const gana = max > 0 && p[j.equipo] === max; return { id: j.id, puntos: (est[j.id]?.aciertos || 0) * 50 + (gana ? 150 : 0), gana }; }),
    };
  }

  // ---------- Controles del anfitrión ----------
  getHostControls() {
    const S = this.S; return [S.fase === 'votar' && 'quitar', ['votar', 'revelar'].includes(S.fase) && S.n < S.total && 'acortar'].filter(Boolean);
  }
  onHostAction(id) {
    if (id === 'quitar') { const S = this.S; S.n--; S.total = Math.min(S.total, S.n + S.cola.length); this.#siguiente(); return { ok: true, aviso: 'El anfitrión quita esa respuesta.' }; }
    if (id === 'acortar') { this.S.total = this.S.n; this.ctx.cambio(); return { ok: true, aviso: 'Esta será la última respuesta.' }; }
    return { error: 'Ese control no existe.' };
  }

  // ---------- Acciones ----------
  accion_escribir(p, d) {
    const h = this.S.hojas[p.id]; const i = h ? h.findIndex((x) => !x.texto) : -1;
    if (i < 0) return 'Ya has contestado a todo.';
    if (d.pregunta !== h[i].pregunta) return 'Esa pregunta ya ha pasado.';
    const { limpiarTexto, clave } = this.ctx; const texto = limpiarTexto(d.texto, LARGO);
    if (!clave(texto)) return 'Escribe una respuesta.';
    if (` ${clave(texto)} `.includes(` ${clave(p.nombre)} `)) return 'No pongas tu nombre, que te descubren.';
    h[i].texto = texto; this.S.nombres[p.id] = p.nombre; this.#comprobar();
    return undefined;
  }
  accion_cambiar(p, d) {
    const h = this.S.hojas[p.id]; const i = h ? h.findIndex((x) => !x.texto) : -1;
    if (i < 0) return 'Ya has contestado a todo.';
    if (d.pregunta !== h[i].pregunta) return 'Esa pregunta ya ha pasado.';
    h[i].pregunta = this.#pregunta(p.id); return undefined;
  }
  accion_votar(p, d) {
    const S = this.S;
    if (p.id === S.carta.autor) return 'Es tu respuesta: tú disimula.';
    if (d.n !== S.nFase) return 'Esa respuesta ya ha pasado.';
    if (typeof d.valor !== 'string' || !S.carta.opciones.includes(d.valor)) return 'Esa persona no está entre las opciones.';
    if (d.valor === p.id) return 'Tú sabes que no has sido.';
    S.votos[p.id] = d.valor; this.#comprobar(); return undefined;
  }

  // ---------- Interior ----------
  #equipados() { return this.ctx.jugadores().filter((p) => EQUIPOS.includes(p.equipo)); }
  #activos() { return this.#equipados().filter((p) => p.conectado); }
  #nombre(id) { return this.ctx.jugador(id)?.nombre || this.S.nombres[id] || 'Alguien'; }
  #est(id) { return (this.S.est[id] ??= { aciertos: 0, votos: 0, descubierto: 0, posibles: 0, cartas: 0 }); }
  #ir(fase) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++;
    const s = { secretos: 30 + 45 * S.porPersona, revelar: [20, 40].includes(this.ctx.opciones.historia) ? this.ctx.opciones.historia : 0, ...SEGUNDOS }[fase] || 0;
    if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo(); // sin reloj, la historia dura lo que diga el anfitrión
    this.ctx.cambio();
  }
  /** Primero lo que nadie de esta partida tiene; después, lo que hace más tiempo que salió. */
  #pregunta(id) {
    const S = this.S, { memoria, historial, contenido, opciones, azar } = this.ctx; const usadas = (memoria.usadas ??= []), vistas = (historial.vistas ??= []);
    const temas = Array.isArray(opciones.temas) && opciones.temas.length ? opciones.temas : TEMAS; const mias = (S.hojas[id] || []).map((x) => x.pregunta);
    const peso = (p) => (mias.includes(p.id) ? 1e9 : 0) + (S.dadas.lastIndexOf(p.id) + 1) * 1e6 + (usadas.includes(p.id) ? 1e4 : 0) + vistas.indexOf(p.id);
    const p = barajar(contenido.preguntas.filter((x) => temas.includes(x.tema)), azar).sort((a, b) => peso(a) - peso(b))[0];
    S.dadas.push(p.id); if (!usadas.includes(p.id)) usadas.push(p.id);
    const i = vistas.indexOf(p.id); if (i >= 0) vistas.splice(i, 1); vistas.push(p.id);
    return p.id;
  }
  #texto(id) { return this.ctx.contenido.preguntas.find((p) => p.id === id)?.texto || '¿Qué quieres contar de ti?'; }
  #darHoja(id) { const h = (this.S.hojas[id] = []); for (let i = 0; i < this.S.porPersona; i++) h.push({ pregunta: this.#pregunta(id), texto: null }); }
  #entra(id) {
    const p = this.ctx.jugador(id); if (this.S.fase === 'secretos' && p && EQUIPOS.includes(p.equipo) && !this.S.hojas[id]) this.#darHoja(id);
    this.ctx.cambio();
  }
  #votantes() { const S = this.S; return this.#activos().filter((p) => p.id !== S.carta.autor); }
  /** Cierra la fase en cuanto no falta nadie. */
  #comprobar() {
    const S = this.S;
    if (S.fase === 'secretos') { const l = this.#activos(); if (l.length && l.every((p) => S.hojas[p.id]?.every((x) => x.texto))) this.#empezarVotos(); }
    else if (S.fase === 'votar') { const l = this.#votantes(); if (l.length && l.every((p) => S.votos[p.id])) this.#revelar(); }
  }
  #empezarVotos() {
    const S = this.S, { azar } = this.ctx; const hojas = barajar(Object.entries(S.hojas), azar).map(([autor, h]) => barajar(h.filter((x) => x.texto), azar).map((x) => ({ autor, ...x })));
    // Por vueltas, una respuesta de cada persona: salen todos antes de que alguien repita.
    for (let v = 0; v < S.porPersona; v++) {
      const vuelta = barajar(hojas.map((h) => h[v]).filter(Boolean), azar);
      if (vuelta.length > 1 && vuelta[0].autor === S.cola.at(-1)?.autor) vuelta.push(vuelta.shift());
      S.cola.push(...vuelta);
    }
    S.hojas = {}; S.total = Math.min(S.total, S.cola.length); this.#siguiente();
  }
  #siguiente() {
    const S = this.S; S.votos = {}; S.resultado = null; let c = null;
    if (S.n < S.total) do c = S.cola.shift(); while (c && !this.ctx.jugador(c.autor)); // quien se fue de la sala ya no juega
    if (!c) { S.carta = null; this.#acabar(); return; }
    S.n++; const otros = barajar(this.#equipados().filter((p) => p.id !== c.autor), this.ctx.azar).sort((a, b) => b.conectado - a.conectado).slice(0, MAX_OPCIONES - 1).map((p) => p.id);
    for (const id of [c.autor, ...otros]) S.nombres[id] = this.#nombre(id);
    S.carta = { ...c, opciones: barajar([c.autor, ...otros], this.ctx.azar) }; this.#ir('votar');
  }
  #revelar() {
    const S = this.S, { autor } = S.carta; const deAutor = this.ctx.jugador(autor)?.equipo; const r = { puntos: {}, bono: null, aciertan: [], votos: 0 };
    const votan = this.#equipados().filter((p) => p.id !== autor && (p.conectado || S.votos[p.id])); const a = this.#est(autor); a.cartas++;
    for (const p of votan) {
      const e = this.#est(p.id), bien = S.votos[p.id] === autor; a.posibles++;
      if (S.votos[p.id]) { e.votos++; r.votos++; } if (bien) { e.aciertos++; a.descubierto++; r.aciertan.push(p.id); }
    }
    for (const q of EQUIPOS) { const l = votan.filter((p) => p.equipo === q); r.puntos[q] = l.length ? Math.round((10 * l.filter((p) => r.aciertan.includes(p.id)).length) / l.length) * 10 : 0; }
    const contrarios = votan.filter((p) => p.equipo === rival(deAutor));
    if (deAutor && contrarios.some((p) => S.votos[p.id]) && !contrarios.some((p) => r.aciertan.includes(p.id))) { r.bono = deAutor; r.puntos[deAutor] += BONO; }
    for (const q of EQUIPOS) S.puntos[q] += r.puntos[q];
    S.resultado = r; this.ctx.efecto({ tipo: 'revelar', acierto: r.aciertan.length > 0 }); this.#ir('revelar');
  }
  #acabar() {
    const S = this.S, { estrellas: a, abetos: b } = S.puntos; S.ganador = a === b ? null : a > b ? 'estrellas' : 'abetos';
    const gente = this.#equipados().map((p) => ({ id: p.id, nombre: p.nombre, equipo: p.equipo, ...this.#est(p.id) })).sort((x, y) => y.aciertos - x.aciertos);
    const mejores = (l, f) => { if (!l.length) return []; const m = Math.max(...l.map(f)); return l.filter((g) => f(g) === m); }; const autores = gente.filter((g) => g.posibles); const parte = (g) => g.descubierto / g.posibles;
    const libro = mejores(autores.filter((g) => g.descubierto), parte); const misterio = mejores(autores, (g) => -parte(g));
    S.podio = { gente, detective: mejores(gente.filter((g) => g.aciertos), (g) => g.aciertos), libro, misterio: misterio.some((g) => libro.includes(g)) ? [] : misterio };
    this.#ir('podio'); this.ctx.efecto({ tipo: 'final', equipo: S.ganador }); this.ctx.terminar();
  }

  // ---------- Vistas: el autor nunca va en el estado antes de la revelación ----------
  #instruccion(papel) {
    const S = this.S;
    switch (S.fase) {
      case 'secretos': return papel ? 'Contesta la verdad, pero sin que se note que eres tú.' : 'Cada uno contesta en secreto en su móvil.';
      case 'votar': return papel === 'autor' ? 'Esta es tuya. ¡Disimula!' : '¿Quién lo dijo?';
      case 'revelar': return papel === 'autor' ? 'Te toca contar la historia.' : `¡Fue ${this.#nombre(S.carta.autor)}! Que cuente la historia.`;
      case 'podio': return S.ganador ? `¡Gana el equipo ${NOMBRES[S.ganador]}!` : '¡Empate! Ganáis los dos equipos.';
      default: return '';
    }
  }
  getPublicState() {
    const S = this.S, c = S.carta, r = S.resultado; const listos = S.fase === 'secretos' ? this.#activos() : S.fase === 'votar' ? this.#votantes() : null;
    return {
      fase: S.fase, nFase: S.nFase, continuar: S.fase !== 'revelar' ? null : S.n < S.total ? 'Siguiente respuesta' : 'Ver el resultado', instruccion: this.#instruccion(null), n: S.n, total: S.total, puntos: S.puntos,
      progreso: listos && { hechos: listos.filter((p) => (S.fase === 'votar' ? S.votos[p.id] : S.hojas[p.id]?.every((x) => x.texto))).length, total: listos.length },
      carta: c && { pregunta: this.#texto(c.pregunta), texto: c.texto, opciones: c.opciones.map((id) => ({ id, nombre: this.#nombre(id) })) },
      resultado: r && { autor: { id: c.autor, nombre: this.#nombre(c.autor), equipo: this.ctx.jugador(c.autor)?.equipo || null }, puntos: r.puntos, bono: r.bono, aciertan: r.aciertan.map((id) => this.#nombre(id)), recuento: c.opciones.map((id) => Object.values(S.votos).filter((v) => v === id).length) },
      ultima: S.fase === 'revelar' && S.n >= S.total, ganador: S.ganador, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S, p = this.ctx.jugador(id);
    if (!p || !EQUIPOS.includes(p.equipo)) return { equipo: null, puede: false, instruccion: 'Elige equipo para entrar en la partida.' };
    const papel = S.carta?.autor === id ? 'autor' : 'todos'; const h = S.fase === 'secretos' ? S.hojas[id] : null; const i = h ? h.findIndex((x) => !x.texto) : -1;
    return {
      equipo: p.equipo, papel, instruccion: this.#instruccion(papel), aciertos: S.est[id]?.aciertos || 0,
      puede: S.fase === 'secretos' ? i >= 0 : S.fase === 'votar' && papel !== 'autor', hecho: S.fase === 'votar' && !!S.votos[id], voto: S.votos[id] || null,
      hoja: h && { van: i < 0 ? h.length : i, de: h.length, pregunta: i < 0 ? null : { id: h[i].pregunta, texto: this.#texto(h[i].pregunta) } },
    };
  }
}
export const crear = (ctx) => new QuienLoDijo(ctx);
