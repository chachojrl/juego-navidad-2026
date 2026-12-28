// La mentira: se mezcla la respuesta verdadera con las inventadas y cada uno vota.
// Ni la verdad ni los autores salen del servidor hasta que se destapan. Cumple el contrato común de juegos.
const LARGO = 42, MAX_AUTORES = 6, MIN_OPCIONES = 5, VOTAR = 45, DESTAPAR = 5, PRISA = 12;
const VERDAD = 100, SABIDA = 50, ENGANO = 200;
const TRANSICIONES = { inicio: ['inventar'], inventar: ['picar', 'inventar'], picar: ['descubrir', 'inventar'], descubrir: ['descubrir', 'inventar', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const de = (valor, lista, defecto) => (lista.includes(valor) ? valor : defecto);
/** «El gato», «un gato» y «gato» son lo mismo. */
const nucleo = (k) => k.replace(/^(?:(?:el|la|los|las|lo|un|una|unos|unas|a|al|con|de|del|por|en) )+(?=.)/, '');

export function validarContenido(c) {
  const ids = new Set(), textos = new Set(); const k = (t) => nucleo(String(t).normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase());
  if (!Array.isArray(c.preguntas) || c.preguntas.length < 30) throw new Error('hacen falta al menos 30 preguntas en preguntas.json');
  for (const p of c.preguntas) {
    if (!p.id || ids.has(p.id)) throw new Error(`preguntas.json: id vacío o repetido (${p.id})`);
    for (const [x, max] of [['texto', 120], ['verdad', LARGO], ['explica', 120]]) if (typeof p[x] !== 'string' || !p[x].trim() || p[x].length > max) throw new Error(`${p.id}: "${x}" vacío o demasiado largo`);
    if (!Array.isArray(p.acepta) || p.acepta.some((t) => typeof t !== 'string' || !t)) throw new Error(`${p.id}: "acepta" debe ser una lista de textos`);
    if (!Array.isArray(p.trampas) || p.trampas.length < 3 || p.trampas.some((t) => typeof t !== 'string' || !t || t.length > LARGO)) throw new Error(`${p.id}: hacen falta tres "trampas"`);
    const claves = p.trampas.map(k); if (new Set(claves).size < claves.length || claves.some((t) => [p.verdad, ...p.acepta].map(k).includes(t))) throw new Error(`${p.id}: una trampa se repite o es la verdad`);
    if (textos.has(p.texto.toLowerCase())) throw new Error(`${p.id}: pregunta repetida`);
    ids.add(p.id); textos.add(p.texto.toLowerCase());
  }
}

export class LaMentira {
  #accionesDe = { inventar: ['escribir', 'nose'], picar: ['votar'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    this.S = { fase: 'inicio', nFase: 0, n: 0, total: de(this.ctx.opciones.rondas, [5, 8, 12], 8), pregunta: null, autores: [], textos: {}, prisa: false, opciones: [], votos: {}, orden: [], paso: 0, resultado: null, turnos: {}, nombres: {}, est: {}, ganadores: [], podio: null };
  }
  start() { this.#nuevaPregunta(); }
  onAction(id, tipo, datos) {
    const p = this.ctx.jugador(id);
    if (!p) return { error: 'No estás en la partida.' };
    if (!this.#accionesDe[this.S.fase]?.includes(tipo)) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    if (datos?.n !== this.S.nFase) return { error: 'Esa pregunta ya ha pasado.' };
    const error = this[`accion_${tipo}`](p, datos);
    if (error) return { error };
    this.ctx.cambio();
    return { ok: true };
  }
  onTimeout() {
    const S = this.S;
    if (S.fase === 'inventar') this.#mezclar();
    else if (S.fase === 'picar') this.#contar();
    else if (S.fase === 'descubrir') { if (S.paso < S.orden.length) this.#destapar(); else if (S.n < S.total) this.#nuevaPregunta(); else this.#acabar(); }
  }
  onPlayerJoin() { this.ctx.cambio(); }
  onPlayerReconnect() { this.ctx.cambio(); }
  onPlayerLeave() { this.#comprobar(); this.ctx.cambio(); }
  hasPending() { return ['inventar', 'picar'].includes(this.S.fase); }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { est, ganadores } = this.S; const sacar = (k) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e[k]]));
    return { meritos: { mentiroso: sacar('engana'), olfato: sacar('verdades'), sabelotodo: sacar('sabidas') }, jugadores: this.ctx.jugadores().filter((p) => est[p.id]).map((p) => { const gana = ganadores.includes(p.id); return { id: p.id, puntos: Math.round(est[p.id].puntos / 2) + (gana ? 150 : 0), gana }; }) };
  }

  // ---------- Controles del anfitrión ----------
  getHostControls() { const S = this.S; return [['inventar', 'picar'].includes(S.fase) && 'quitar', !['inicio', 'podio'].includes(S.fase) && S.n < S.total && 'acortar'].filter(Boolean); }
  onHostAction(id) {
    const S = this.S;
    if (id === 'quitar') { S.n--; for (const a of S.autores) S.turnos[a]--; this.#nuevaPregunta(); return { ok: true, aviso: 'El anfitrión cambia la pregunta.' }; }
    if (id === 'acortar') { S.total = S.n; this.ctx.cambio(); return { ok: true, aviso: 'Esta será la última pregunta.' }; }
    return { error: 'Ese control no existe.' };
  }

  // ---------- Acciones ----------
  accion_escribir(p, d) {
    const S = this.S; if (S.textos[p.id]) return 'Ya has contestado.';
    let t = this.ctx.limpiarTexto(d.texto, LARGO).replace(/[\s.…]+$/u, ''); const k = this.#clave(t); if (!k) return 'Escribe algo.';
    t = t.charAt(0).toLocaleUpperCase('es') + t.slice(1); const cierta = this.#esVerdad(k);
    if (!S.autores.includes(p.id)) { S.textos[p.id] = { texto: t, sabe: cierta }; this.#est(p.id); this.#comprobar(); return undefined; }
    // El mismo aviso si coincide con otra mentira que si es la verdad: así no se delata.
    if (cierta || S.autores.some((a) => S.textos[a] && this.#clave(S.textos[a].texto) === k)) return 'Esa respuesta ya está cogida. Inventa otra.';
    S.textos[p.id] = { texto: t }; this.#est(p.id); this.#comprobar(); return undefined;
  }
  accion_nose(p) {
    const S = this.S; if (S.autores.includes(p.id)) return 'Te toca inventar: escribe algo.';
    if (S.textos[p.id]) return 'Ya has contestado.';
    S.textos[p.id] = { texto: null, sabe: false }; this.#comprobar(); return undefined;
  }
  accion_votar(p, d) {
    const S = this.S; const o = Number.isInteger(d.valor) ? S.opciones[d.valor] : null;
    if (!o) return 'Esa respuesta no está en la lista.';
    if (o.autor === p.id) return 'Esa es la tuya. Vota otra.';
    S.votos[p.id] = d.valor; this.#comprobar(); return undefined;
  }

  // ---------- Interior ----------
  #clave(t) { return nucleo(this.ctx.clave(t)); }
  #pregunta() { return this.ctx.contenido.preguntas.find((p) => p.id === this.S.pregunta) || { texto: 'Esta pregunta ya no está.', verdad: 'Nada', acepta: [], trampas: ['Una cosa', 'Otra cosa', 'Un misterio'], explica: '' }; }
  #esVerdad(k) { const p = this.#pregunta(); return [p.verdad, ...p.acepta].some((t) => this.#clave(t) === k); }
  #activos() { return this.ctx.jugadores().filter((p) => p.conectado); }
  #nombre(id) { return this.ctx.jugador(id)?.nombre || this.S.nombres[id] || 'Alguien'; }
  #est(id) { this.S.nombres[id] = this.#nombre(id); return (this.S.est[id] ??= { puntos: 0, verdades: 0, engana: 0, sabidas: 0, mentiras: 0 }); }
  #ir(fase, s) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++; if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo(); this.ctx.cambio();
  }
  #tiempoInventar() { return de(this.ctx.opciones.inventar, [50, 75, 120], 75); }
  #nuevaPregunta() {
    const S = this.S, { memoria, historial, contenido, azar } = this.ctx; const usadas = (memoria.usadas ??= []), vistas = (historial.vistas ??= []);
    const q = barajar(contenido.preguntas, azar).sort((a, b) => (usadas.indexOf(a.id) - usadas.indexOf(b.id)) || (vistas.indexOf(a.id) - vistas.indexOf(b.id)))[0];
    for (const l of [usadas, vistas]) { const i = l.indexOf(q.id); if (i >= 0) l.splice(i, 1); l.push(q.id); }
    const gente = barajar(this.#activos(), azar); const cuantos = gente.length <= MAX_AUTORES + 1 ? gente.length : MAX_AUTORES; for (const p of gente) this.#est(p.id);
    // Quien menos veces ha escrito va antes.
    const autores = gente.sort((a, b) => (S.turnos[a.id] || 0) - (S.turnos[b.id] || 0)).slice(0, cuantos).map((p) => p.id); for (const a of autores) S.turnos[a] = (S.turnos[a] || 0) + 1;
    Object.assign(S, { pregunta: q.id, autores, textos: {}, prisa: false, opciones: [], votos: {}, orden: [], paso: 0, resultado: null }); S.n++; this.#ir('inventar', this.#tiempoInventar());
  }
  #comprobar() {
    const S = this.S, l = this.#activos(); if (!l.length) return;
    if (S.fase === 'picar') { if (l.every((p) => p.id in S.votos)) this.#contar(); return; }
    if (S.fase !== 'inventar') return;
    if (l.every((p) => S.textos[p.id])) { this.#mezclar(); return; }
    // Con todas las mentiras escritas, a los demás les quedan unos segundos.
    if (!S.prisa && l.every((p) => !S.autores.includes(p.id) || S.textos[p.id]) && this.#tiempoInventar() * 1000 - this.ctx.transcurrido() > PRISA * 1000) { S.prisa = true; this.ctx.iniciarTiempo(PRISA * 1000); }
  }
  #mezclar() {
    const S = this.S, { azar } = this.ctx, p = this.#pregunta(); const l = [{ texto: p.verdad, autor: null, verdad: true }, ...S.autores.filter((a) => S.textos[a] && this.ctx.jugador(a)).map((a) => ({ texto: S.textos[a].texto, autor: a, verdad: false }))];
    for (const t of barajar(p.trampas, azar)) if (l.length < MIN_OPCIONES && !l.some((o) => this.#clave(o.texto) === this.#clave(t))) l.push({ texto: t, autor: null, verdad: false });
    S.opciones = barajar(l, azar); this.#ir('picar', VOTAR);
  }
  #contar() {
    const S = this.S; const votantes = (i) => Object.keys(S.votos).filter((id) => S.votos[id] === i && this.ctx.jugador(id)); const gente = new Set([...this.#activos().map((p) => p.id), ...Object.keys(S.votos)]);
    const ganado = {}; const dar = (id, n) => { this.#est(id).puntos += n; ganado[id] = (ganado[id] || 0) + n; };
    S.opciones.forEach((o, i) => {
      o.pican = votantes(i);
      if (o.verdad) for (const id of o.pican) { this.#est(id).verdades++; dar(id, VERDAD); }
      else if (o.autor) { const posibles = [...gente].filter((id) => id !== o.autor).length; const e = this.#est(o.autor); e.mentiras++; e.engana += o.pican.length; if (o.pican.length) dar(o.autor, Math.max(10, Math.round((ENGANO / 10) * (o.pican.length / posibles)) * 10)); }
    });
    const saben = Object.keys(S.textos).filter((id) => S.textos[id].sabe && this.ctx.jugador(id)); for (const id of saben) { this.#est(id).sabidas++; dar(id, SABIDA); }
    // Primero las mentiras con votos, de menos a más; la verdad, siempre al final.
    S.orden = S.opciones.map((o, i) => i).filter((i) => !S.opciones[i].verdad && S.opciones[i].pican.length).sort((a, b) => S.opciones[a].pican.length - S.opciones[b].pican.length); S.orden.push(S.opciones.findIndex((o) => o.verdad));
    S.resultado = { ganado, saben }; S.paso = 0; this.#destapar();
  }
  #destapar() { const S = this.S; S.paso++; const fin = S.paso === S.orden.length; this.ctx.efecto({ tipo: fin ? 'verdad' : 'mentira' }); this.#ir('descubrir', fin ? 0 : DESTAPAR); }
  #acabar() {
    const S = this.S; const gente = this.ctx.jugadores().filter((p) => S.est[p.id]).map((p) => ({ id: p.id, nombre: p.nombre, ...S.est[p.id] })).sort((a, b) => b.puntos - a.puntos); const max = gente[0]?.puntos || 0;
    S.ganadores = max > 0 ? gente.filter((g) => g.puntos === max).map((g) => g.id) : []; S.podio = { gente }; this.#ir('podio'); this.ctx.efecto({ tipo: 'final' }); this.ctx.terminar();
  }

  // ---------- Vistas ----------
  #titulo() {
    const S = this.S, l = S.ganadores.map((id) => this.#nombre(id));
    if (S.fase === 'podio') return !l.length ? 'Esta vez no gana nadie.' : l.length > 3 ? `¡Empate entre ${l.length} personas!` : `¡${l.length > 1 ? 'Ganan' : 'Gana'} ${l.join(', ').replace(/, ([^,]*)$/, ' y $1')}!`;
    return { inventar: 'Inventad un final creíble', picar: '¿Cuál es la verdad?', descubrir: S.paso < S.orden.length ? 'Era mentira…' : 'La verdad' }[S.fase] || '';
  }
  getPublicState() {
    const S = this.S, p = this.#pregunta(); const abierta = S.fase === 'descubrir', fin = abierta && S.paso === S.orden.length; const l = this.#activos(); const hecho = (x) => (S.fase === 'picar' ? x.id in S.votos : !!S.textos[x.id]);
    const ver = (o, i) => { const si = fin || (abierta && S.orden.slice(0, S.paso).includes(i)); return { texto: o.texto, abierta: si, ...(si && { verdad: o.verdad, autor: o.autor ? this.#nombre(o.autor) : null, pican: o.pican.map((id) => this.#nombre(id)) }) }; };
    return {
      fase: S.fase, nFase: S.nFase, titulo: this.#titulo(), n: S.n, total: S.total, continuar: !fin ? null : S.n < S.total ? 'Siguiente pregunta' : 'Ver el resultado', pregunta: S.fase === 'podio' || !S.pregunta ? null : p.texto,
      autores: S.fase === 'inventar' ? S.autores.map((id) => ({ id, nombre: this.#nombre(id), listo: !!S.textos[id] })) : null, progreso: ['inventar', 'picar'].includes(S.fase) ? { hechos: l.filter(hecho).length, total: l.length } : null,
      opciones: S.opciones.length && S.fase !== 'podio' ? S.opciones.map(ver) : null, ahora: abierta ? S.orden[S.paso - 1] : null, fin, explica: fin ? p.explica : null, sinCuenta: abierta, saben: fin ? S.resultado.saben.map((id) => this.#nombre(id)) : null, ganadores: S.ganadores, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S; if (!this.ctx.jugador(id)) return null; const autor = S.autores.includes(id), t = S.textos[id]; const fin = S.fase === 'descubrir' && S.paso === S.orden.length; const mia = S.opciones.findIndex((o) => o.autor === id);
    return {
      autor, puede: ['inventar', 'picar'].includes(S.fase), hecho: S.fase === 'picar' ? id in S.votos : !!t, escrito: t ? { texto: t.texto } : null, mia: mia < 0 ? null : mia, voto: S.votos[id] ?? null,
      puntos: (S.est[id]?.puntos || 0) - (S.fase === 'descubrir' && !fin ? S.resultado.ganado[id] || 0 : 0), ganado: fin ? S.resultado.ganado[id] || 0 : null, sabia: fin && S.resultado.saben.includes(id),
    };
  }
}
export const crear = (ctx) => new LaMentira(ctx);
