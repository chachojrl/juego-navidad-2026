// ¿Quién de nosotros?: todos votan a la vez a quién le pega más la pregunta y puntúa coincidir con la mayoría.
// Los votos de cada persona no salen nunca del servidor; el recuento, solo al cerrar. Cumple el contrato común de juegos.
const SALE = 6, CORTE = 100, SEGUNDO = 50;
const TRANSICIONES = { inicio: ['elige'], elige: ['sale', 'elige'], sale: ['elige', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const de = (valor, lista, defecto) => (lista.includes(valor) ? valor : defecto);

export function validarContenido(c) {
  const ids = new Set(), textos = new Set();
  if (!Array.isArray(c.preguntas) || c.preguntas.length < 30) throw new Error('hacen falta al menos 30 preguntas en preguntas.json');
  for (const p of c.preguntas) {
    if (!p.id || ids.has(p.id)) throw new Error(`preguntas.json: id vacío o repetido (${p.id})`);
    if (typeof p.texto !== 'string' || !/^¿.+\?$/.test(p.texto) || p.texto.length > 90) throw new Error(`${p.id}: "texto" debe ser una pregunta de 90 letras como mucho`);
    if (textos.has(p.texto.toLowerCase())) throw new Error(`${p.id}: pregunta repetida`);
    ids.add(p.id); textos.add(p.texto.toLowerCase());
  }
}

export class QuienDeNosotros {
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() { this.S = { fase: 'inicio', nFase: 0, n: 0, total: de(this.ctx.opciones.rondas, [10, 15, 25], 15), pregunta: null, caras: [], votos: {}, salidas: {}, resultado: null, claros: [], nombres: {}, est: {}, ganadores: [], podio: null }; }
  start() { this.#nueva(); }
  onAction(id, tipo, d) {
    const S = this.S, p = this.ctx.jugador(id); if (!p) return { error: 'No estás en la partida.' };
    if (tipo !== 'elegir' || S.fase !== 'elige') return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    if (d?.n !== S.nFase) return { error: 'Esa pregunta ya ha pasado.' };
    if (typeof d.valor !== 'string' || !S.caras.includes(d.valor)) return { error: 'Esa persona no sale en esta pregunta.' };
    S.votos[id] = d.valor; this.#est(id); this.#comprobar(); this.ctx.cambio(); return { ok: true };
  }
  onTimeout() { const S = this.S; if (S.fase === 'elige') this.#contar(); else if (S.fase === 'sale') { if (S.n < S.total) this.#nueva(); else this.#acabar(); } }
  onPlayerJoin() { this.ctx.cambio(); } // quien llega tarde vota desde ya
  onPlayerReconnect() { this.ctx.cambio(); }
  onPlayerLeave(id, definitivo) {
    const S = this.S;
    if (definitivo && S.fase === 'elige') { delete S.votos[id]; S.caras = S.caras.filter((x) => x !== id); for (const [k, v] of Object.entries(S.votos)) if (v === id) delete S.votos[k]; }
    this.#comprobar(); this.ctx.cambio();
  }
  hasPending() { return this.S.fase === 'elige'; }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { est, ganadores } = this.S; const sacar = (k) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e[k]]));
    return { meritos: { coronas: sacar('coronas'), sintonia: sacar('aciertos') }, jugadores: this.ctx.jugadores().filter((p) => est[p.id]).map((p) => ({ id: p.id, puntos: Math.round(est[p.id].puntos / 2), gana: ganadores.includes(p.id) })) };
  }
  getHostControls() { const S = this.S; return [S.fase === 'elige' && 'quitar', ['elige'].includes(S.fase) && S.n < S.total && 'acortar'].filter(Boolean); }
  onHostAction(id) {
    const S = this.S;
    if (id === 'quitar') { S.n--; for (const c of S.caras) S.salidas[c]--; this.#nueva(); return { ok: true, aviso: 'El anfitrión cambia la pregunta.' }; }
    if (id === 'acortar') { S.total = S.n; this.ctx.cambio(); return { ok: true, aviso: 'Esta es la última pregunta y vale doble.' }; }
    return { error: 'Ese control no existe.' };
  }

  // ---------- Interior ----------
  #nombre(id) { return this.ctx.jugador(id)?.nombre || this.S.nombres[id] || 'Alguien'; }
  #est(id) { this.S.nombres[id] = this.#nombre(id); return (this.S.est[id] ??= { puntos: 0, aciertos: 0, coronas: 0, titulos: [] }); }
  #texto() { return this.ctx.contenido.preguntas.find((p) => p.id === this.S.pregunta)?.texto || 'Esta pregunta ya no está.'; }
  #segundos() { return de(this.ctx.opciones.segundos, [8, 12, 20], 12); }
  #ir(fase) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++;
    const s = fase === 'elige' ? this.#segundos() : fase === 'sale' && this.ctx.opciones.ritmo !== 'anfitrion' ? SALE : 0;
    if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo();
    this.ctx.cambio();
  }
  /** Primero lo que no ha salido en esta sala; después, lo que hace más tiempo que salió. Las caras, por turnos. */
  #nueva() {
    const S = this.S, { memoria, historial, contenido, azar, opciones } = this.ctx; const usadas = (memoria.usadas ??= []), vistas = (historial.vistas ??= []);
    const q = barajar(contenido.preguntas, azar).sort((a, b) => (usadas.lastIndexOf(a.id) - usadas.lastIndexOf(b.id)) || (vistas.indexOf(a.id) - vistas.indexOf(b.id)))[0];
    for (const l of [usadas, vistas]) { const i = l.indexOf(q.id); if (i >= 0) l.splice(i, 1); l.push(q.id); }
    const todos = this.ctx.jugadores(), aqui = todos.filter((p) => p.conectado); const gente = barajar(aqui.length > 1 ? aqui : todos, azar); for (const p of gente) this.#est(p.id);
    const cuantas = de(opciones.caras, [4, 6, 0], 6) || gente.length;
    // Quien llega tarde no sale en todas para ponerse al día: empieza con las que lleva quien menos.
    const minimo = Math.min(...gente.map((p) => S.salidas[p.id] ?? Infinity)); for (const p of gente) S.salidas[p.id] ??= Number.isFinite(minimo) ? minimo : 0;
    S.caras = barajar(gente.sort((a, b) => S.salidas[a.id] - S.salidas[b.id]).slice(0, cuantas).map((p) => p.id), azar); for (const c of S.caras) S.salidas[c]++;
    S.pregunta = q.id; S.n++; S.votos = {}; S.resultado = null; this.#ir('elige');
  }
  #comprobar() { if (this.S.fase !== 'elige') return; const l = this.ctx.jugadores().filter((p) => p.conectado); if (l.length && l.every((p) => p.id in this.S.votos)) this.#contar(); }
  #contar() {
    const S = this.S; const votos = Object.fromEntries(S.caras.map((c) => [c, 0])); for (const v of Object.values(S.votos)) votos[v]++;
    const total = Object.keys(S.votos).length, valores = [...new Set(Object.values(votos))].sort((a, b) => b - a); const max = valores[0] || 0;
    const hay = max > 1 || (max === 1 && total === 1); const primeros = hay ? S.caras.filter((c) => votos[c] === max) : []; const dos = hay && valores[1] >= 2 ? valores[1] : 0;
    const doble = S.n === S.total ? 2 : 1, gana = {};
    if (max > 1) for (const [id, v] of Object.entries(S.votos)) { const p = votos[v] === max ? CORTE : dos && votos[v] === dos ? SEGUNDO : 0; if (!p) continue; const e = this.#est(id); gana[id] = p * doble; e.puntos += p * doble; if (p === CORTE) e.aciertos++; }
    for (const c of primeros) { const e = this.#est(c); e.coronas++; e.titulos.push(S.pregunta); }
    if (primeros.length === 1 && max > 1) S.claros.push({ pregunta: this.#texto(), id: primeros[0], nombre: this.#nombre(primeros[0]), votos: max, total });
    S.resultado = { votos, primeros, total, gana, max }; this.ctx.efecto({ tipo: 'sale', hay: primeros.length > 0 }); this.#ir('sale');
  }
  #acabar() {
    const S = this.S; const gente = this.ctx.jugadores().filter((p) => S.est[p.id]).map((p) => { const { titulos, ...e } = S.est[p.id]; return { id: p.id, nombre: p.nombre, ...e }; }).sort((a, b) => b.puntos - a.puntos);
    const max = gente[0]?.puntos || 0; S.ganadores = max > 0 ? gente.filter((g) => g.puntos === max).map((g) => g.id) : [];
    S.podio = { gente, claros: [...S.claros].sort((a, b) => b.votos / b.total - a.votos / a.total || b.total - a.total).slice(0, 4) }; this.#ir('podio'); this.ctx.efecto({ tipo: 'final' }); this.ctx.terminar();
  }

  // ---------- Vistas ----------
  #juntar(ids) { return ids.map((id) => this.#nombre(id)).join(', ').replace(/, ([^,]*)$/, ' y $1'); }
  #titulo() {
    const S = this.S, r = S.resultado;
    if (S.fase === 'podio') return !S.ganadores.length ? 'Esta vez no gana nadie.' : S.ganadores.length > 3 ? `¡Empate entre ${S.ganadores.length} personas!` : `¡${S.ganadores.length > 1 ? 'Ganan' : 'Gana'} ${this.#juntar(S.ganadores)}!`;
    if (S.fase !== 'sale') return 'Vota ya';
    return !r.total ? 'No ha votado nadie' : !r.primeros.length ? 'No coincidís ni dos' : r.primeros.length > 3 ? `Empate entre ${r.primeros.length}` : r.primeros.length > 1 ? `Empate: ${this.#juntar(r.primeros)}` : `¡${this.#juntar(r.primeros)}!`;
  }
  getPublicState() {
    const S = this.S, r = S.resultado; const l = S.fase === 'elige' ? this.ctx.jugadores().filter((p) => p.conectado) : null;
    return {
      fase: S.fase, nFase: S.nFase, n: S.n, total: S.total, titulo: this.#titulo(), doble: S.n === S.total && S.fase !== 'podio', continuar: S.fase !== 'sale' ? null : S.n < S.total ? 'Siguiente pregunta' : 'Ver el resultado', sinCuenta: S.fase === 'sale',
      pregunta: S.fase === 'podio' ? null : this.#texto(), caras: S.fase === 'podio' ? [] : S.caras.map((id) => ({ id, nombre: this.#nombre(id) })), progreso: l && { hechos: l.filter((p) => p.id in S.votos).length, total: l.length },
      resultado: S.fase === 'sale' ? { votos: r.votos, primeros: r.primeros, total: r.total, aciertan: Object.keys(r.gana).length } : null, ganadores: S.ganadores, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S, e = S.est[id]; if (!this.ctx.jugador(id)) return null;
    return { puede: S.fase === 'elige', hecho: id in S.votos, voto: S.votos[id] ?? null, puntos: e?.puntos || 0, gana: S.fase === 'sale' ? S.resultado.gana[id] || 0 : null, soyYo: S.fase === 'sale' && S.resultado.primeros.includes(id), titulos: S.fase === 'podio' && e ? e.titulos.map((t) => this.ctx.contenido.preguntas.find((p) => p.id === t)?.texto).filter(Boolean) : null };
  }
}
export const crear = (ctx) => new QuienDeNosotros(ctx);
