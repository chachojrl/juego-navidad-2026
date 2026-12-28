// Pinta y adivina: dos personas dibujan la misma palabra a la vez y gana el equipo que la escriba antes.
// Los trazos viajan como efectos, trocito a trocito; el estado lleva el dibujo entero solo cuando cambia algo más.
// La palabra solo la ven quienes dibujan hasta que acaba la ronda. Cumple el contrato común de juegos.
const EQUIPOS = ['estrellas', 'abetos'];
const NOMBRES = { estrellas: 'Estrellas', abetos: 'Abetos' };
const LARGO = 32, MAX_TRAZOS = 500, MAX_PUNTOS = 9000, MAX_TROZO = 120, ANCHO = 1000, ALTO = 750, COLORES = 8, GROSORES = 3, ULTIMOS = 6;
const NIVELES = { facil: [1], mezcla: [1, 2, 2, 3], dificil: [2, 3, 3] };
const TRANSICIONES = { inicio: ['lapices'], lapices: ['pintar', 'podio'], pintar: ['cuadros'], cuadros: ['lapices', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const de = (valor, lista, defecto) => (lista.includes(valor) ? valor : defecto);
const llano = (t) => String(t).normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Sin artículos ni plurales: «los calcetines» y «calcetín» son lo mismo. */
export const raiz = (t) => llano(t).split(' ').filter((w, i, l) => l.length === 1 || !['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'a'].includes(w)).map((w) => w.replace(/(?<=[^aeiou])es$|(?<=[aeiou])s$/, '').replace(/c$/, 'z')).join(' ');
/** ¿Están a una letra de distancia (o dos, si la palabra es larga)? */
export function casi(a, b) {
  const max = b.length >= 8 ? 2 : b.length >= 4 ? 1 : 0; if (!max || Math.abs(a.length - b.length) > max) return false;
  let f = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const g = [i]; for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); f = g; }
  return f[b.length] <= max;
}

export function validarContenido(c) {
  const ids = new Set(), textos = new Set();
  if (!Array.isArray(c.palabras)) throw new Error('falta palabras.json');
  for (const p of c.palabras) {
    if (!p.id || ids.has(p.id)) throw new Error(`palabras.json: id vacío o repetido (${p.id})`);
    if (typeof p.texto !== 'string' || !raiz(p.texto) || p.texto.length > LARGO) throw new Error(`${p.id}: "texto" vacío o demasiado largo`);
    if (![1, 2, 3].includes(p.nivel)) throw new Error(`${p.id}: "nivel" debe ser 1, 2 o 3`);
    if (!Array.isArray(p.acepta) || p.acepta.some((t) => typeof t !== 'string' || !raiz(t))) throw new Error(`${p.id}: "acepta" debe ser una lista de textos`);
    if (textos.has(raiz(p.texto))) throw new Error(`${p.id}: palabra repetida`);
    ids.add(p.id); textos.add(raiz(p.texto));
  }
  for (const n of [1, 2, 3]) if (c.palabras.filter((p) => p.nivel === n).length < 30) throw new Error(`hacen falta al menos 30 palabras de nivel ${n}`);
}

export class PintaYAdivina {
  #accionesDe = { lapices: ['listo'], pintar: ['trazo', 'deshacer', 'borrar', 'intentar'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    const v = () => ({ estrellas: null, abetos: null }); const o = this.ctx.opciones;
    this.S = { fase: 'inicio', nFase: 0, n: 0, total: de(o.rondas, [6, 10, 15], 10), palabra: null, dibuja: v(), listos: {}, trazos: { estrellas: [], abetos: [] }, intentos: [], resultado: null, puntos: { estrellas: 0, abetos: 0 }, turnos: {}, nombres: {}, est: {}, ganador: null, podio: null };
  }
  start() { this.#nuevaRonda(); }
  onAction(id, tipo, datos) {
    const p = this.ctx.jugador(id);
    if (!p) return { error: 'No estás en la partida.' };
    if (!EQUIPOS.includes(p.equipo)) return { error: 'Elige equipo para poder jugar.' };
    if (!this.#accionesDe[this.S.fase]?.includes(tipo)) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    if (datos?.n !== this.S.nFase) return { error: 'Esa ronda ya ha pasado.' };
    const error = this[`accion_${tipo}`](p, datos); // cada acción decide si hace falta reenviar el estado
    return error ? { error } : { ok: true };
  }
  onTimeout() {
    const S = this.S;
    if (S.fase === 'lapices') { if (EQUIPOS.every((e) => S.dibuja[e])) this.#empezar(); else this.#acabar(); }
    else if (S.fase === 'pintar') this.#cerrar(null);
    else if (S.fase === 'cuadros') { if (S.n < S.total) this.#nuevaRonda(); else this.#acabar(); }
  }
  onPlayerJoin() { this.#revisar(); }
  onPlayerReconnect() { this.#revisar(); }
  onTeamChange() { this.#revisar(); }
  onPlayerLeave() { this.#revisar(); }
  hasPending() { return this.S.fase === 'pintar'; }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { puntos: p, est, ganador } = this.S; const max = Math.max(p.estrellas, p.abetos); const sacar = (k) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e[k]]));
    return { ganador, meritos: { vista: sacar('adivina'), artista: sacar('entendidos'), abstracto: sacar('perdidos') }, jugadores: this.#equipados().map((j) => { const gana = max > 0 && p[j.equipo] === max, e = est[j.id]; return { id: j.id, puntos: ((e?.adivina || 0) + (e?.entendidos || 0)) * 50 + (gana ? 150 : 0), gana }; }) };
  }

  // ---------- Controles del anfitrión ----------
  getHostControls() { const S = this.S; return [S.fase === 'lapices' && 'palabra', S.fase === 'lapices' && 'dibujantes', !['inicio', 'podio'].includes(S.fase) && S.n < S.total && 'acortar'].filter(Boolean); }
  onHostAction(id) {
    const S = this.S;
    if (id === 'palabra') { S.palabra = this.#sacarPalabra(); S.listos = {}; this.ctx.cambio(); return { ok: true, aviso: 'El anfitrión cambia la palabra.' }; }
    if (id === 'dibujantes') { for (const e of EQUIPOS) this.#elegir(e, S.dibuja[e]); S.listos = {}; S.palabra = this.#sacarPalabra(); this.ctx.cambio(); return { ok: true, aviso: 'Salen a dibujar otras dos personas.' }; }
    if (id === 'acortar') { S.total = S.n; this.ctx.cambio(); return { ok: true, aviso: 'Esta será la última palabra.' }; }
    return { error: 'Ese control no existe.' };
  }

  // ---------- Acciones ----------
  accion_listo(p) {
    const S = this.S; if (S.dibuja[p.equipo] !== p.id) return 'No te toca dibujar.';
    S.listos[p.id] = true; if (EQUIPOS.every((e) => S.listos[S.dibuja[e]])) this.#empezar(); else this.ctx.cambio(); return undefined;
  }
  /** Un trozo de trazo: `t` es su número y `d`, por qué punto va. Lo que llega repetido o desordenado se descarta. */
  accion_trazo(p, d) {
    const S = this.S; if (S.dibuja[p.equipo] !== p.id) return 'No te toca dibujar.';
    const l = S.trazos[p.equipo]; const { t, d: desde, c, g, p: pts } = d;
    if (!Array.isArray(pts) || !pts.length || pts.length % 2 || pts.length > MAX_TROZO * 2 || !pts.every((x, i) => Number.isInteger(x) && x >= 0 && x <= (i % 2 ? ALTO : ANCHO))) return 'Ese trazo no vale.';
    if (!Number.isInteger(c) || c < 0 || c >= COLORES || !Number.isInteger(g) || g < 0 || g >= GROSORES) return 'Ese trazo no vale.';
    if (l.reduce((a, x) => a + x.p.length / 2, 0) + pts.length / 2 > MAX_PUNTOS || t >= MAX_TRAZOS) return 'No cabe más: borra algo para seguir.';
    if (t === l.length && desde === 0) l.push({ c, g, p: [...pts] }); else if (t === l.length - 1 && desde === l[t].p.length / 2) l[t].p.push(...pts); else return 'Se ha perdido un trozo del dibujo.';
    this.ctx.efecto({ tipo: 'trazo', equipo: p.equipo, n: S.nFase, t, d: desde, c: l[t].c, g: l[t].g, p: pts }); return undefined;
  }
  accion_deshacer(p) { const S = this.S; if (S.dibuja[p.equipo] !== p.id) return 'No te toca dibujar.'; S.trazos[p.equipo].pop(); this.ctx.efecto({ tipo: 'deshacer', equipo: p.equipo, n: S.nFase }); return undefined; }
  accion_borrar(p) { const S = this.S; if (S.dibuja[p.equipo] !== p.id) return 'No te toca dibujar.'; S.trazos[p.equipo] = []; this.ctx.efecto({ tipo: 'borrar', equipo: p.equipo, n: S.nFase }); return undefined; }
  accion_intentar(p, d) {
    const S = this.S; if (EQUIPOS.some((e) => S.dibuja[e] === p.id)) return 'Tú dibujas: que lo adivinen.';
    const texto = this.ctx.limpiarTexto(d.texto, LARGO), k = raiz(texto); if (!k) return 'Escribe una palabra.';
    const w = this.#palabra(); const soluciones = [w.texto, ...w.acepta].map(raiz);
    if (soluciones.includes(k)) { this.#cerrar({ id: p.id, equipo: p.equipo }); return undefined; }
    const x = { texto, nombre: p.nombre, equipo: p.equipo, casi: soluciones.some((s) => casi(k, s)) }; S.intentos.push(x); S.intentos = S.intentos.slice(-ULTIMOS); this.ctx.efecto({ tipo: 'intento', n: S.nFase, ...x }); return undefined;
  }

  // ---------- Interior ----------
  #equipados() { return this.ctx.jugadores().filter((p) => EQUIPOS.includes(p.equipo)); }
  #nombre(id) { return this.ctx.jugador(id)?.nombre || this.S.nombres[id] || 'Alguien'; }
  #est(id) { this.S.nombres[id] = this.#nombre(id); return (this.S.est[id] ??= { adivina: 0, entendidos: 0, perdidos: 0 }); }
  #palabra() { return this.ctx.contenido.palabras.find((p) => p.id === this.S.palabra) || { texto: 'Misterio', acepta: [] }; }
  #ir(fase, s) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++; if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo(); this.ctx.cambio();
  }
  #sacarPalabra() {
    const { memoria, historial, contenido, azar, opciones } = this.ctx; const usadas = (memoria.usadas ??= []), vistas = (historial.vistas ??= []); const niveles = NIVELES[opciones.nivel] || NIVELES.mezcla; const nivel = niveles[Math.floor(azar() * niveles.length)];
    const w = barajar(contenido.palabras.filter((p) => p.nivel === nivel), azar).sort((a, b) => (usadas.indexOf(a.id) - usadas.indexOf(b.id)) || (vistas.indexOf(a.id) - vistas.indexOf(b.id)))[0];
    for (const l of [usadas, vistas]) { const i = l.indexOf(w.id); if (i >= 0) l.splice(i, 1); l.push(w.id); } return w.id;
  }
  /** Sale quien menos ha dibujado. `salvo` evita repetir persona si hay otra. */
  #elegir(e, salvo = null) {
    const S = this.S; const l = barajar(this.#equipados().filter((p) => p.equipo === e && p.conectado), this.ctx.azar).sort((a, b) => (a.id === salvo) - (b.id === salvo) || (S.turnos[a.id] || 0) - (S.turnos[b.id] || 0));
    const id = l[0]?.id || null; S.dibuja[e] = id; if (id) { S.turnos[id] = (S.turnos[id] || 0) + 1; this.#est(id); }
  }
  #nuevaRonda() { const S = this.S; S.n++; Object.assign(S, { listos: {}, trazos: { estrellas: [], abetos: [] }, intentos: [], resultado: null, palabra: this.#sacarPalabra() }); for (const e of EQUIPOS) this.#elegir(e); this.#ir('lapices'); }
  #empezar() { this.#ir('pintar', de(this.ctx.opciones.segundos, [60, 90, 120], 90)); }
  /** Si quien dibuja se va o cambia de equipo, sale otra persona. */
  #revisar() {
    const S = this.S;
    if (['lapices', 'pintar'].includes(S.fase)) for (const e of EQUIPOS) {
      const p = S.dibuja[e] && this.ctx.jugador(S.dibuja[e]); if (p && p.conectado && p.equipo === e) continue;
      const antes = S.dibuja[e]; this.#elegir(e, antes); if (S.dibuja[e] !== antes) S.trazos[e] = [];
    }
    this.ctx.cambio();
  }
  #cerrar(acierto) {
    const S = this.S; if (acierto) { S.puntos[acierto.equipo]++; this.#est(acierto.id).adivina++; }
    for (const e of EQUIPOS) { const d = S.dibuja[e]; if (!d) continue; if (acierto?.equipo === e) this.#est(d).entendidos++; else if (!acierto && S.trazos[e].length) this.#est(d).perdidos++; }
    S.resultado = acierto ? { ...acierto, nombre: this.#nombre(acierto.id) } : { id: null, equipo: null, nombre: null }; this.ctx.efecto({ tipo: acierto ? 'acierto' : 'tiempo' }); this.#ir('cuadros');
  }
  #acabar() {
    const S = this.S, { estrellas: a, abetos: b } = S.puntos; S.ganador = a === b ? null : a > b ? 'estrellas' : 'abetos';
    S.podio = { gente: this.#equipados().map((p) => ({ id: p.id, nombre: p.nombre, equipo: p.equipo, ...this.#est(p.id) })).sort((x, y) => (y.adivina + y.entendidos) - (x.adivina + x.entendidos)) };
    this.#ir('podio'); this.ctx.efecto({ tipo: 'final', equipo: S.ganador }); this.ctx.terminar();
  }

  // ---------- Vistas: la palabra solo la reciben quienes dibujan ----------
  #titulo() {
    const S = this.S, r = S.resultado;
    return { lapices: 'Preparad los lápices', pintar: '¿Qué están dibujando?', cuadros: r?.id ? `¡${r.nombre} lo ha adivinado!` : 'Se acabó el tiempo', podio: S.ganador ? `¡Gana el equipo ${NOMBRES[S.ganador]}!` : '¡Empate! Ganáis los dos equipos.' }[S.fase] || '';
  }
  getPublicState() {
    const S = this.S; const fin = S.fase === 'cuadros'; const hay = ['lapices', 'pintar', 'cuadros'].includes(S.fase);
    return {
      fase: S.fase, nFase: S.nFase, n: S.n, total: S.total, titulo: this.#titulo(), puntos: S.puntos, ganador: S.ganador, podio: S.podio, continuar: fin ? (S.n < S.total ? 'Siguiente palabra' : 'Ver el resultado') : S.fase === 'lapices' ? 'Empezar sin esperar' : null,
      dibuja: hay ? Object.fromEntries(EQUIPOS.map((e) => [e, S.dibuja[e] && { id: S.dibuja[e], nombre: this.#nombre(S.dibuja[e]), listo: !!S.listos[S.dibuja[e]] }])) : null,
      trazos: ['pintar', 'cuadros'].includes(S.fase) ? S.trazos : null, intentos: S.fase === 'pintar' ? S.intentos : [], resultado: fin ? { ...S.resultado, palabra: this.#palabra().texto } : null,
    };
  }
  getPlayerState(id) {
    const S = this.S, p = this.ctx.jugador(id); if (!p || !EQUIPOS.includes(p.equipo)) return { equipo: null, puede: false };
    const dibuja = ['lapices', 'pintar'].includes(S.fase) && S.dibuja[p.equipo] === id;
    return { equipo: p.equipo, dibuja, palabra: dibuja ? this.#palabra().texto : null, puede: dibuja || S.fase === 'pintar', hecho: S.fase === 'lapices' && !!S.listos[id] };
  }
}
export const crear = (ctx) => new PintaYAdivina(ctx);
