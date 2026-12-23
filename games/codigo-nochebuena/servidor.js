// Código Nochebuena: 25 palabras, dos capitanes que ven la clave y dos equipos que la descubren con pistas.
// La clave solo se envía al capitán de cada equipo. Cumple el contrato común de juegos.
const EQUIPOS = ['estrellas', 'abetos'];
const NOMBRES = { estrellas: 'Estrellas', abetos: 'Abetos' };
const rival = (e) => (e === EQUIPOS[0] ? EQUIPOS[1] : EQUIPOS[0]);
const CASILLAS = 25, PRIMERO = 9, SEGUNDO = 8, NADIE = 7, LARGO = 20, MAX_TURNOS = 30;
const TRANSICIONES = { inicio: ['capitanes'], capitanes: ['pista'], pista: ['pista', 'adivinar', 'finTablero'], adivinar: ['finTurno', 'finTablero'], finTurno: ['pista'], finTablero: ['capitanes', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function validarContenido(c) {
  const l = c.palabras; const ids = new Set(), textos = new Set();
  if (!Array.isArray(l) || l.length < 75) throw new Error('palabras.json necesita al menos 75 palabras');
  for (const p of l) {
    if (!p.id || ids.has(p.id)) throw new Error(`palabras.json: id vacío o repetido (${p.id})`);
    if (typeof p.texto !== 'string' || !/^\S{1,12}$/.test(p.texto)) throw new Error(`${p.id}: "texto" debe ser una sola palabra de 12 letras como mucho`);
    if (textos.has(p.texto.toLowerCase())) throw new Error(`${p.id}: palabra repetida (${p.texto})`);
    ids.add(p.id); textos.add(p.texto.toLowerCase());
  }
}

export class Codigo {
  #accionesDe = { capitanes: ['capitan'], pista: ['pista'], adivinar: ['votar'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    const o = this.ctx.opciones;
    this.S = {
      fase: 'inicio', nFase: 0, n: 0, segundos: [60, 120, 180].includes(o.segundos) ? o.segundos : 120, maxTableros: o.tableros === 3 ? 3 : 1, tablero: 0,
      casillas: [], capitan: { estrellas: null, abetos: null }, saben: {}, veces: {}, equipo: null, empieza: EQUIPOS[Math.floor(this.ctx.azar() * 2)], turnos: 0,
      pista: null, pistas: [], votos: {}, quedanIntentos: 0, ultima: null, fin: null,
      ganados: { estrellas: 0, abetos: 0 }, palabras: { estrellas: 0, abetos: 0 }, est: {}, ganador: null, podio: null,
    };
  }
  start() { this.#nuevoTablero(); }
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
    const S = this.S;
    if (S.fase === 'capitanes') this.#repartir();
    else if (S.fase === 'pista') this.#cerrarTurno({ tipo: 'salto', equipo: S.equipo }); // sin reloj: solo si el anfitrión salta
    else if (S.fase === 'finTurno') this.#pasarTurno();
    else if (S.fase === 'adivinar') this.#cerrarTurno({ tipo: 'tiempo', equipo: S.equipo });
    else if (S.fase === 'finTablero') { if (this.#ultimoTablero()) this.#acabar(); else this.#nuevoTablero(); }
  }
  onPlayerJoin() { this.ctx.cambio(); }
  onPlayerReconnect() { this.ctx.cambio(); }
  onPlayerLeave(id) { this.#falta(id); }
  onTeamChange(id) { delete this.S.votos[id]; this.#falta(id); }
  hasPending() { return ['capitanes', 'pista', 'adivinar'].includes(this.S.fase); }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const S = this.S;
    return { ganador: S.ganador, meritos: { capitan: Object.fromEntries(Object.entries(S.est).map(([id, x]) => [id, x.pistas])) }, jugadores: this.ctx.jugadores().filter((j) => EQUIPOS.includes(j.equipo)).map((j) => { const gana = j.equipo === S.ganador; return { id: j.id, puntos: S.palabras[j.equipo] * 25 + (gana ? 250 : 0), gana }; }) };
  }

  // ---------- Controles del anfitrión ----------
  getHostControls() {
    const S = this.S; if (['finTablero', 'podio', 'inicio'].includes(S.fase)) return [];
    return [S.fase === 'adivinar' && !S.pista.usada && 'anular', ['pista', 'adivinar'].includes(S.fase) && this.#adivinan(S.equipo).length > 1 && 'relevo', S.segundos < 300 && 'calma', S.segundos > 30 && 'prisa'].filter(Boolean);
  }
  onHostAction(id) {
    const S = this.S;
    switch (id) {
      case 'anular': S.pistas.pop(); S.pista = null; S.votos = {}; S.ultima = null; S.fase = 'pista'; S.nFase++; S.n++; this.ctx.pararTiempo(); this.ctx.cambio(); return { ok: true, aviso: 'El anfitrión anula la pista. El capitán tiene que dar otra.' };
      case 'relevo': this.#nombrar(S.equipo); S.votos = {}; this.ctx.cambio(); return { ok: true, aviso: `Ahora el capitán de ${NOMBRES[S.equipo]} es ${this.#nombre(S.capitan[S.equipo])}.` };
      case 'calma': S.segundos += 30; this.ctx.cambio(); return { ok: true, aviso: `Desde la próxima pista habrá ${S.segundos} segundos para adivinar.` };
      case 'prisa': S.segundos -= 30; this.ctx.cambio(); return { ok: true, aviso: `Desde la próxima pista habrá ${S.segundos} segundos para adivinar.` };
      default: return { error: 'Ese control no existe.' };
    }
  }

  // ---------- Acciones ----------
  accion_capitan(p) {
    const S = this.S, ya = S.capitan[p.equipo];
    if (ya === p.id) { S.capitan[p.equipo] = null; return undefined; }
    if (ya) return `${this.#nombre(ya)} se ha adelantado.`;
    S.capitan[p.equipo] = p.id; if (EQUIPOS.every((e) => S.capitan[e])) this.#repartir();
    return undefined;
  }
  accion_pista(p, d) {
    const S = this.S, { limpiarTexto, clave } = this.ctx; if (p.id !== S.capitan[S.equipo]) return 'Ahora da la pista otra persona.';
    const texto = limpiarTexto(d.texto, LARGO), k = clave(texto);
    if (!k) return 'Escribe una pista.';
    if (/[\s,;/]/.test(texto) || k.includes(' ')) return 'La pista tiene que ser una sola palabra.';
    if (!Number.isInteger(d.numero) || d.numero < 1 || d.numero > 9) return 'Elige un número del 1 al 9.';
    const raiz = (t) => (t.length > 4 ? t.replace(/(es|s|a|o)$/, '') : t);
    const choca = S.casillas.find((c) => { const w = clave(c.texto); return !c.vista && (raiz(w) === raiz(k) || (w.length > 3 && k.includes(w)) || (k.length > 3 && w.includes(k))); });
    if (choca) return `Se parece demasiado a «${choca.texto}», que está en el tablero.`;
    S.pista = { equipo: S.equipo, texto, numero: d.numero, aciertos: 0, usada: false }; S.pistas.push(S.pista); S.quedanIntentos = d.numero + 1; S.ultima = null; this.#ir('adivinar');
    return undefined;
  }
  accion_votar(p, d) {
    const S = this.S;
    if (p.equipo !== S.equipo) return 'Ahora vota el otro equipo.';
    if (S.saben[p.id]) return 'Has visto la clave: no puedes votar en este tablero.';
    if (d.n !== S.n) return Number.isInteger(d.n) && d.n < S.n ? undefined : 'Ese voto no vale.'; // llegó tarde: se ignora sin molestar
    if (d.valor !== 'plantarse' && !(Number.isInteger(d.valor) && S.casillas[d.valor] && !S.casillas[d.valor].vista)) return 'Esa palabra ya no se puede elegir.';
    if (S.votos[p.id] === d.valor) delete S.votos[p.id]; else S.votos[p.id] = d.valor;
    this.#recuento(); return undefined;
  }

  // ---------- Interior ----------
  #equipo(e) { return this.ctx.jugadores().filter((p) => p.equipo === e); }
  #conectados(e) { return this.#equipo(e).filter((p) => p.conectado); }
  /** Quienes pueden votar: conectados y sin haber visto la clave. */
  #adivinan(e) { return this.#conectados(e).filter((p) => !this.S.saben[p.id]); }
  #nombre(id) { return this.ctx.jugador(id)?.nombre || 'Nadie'; }
  #faltan(e) { return this.S.casillas.filter((c) => c.tipo === e && !c.vista).length; }
  #ir(fase) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++; S.n++; S.votos = {};
    // Solo hay reloj para elegir capitán y para adivinar. Lo demás espera al capitán (pista) o al anfitrión (finTurno, finTablero).
    if (fase === 'capitanes') this.ctx.iniciarTiempo(40_000); else if (fase === 'adivinar') this.ctx.iniciarTiempo(S.segundos * 1000); else this.ctx.pararTiempo();
    this.ctx.cambio();
  }
  #nuevoTablero() {
    const S = this.S; S.tablero++; S.casillas = []; S.capitan = { estrellas: null, abetos: null }; S.saben = {}; S.pista = null; S.pistas = []; S.ultima = null; S.fin = null; S.turnos = 0; S.equipo = S.empieza; this.#ir('capitanes');
  }
  /** Elige capitán entre quienes no han visto la clave, empezando por quien menos veces lo ha sido. */
  #nombrar(e) {
    const S = this.S; const l = this.#adivinan(e).length ? this.#adivinan(e) : this.#equipo(e).filter((p) => !S.saben[p.id]); if (!l.length) return;
    const min = Math.min(...l.map((p) => S.veces[p.id] || 0)); this.#coronar(e, barajar(l.filter((p) => (S.veces[p.id] || 0) === min), this.ctx.azar)[0].id);
  }
  #coronar(e, id) { const S = this.S; S.capitan[e] = id; S.saben[id] = true; S.veces[id] = (S.veces[id] || 0) + 1; }
  #repartir() {
    const S = this.S, { azar, memoria, historial, contenido } = this.ctx;
    for (const e of EQUIPOS) if (S.capitan[e] && this.ctx.jugador(S.capitan[e])?.equipo === e) this.#coronar(e, S.capitan[e]); else this.#nombrar(e);
    const usadas = (memoria.usadas ??= []), vistas = (historial.vistas ??= []); const cuando = (id) => (usadas.includes(id) ? 1e6 : 0) + vistas.indexOf(id); // nuevas primero; luego, las más antiguas
    const palabras = barajar(contenido.palabras, azar).sort((a, b) => cuando(a.id) - cuando(b.id)).slice(0, CASILLAS);
    for (const p of palabras) { if (!usadas.includes(p.id)) usadas.push(p.id); const i = vistas.indexOf(p.id); if (i >= 0) vistas.splice(i, 1); vistas.push(p.id); }
    const tipos = barajar([...Array(PRIMERO).fill(S.empieza), ...Array(SEGUNDO).fill(rival(S.empieza)), ...Array(NADIE).fill('nadie'), 'carbon'], azar);
    S.casillas = barajar(palabras, azar).map((p, i) => ({ texto: p.texto, tipo: tipos[i], vista: false })); this.#ir('pista');
  }
  /** Alguien se ha ido o ha cambiado de equipo. */
  #falta(id) {
    const S = this.S;
    if (S.fase === 'capitanes') { for (const e of EQUIPOS) if (S.capitan[e] === id && !this.#conectados(e).some((p) => p.id === id)) S.capitan[e] = null; }
    else if (['pista', 'adivinar', 'finTurno'].includes(S.fase)) {
      // Solo se releva al capitán si queda alguien más para adivinar; si no, se le espera.
      for (const e of EQUIPOS) {
        const c = S.capitan[e], j = this.ctx.jugador(c); const falta = !j || j.equipo !== e || (c === id && !j.conectado);
        if (falta && this.#adivinan(e).length > 1) this.#nombrar(e);
      }
      if (S.fase === 'adivinar') this.#recuento();
    }
    this.ctx.cambio();
  }
  #recuento() {
    const S = this.S; const l = this.#adivinan(S.equipo); const cuenta = new Map();
    for (const p of l) if (S.votos[p.id] !== undefined) cuenta.set(S.votos[p.id], (cuenta.get(S.votos[p.id]) || 0) + 1);
    const [gana] = [...cuenta].find(([, n]) => n * 2 > l.length) || [];
    if (gana === undefined) return;
    if (gana === 'plantarse') this.#cerrarTurno({ tipo: 'plantarse', equipo: S.equipo }); else this.#destapar(gana);
  }
  #destapar(i) {
    const S = this.S, c = S.casillas[i], e = S.equipo; c.vista = true; S.pista.usada = true; S.ultima = { tipo: c.tipo, texto: c.texto, equipo: e }; S.votos = {}; S.n++;
    if (EQUIPOS.includes(c.tipo)) S.palabras[c.tipo]++;
    this.ctx.efecto({ tipo: 'destapar', bien: c.tipo === e, carbon: c.tipo === 'carbon' });
    if (c.tipo === 'carbon') return this.#cerrarTablero(rival(e), 'carbon');
    for (const q of EQUIPOS) if (!this.#faltan(q)) return this.#cerrarTablero(q, 'completo');
    if (c.tipo !== e) return this.#cerrarTurno(S.ultima);
    S.pista.aciertos++; S.quedanIntentos--; const x = (S.est[S.capitan[e]] ??= { pistas: 0 }); x.pistas++;
    if (!S.quedanIntentos) return this.#cerrarTurno(S.ultima);
    return this.ctx.iniciarTiempo(S.segundos * 1000);
  }
  /** Acaba el turno. El siguiente equipo no empieza hasta que el anfitrión pulsa el botón. */
  #cerrarTurno(ultima) {
    const S = this.S; S.ultima = ultima; S.turnos++;
    if (S.turnos >= MAX_TURNOS) { const [a, b] = EQUIPOS.map((e) => this.#faltan(e)); this.#cerrarTablero(a === b ? null : a < b ? EQUIPOS[0] : EQUIPOS[1], 'turnos'); return; }
    if (S.fase === 'pista') this.#pasarTurno(); else this.#ir('finTurno'); // si ha saltado al capitán, ya ha decidido pasar
  }
  #pasarTurno() { const S = this.S; if (S.fase === 'finTurno') S.ultima = null; S.pista = null; S.equipo = rival(S.equipo); this.#ir('pista'); }
  #cerrarTablero(gana, motivo) { const S = this.S; S.fin = { gana, motivo }; if (gana) S.ganados[gana]++; S.empieza = rival(S.empieza); this.#ir('finTablero'); }
  #ultimoTablero() { const S = this.S; return S.tablero >= S.maxTableros || EQUIPOS.some((e) => S.ganados[e] * 2 > S.maxTableros); }
  #acabar() {
    const S = this.S; const dif = S.ganados.estrellas - S.ganados.abetos || S.palabras.estrellas - S.palabras.abetos; S.ganador = dif > 0 ? 'estrellas' : dif < 0 ? 'abetos' : null;
    const caps = Object.entries(S.est).map(([id, x]) => ({ nombre: this.#nombre(id), ...x })).filter((x) => x.nombre !== 'Nadie').sort((a, b) => b.pistas - a.pistas);
    S.podio = { capitan: caps.length ? caps.filter((c) => c.pistas === caps[0].pistas) : [], palabras: S.palabras };
    this.#ir('podio'); this.ctx.efecto({ tipo: 'final', equipo: S.ganador }); this.ctx.terminar();
  }

  // ---------- Vistas: la clave solo va al capitán, y a todos cuando acaba el tablero ----------
  #relato() {
    const u = this.S.ultima; if (!u) return null; const e = NOMBRES[u.equipo];
    if (u.tipo === 'tiempo') return `A ${e} se le ha acabado el tiempo.`;
    if (u.tipo === 'salto') return `El anfitrión salta el turno de ${e}.`;
    if (u.tipo === 'plantarse') return `${e} se planta.`;
    if (u.tipo === 'nadie') return `«${u.texto}» no era de nadie.`;
    if (u.tipo === 'carbon') return `«${u.texto}» era el carbón.`;
    return u.tipo === u.equipo ? `¡Bien! «${u.texto}» era de ${e}.` : `«${u.texto}» era de ${NOMBRES[u.tipo]}.`;
  }
  #instruccion(papel) {
    const S = this.S, mio = papel?.equipo === S.equipo, cap = this.#nombre(S.capitan[S.equipo]), los = NOMBRES[S.equipo];
    switch (S.fase) {
      case 'capitanes': return papel ? '¿Quién será vuestro capitán?' : 'Cada equipo elige capitán en el móvil.';
      case 'pista': return papel?.capitan && mio ? 'Tu turno: da una pista.' : mio ? `${cap} está pensando vuestra pista.` : `Turno de ${los}: ${cap} piensa una pista.`;
      case 'adivinar': return papel?.capitan && mio ? 'Tu equipo decide. ¡Cara de póquer!' : mio ? '¿Qué palabras son? Habladlo y votad.' : `${los} está adivinando.`;
      case 'finTurno': return mio ? 'Se acaba vuestro turno.' : `Se acaba el turno de ${los}.`;
      case 'finTablero': { const f = S.fin; if (!f.gana) return 'Tablero empatado.'; return f.motivo === 'carbon' ? `¡Carbón! El tablero es para ${NOMBRES[f.gana]}.` : `¡${NOMBRES[f.gana]} gana el tablero!`; }
      case 'podio': return S.ganador ? `¡Gana el equipo ${NOMBRES[S.ganador]}!` : '¡Empate!';
      default: return '';
    }
  }
  getPublicState() {
    const S = this.S; const todo = ['finTablero', 'podio'].includes(S.fase); const votos = S.fase === 'adivinar' ? this.#adivinan(S.equipo).map((p) => S.votos[p.id]) : [];
    return {
      fase: S.fase, nFase: S.nFase, n: S.n, sinReloj: S.fase === 'pista',
      continuar: S.fase === 'finTurno' ? `Pasar el turno a ${NOMBRES[rival(S.equipo)]}` : S.fase !== 'finTablero' ? null : this.#ultimoTablero() ? 'Ver el resultado' : 'Siguiente tablero',
      instruccion: this.#instruccion(null), relato: this.#relato(), tablero: S.tablero, maxTableros: S.maxTableros, equipo: ['pista', 'adivinar', 'finTurno'].includes(S.fase) ? S.equipo : null,
      casillas: S.casillas.map((c, i) => ({ texto: c.texto, vista: c.vista, tipo: c.vista || todo ? c.tipo : null, votos: votos.filter((v) => v === i).length })),
      faltan: S.casillas.length ? { estrellas: this.#faltan('estrellas'), abetos: this.#faltan('abetos') } : null, ganados: S.ganados,
      capitanes: Object.fromEntries(EQUIPOS.map((e) => [e, S.capitan[e] ? this.#nombre(S.capitan[e]) : null])),
      pista: S.pista && { texto: S.pista.texto, numero: S.pista.numero, equipo: S.pista.equipo }, intentos: S.fase === 'adivinar' ? S.quedanIntentos : null,
      votacion: S.fase === 'adivinar' ? { plantarse: votos.filter((v) => v === 'plantarse').length, hacenFalta: Math.floor(votos.length / 2) + 1, total: votos.length } : null,
      pistas: S.pistas.map(({ equipo, texto, numero }) => ({ equipo, texto, numero })), fin: S.fin, ultimo: S.fase === 'finTablero' && this.#ultimoTablero(), ganador: S.ganador, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S, p = this.ctx.jugador(id);
    if (!p || !EQUIPOS.includes(p.equipo)) return { equipo: null, puede: false, instruccion: 'Elige equipo para entrar en la partida.' };
    const capitan = S.capitan[p.equipo] === id, turno = p.equipo === S.equipo; const reparte = ['pista', 'adivinar', 'finTurno'].includes(S.fase);
    return {
      equipo: p.equipo, capitan, instruccion: this.#instruccion({ equipo: p.equipo, capitan }), hecho: S.fase === 'adivinar' && S.votos[id] !== undefined,
      puede: S.fase === 'capitanes' ? !S.capitan[p.equipo] : S.fase === 'pista' ? turno && capitan : S.fase === 'adivinar' && turno && !S.saben[id],
      sabe: reparte && !capitan && !!S.saben[id], voto: S.votos[id] ?? null, clave: reparte && capitan ? S.casillas.map((c) => c.tipo) : null,
    };
  }
}
export const crear = (ctx) => new Codigo(ctx);
