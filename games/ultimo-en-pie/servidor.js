// El último en pie: verdadero o falso para todos a la vez, con eliminación por mangas.
// La solución no sale del servidor hasta el veredicto. Cumple el contrato común de juegos.
const TEMAS = ['fiesta', 'animales', 'cuerpo', 'mundo', 'ciencia', 'comida', 'historia', 'ocio', 'saber'];
const MAX_FRASES = 15, MAX_BOLAS = 2, MARGEN_BOLA = 3000, ACIERTO = 10, MANGA = 100;
const TRANSICIONES = { inicio: ['frase'], frase: ['veredicto', 'frase', 'podio'], veredicto: ['frase', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const de = (valor, lista, defecto) => (lista.includes(valor) ? valor : defecto);

export function validarContenido(c) {
  const ids = new Set(), textos = new Set();
  if (!Array.isArray(c.frases)) throw new Error('falta frases.json');
  for (const f of c.frases) {
    if (!f.id || ids.has(f.id)) throw new Error(`frases.json: id vacío o repetido (${f.id})`);
    for (const [k, max] of [['texto', 120], ['explica', 120]]) if (typeof f[k] !== 'string' || !f[k].trim() || f[k].length > max) throw new Error(`${f.id}: "${k}" vacío o demasiado largo`);
    if (typeof f.verdad !== 'boolean') throw new Error(`${f.id}: "verdad" debe ser true o false`);
    if (!TEMAS.includes(f.tema)) throw new Error(`${f.id}: tema desconocido (${f.tema})`);
    if (textos.has(f.texto.toLowerCase())) throw new Error(`${f.id}: frase repetida`);
    ids.add(f.id); textos.add(f.texto.toLowerCase());
  }
  for (const v of [true, false]) if (c.frases.filter((f) => f.verdad === v).length < 40) throw new Error('hacen falta al menos 40 frases verdaderas y 40 falsas');
}

export class UltimoEnPie {
  #accionesDe = { frase: ['responder', 'apostar', 'bola'], veredicto: ['apostar'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    const o = this.ctx.opciones;
    this.S = {
      fase: 'inicio', nFase: 0, manga: 0, mangas: de(o.mangas, [1, 3, 5], 3), vidas0: de(o.vidas, [1, 2], 1), n: 0, frase: null,
      vidas: {}, respuestas: {}, bolas: {}, nevados: {}, apuestas: {}, resultado: null, finManga: null, nombres: {}, est: {}, ganadores: [], podio: null,
    };
  }
  start() { this.#nuevaManga(); }
  onAction(id, tipo, datos) {
    const p = this.ctx.jugador(id);
    if (!p) return { error: 'No estás en la partida.' };
    if (!this.#accionesDe[this.S.fase]?.includes(tipo)) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    const error = this[`accion_${tipo}`](p, datos || {});
    if (error) return { error };
    this.ctx.cambio();
    return { ok: true };
  }
  onTimeout() {
    if (this.S.fase === 'frase') this.#juzgar();
    else if (this.S.fase === 'veredicto') { if (!this.S.finManga) this.#nuevaFrase(); else if (this.S.manga < this.S.mangas) this.#nuevaManga(); else this.#acabar(); }
  }
  onPlayerJoin() { this.ctx.cambio(); } // quien llega tarde mira, apuesta y juega la manga siguiente
  onPlayerReconnect() { this.ctx.cambio(); }
  onPlayerLeave(id, definitivo) {
    const S = this.S; if (definitivo) { delete S.vidas[id]; delete S.apuestas[id]; for (const [k, a] of Object.entries(S.apuestas)) if (a.a === id) delete S.apuestas[k]; }
    this.#comprobar(); this.ctx.cambio();
  }
  hasPending() { return this.S.fase === 'frase'; }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { est, ganadores } = this.S; const sacar = (k) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e[k]]));
    return { meritos: { racha: sacar('mejor'), nieve: sacar('bolas'), vidente: sacar('apuestas') }, jugadores: this.ctx.jugadores().filter((p) => est[p.id]).map((p) => ({ id: p.id, puntos: est[p.id].puntos, gana: ganadores.includes(p.id) })) };
  }

  // ---------- Controles del anfitrión ----------
  getHostControls() { const S = this.S; return [S.fase === 'frase' && 'quitar', ['frase', 'veredicto'].includes(S.fase) && S.manga < S.mangas && 'acortar'].filter(Boolean); }
  onHostAction(id) {
    if (id === 'quitar') { this.S.n--; this.#nuevaFrase(); return { ok: true, aviso: 'El anfitrión quita esa frase.' }; }
    if (id === 'acortar') { this.S.mangas = this.S.manga; this.ctx.cambio(); return { ok: true, aviso: 'Esta será la última manga.' }; }
    return { error: 'Ese control no existe.' };
  }

  // ---------- Acciones ----------
  accion_responder(p, d) {
    const S = this.S;
    if (!S.vidas[p.id]) return 'Ya no sigues en pie en esta manga.';
    if (d.n !== S.nFase) return 'Esa frase ya ha pasado.';
    if (typeof d.valor !== 'boolean') return 'Elige verdadero o falso.';
    if (p.id in S.respuestas) return 'Ya has contestado.';
    S.respuestas[p.id] = d.valor; this.#comprobar(); return undefined;
  }
  accion_apostar(p, d) {
    const S = this.S;
    if (S.vidas[p.id]) return 'Tú sigues en pie: a jugar.';
    if (S.finManga) return 'Esta manga ya ha terminado.';
    if (S.apuestas[p.id]) return 'Ya has apostado.';
    const vivos = this.#vivos(); if (typeof d.valor !== 'string' || !vivos.includes(d.valor)) return 'Esa persona ya no sigue en pie.';
    if (vivos.length < 2) return 'Ya no queda nada que adivinar.';
    S.apuestas[p.id] = { a: d.valor, vale: Math.min(100, vivos.length * 10) }; return undefined;
  }
  accion_bola(p, d) {
    const S = this.S;
    if (S.vidas[p.id]) return 'Las bolas son para quienes han caído.';
    if (S.bolas[p.id]) return 'Solo hay una bola por frase.';
    if (typeof d.valor !== 'string' || !S.vidas[d.valor]) return 'Esa persona ya no sigue en pie.';
    if (d.valor in S.respuestas) return 'Ya ha contestado: no le molestaría.';
    if ((S.nevados[d.valor] || 0) >= MAX_BOLAS) return 'Ya le ha caído bastante nieve.';
    if (this.#segundos() * 1000 - this.ctx.transcurrido() < MARGEN_BOLA) return 'Ya no da tiempo a lanzarla.';
    S.bolas[p.id] = d.valor; S.nevados[d.valor] = (S.nevados[d.valor] || 0) + 1; this.#est(p.id).bolas++;
    this.ctx.efecto({ tipo: 'bola', a: d.valor, de: p.nombre, para: this.#nombre(d.valor) }); return undefined;
  }

  // ---------- Interior ----------
  #segundos() { return de(this.ctx.opciones.segundos, [10, 15, 25], 15); }
  #vivos() { return this.ctx.jugadores().filter((p) => this.S.vidas[p.id] > 0).map((p) => p.id); }
  #nombre(id) { return this.ctx.jugador(id)?.nombre || this.S.nombres[id] || 'Alguien'; }
  #est(id) { this.S.nombres[id] = this.#nombre(id); return (this.S.est[id] ??= { puntos: 0, aciertos: 0, racha: 0, mejor: 0, mangas: 0, bolas: 0, apuestas: 0 }); }
  #ir(fase) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++;
    const s = fase === 'frase' ? this.#segundos() : fase === 'veredicto' && this.ctx.opciones.ritmo === 'solo' ? 7 : 0;
    if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo();
    this.ctx.cambio();
  }
  #nuevaManga() {
    const S = this.S; S.manga++; S.n = 0; S.vidas = {}; S.apuestas = {}; S.finManga = null;
    for (const p of this.ctx.jugadores()) { this.#est(p.id); if (p.conectado) S.vidas[p.id] = S.vidas0; }
    this.#nuevaFrase();
  }
  /** Primero lo que no ha salido en esta sala; después, lo que hace más tiempo que salió. */
  #nuevaFrase() {
    const S = this.S, { memoria, historial, contenido, azar } = this.ctx; const usadas = (memoria.usadas ??= []), vistas = (historial.vistas ??= []);
    const libres = barajar(contenido.frases, azar).sort((a, b) => (usadas.lastIndexOf(a.id) - usadas.lastIndexOf(b.id)) || (vistas.indexOf(a.id) - vistas.indexOf(b.id)));
    // Se sortea antes si será verdadera o falsa: así el mazo no delata lo que queda.
    const v = azar() < 0.5, nueva = (f) => !usadas.includes(f.id) && !vistas.includes(f.id); const f = libres.find((x) => nueva(x) && x.verdad === v) || libres[0];
    for (const l of [usadas, vistas]) { const i = l.indexOf(f.id); if (i >= 0) l.splice(i, 1); l.push(f.id); }
    S.frase = f.id; S.n++; S.respuestas = {}; S.bolas = {}; S.nevados = {}; S.resultado = null; this.#ir('frase');
  }
  #frase() { return this.ctx.contenido.frases.find((f) => f.id === this.S.frase) || { texto: 'Esta frase ya no está.', verdad: true, explica: '' }; }
  #comprobar() {
    if (this.S.fase !== 'frase') return; const l = this.#vivos().map((id) => this.ctx.jugador(id)).filter((p) => p.conectado);
    if (l.every((p) => p.id in this.S.respuestas)) this.#juzgar();
  }
  #juzgar() {
    const S = this.S, { verdad } = this.#frase(); const vivos = this.#vivos(); const bien = vivos.filter((id) => S.respuestas[id] === verdad), mal = vivos.filter((id) => !bien.includes(id));
    for (const id of bien) { const e = this.#est(id); e.aciertos++; e.puntos += ACIERTO; e.racha++; e.mejor = Math.max(e.mejor, e.racha); }
    for (const id of mal) this.#est(id).racha = 0;
    // Si nadie acierta se salvan todos, menos quien se ha ido.
    const salvados = !bien.length; const caen = [], tocados = [];
    for (const id of mal) { const presente = this.ctx.jugador(id).conectado; if (salvados && presente) continue; S.vidas[id]--; (S.vidas[id] > 0 ? tocados : caen).push(id); }
    const quedan = this.#vivos();
    for (const [k, a] of Object.entries(S.apuestas)) if (!quedan.includes(a.a)) delete S.apuestas[k];
    S.resultado = { verdad, bien, caen, tocados, salvados: salvados && quedan.length > 0, si: vivos.filter((id) => S.respuestas[id] === true).length, no: vivos.filter((id) => S.respuestas[id] === false).length };
    if (quedan.length <= 1 || S.n >= MAX_FRASES) this.#cerrarManga(quedan);
    this.ctx.efecto({ tipo: S.finManga ? 'manga' : 'veredicto', caen: caen.length }); this.#ir('veredicto');
  }
  #cerrarManga(ganan) {
    const S = this.S; for (const id of ganan) { const e = this.#est(id); e.mangas++; e.puntos += MANGA; }
    const videntes = []; for (const [id, a] of Object.entries(S.apuestas)) if (ganan.includes(a.a)) { const e = this.#est(id); e.apuestas++; e.puntos += a.vale; videntes.push(id); }
    S.finManga = { ganan, videntes };
  }
  #acabar() {
    const S = this.S; const gente = this.ctx.jugadores().filter((p) => S.est[p.id]).map((p) => ({ id: p.id, nombre: p.nombre, ...S.est[p.id] })).sort((a, b) => b.puntos - a.puntos);
    const max = gente[0]?.puntos || 0; S.ganadores = max > 0 ? gente.filter((g) => g.puntos === max).map((g) => g.id) : []; S.podio = { gente };
    this.#ir('podio'); this.ctx.efecto({ tipo: 'final' }); this.ctx.terminar();
  }

  // ---------- Vistas: ni la solución ni lo que ha contestado cada uno viajan antes del veredicto ----------
  #lista(ids) { return ids.map((id) => this.#nombre(id)); }
  #titulo() {
    const S = this.S, r = S.resultado;
    if (S.fase === 'frase') return '¿Verdadero o falso?';
    if (S.fase === 'podio') { const l = this.#lista(S.ganadores); return !l.length ? 'Esta vez no gana nadie.' : l.length > 3 ? `¡Empate entre ${l.length} personas!` : `¡${l.length > 1 ? 'Ganan' : 'Gana'} ${l.join(', ').replace(/, ([^,]*)$/, ' y $1')}!`; }
    return r ? (r.verdad ? 'Verdadero' : 'Falso') : '';
  }
  getPublicState() {
    const S = this.S, f = this.#frase(), r = S.resultado, vivos = this.#vivos(); const listos = S.fase === 'frase' ? vivos.filter((id) => this.ctx.jugador(id).conectado) : null; const fin = S.finManga;
    return {
      fase: S.fase, nFase: S.nFase, titulo: this.#titulo(), manga: S.manga, mangas: S.mangas, n: S.n, conVidas: S.vidas0 > 1,
      continuar: S.fase !== 'veredicto' ? null : !fin ? 'Siguiente frase' : S.manga < S.mangas ? 'Empezar otra manga' : 'Ver el resultado',
      frase: S.fase === 'podio' || !S.frase ? null : f.texto, vidas: Object.fromEntries(vivos.map((id) => [id, S.vidas[id]])), contestado: listos ? Object.keys(S.respuestas) : [], quedan: vivos.length,
      progreso: listos && { hechos: listos.filter((id) => id in S.respuestas).length, total: listos.length },
      sinCuenta: S.fase === 'veredicto', resultado: r && { verdad: r.verdad, explica: f.explica, si: r.si, no: r.no, bien: r.bien, caen: r.caen.map((id) => ({ id, nombre: this.#nombre(id) })), tocados: this.#lista(r.tocados), salvados: r.salvados },
      fin: fin && { ganan: fin.ganan.map((id) => ({ id, nombre: this.#nombre(id) })), videntes: this.#lista(fin.videntes) }, ganadores: S.ganadores, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S; if (!this.ctx.jugador(id)) return null; const vive = S.vidas[id] > 0, a = S.apuestas[id], r = S.resultado;
    return {
      vive, vidas: S.vidas[id] || 0, puntos: S.est[id]?.puntos || 0, puede: S.fase === 'frase' && vive, hecho: id in S.respuestas, respuesta: S.respuestas[id] ?? null, espera: !(id in S.vidas) && S.fase !== 'podio',
      acierta: r ? r.bien.includes(id) : null, cae: !!r && r.caen.includes(id), apuesta: a ? { ...a, nombre: this.#nombre(a.a) } : null, bola: S.fase === 'frase' && !vive && !S.bolas[id], vidente: !!S.finManga && !!a && S.finManga.ganan.includes(a.a),
    };
  }
}
export const crear = (ctx) => new UltimoEnPie(ctx);
