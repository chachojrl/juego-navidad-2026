// Bingo familiar: el servidor saca las bolas, guarda los cartones y comprueba cada canto.
// Lo que queda en el bombo no sale nunca de aquí. Cumple el contrato común de juegos.
const FILAS = 3, COLUMNAS = 5, REPARTO = 20, CANTO = 7, LINEA = 100, BINGO = 300, NUMERO = 5;
const TRANSICIONES = { inicio: ['reparto'], reparto: ['bola'], bola: ['bola', 'cantado', 'reparto', 'podio'], cantado: ['bola', 'reparto', 'podio'], podio: [] };
const barajar = (l, azar) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const de = (valor, lista, defecto) => (lista.includes(valor) ? valor : defecto);
const serie = (n) => Array.from({ length: n }, (_, i) => i + 1);

export function validarContenido(c) {
  if (!c.apodos || typeof c.apodos !== 'object' || Array.isArray(c.apodos)) throw new Error('falta apodos.json');
  for (const [n, t] of Object.entries(c.apodos)) if (!/^\d+$/.test(n) || +n < 1 || +n > 90 || typeof t !== 'string' || !t.trim() || t.length > 30) throw new Error(`apodos.json: revisa el ${n}`);
}
/** Quince números, al menos uno de cada decena. Se ordenan hacia abajo y luego a la derecha: así se encuentran antes. */
export function crearCarton(bolas, azar) {
  const decena = (n) => Math.min(Math.floor(n / 10), bolas / 10 - 1); const todos = barajar(serie(bolas), azar); const l = [];
  for (let d = 0; d < bolas / 10; d++) l.push(todos.find((n) => decena(n) === d));
  for (const n of todos) { if (l.length >= FILAS * COLUMNAS) break; if (!l.includes(n) && l.filter((x) => decena(x) === decena(n)).length < 3) l.push(n); }
  l.sort((a, b) => a - b); return serie(FILAS).map((_, f) => serie(COLUMNAS).map((__, c) => l[c * FILAS + f]));
}

export class Bingo {
  #accionesDe = { reparto: ['otro', 'listo', 'solo', 'marcar'], bola: ['marcar', 'solo', 'cantar'], cantado: ['marcar', 'solo', 'cantar'] };
  constructor(ctx) { this.ctx = ctx; this.S = { fase: 'inicio' }; }

  // ---------- Contrato común ----------
  init() {
    const o = this.ctx.opciones;
    this.S = { fase: 'inicio', nFase: 0, ronda: 0, rondas: de(o.cartones, [1, 2, 3], 1), ritmo: de(o.ritmo, [0, 5, 7, 9], 7), bolas: de(o.bolas, [60, 90], 90), bombo: [], salidas: [], cartones: {}, marcas: {}, solo: {}, listos: {}, linea: null, bingo: null, canto: null, historia: [], nombres: {}, est: {}, ganadores: [], podio: null };
  }
  start() { this.#repartir(); }
  onAction(id, tipo, d) {
    const S = this.S, p = this.ctx.jugador(id); if (!p) return { error: 'No estás en la partida.' };
    if (!this.#accionesDe[S.fase]?.includes(tipo)) return { error: 'Eso ya no se puede hacer: la fase ha cambiado.' };
    if (d?.r !== S.ronda) return { error: 'Ese cartón ya ha pasado.' };
    const error = this[`accion_${tipo}`](p, d); this.ctx.cambio(); return error ? { error } : { ok: true };
  }
  onTimeout() { const S = this.S; if (S.fase === 'reparto' || S.fase === 'bola') this.#sacar(); else if (S.fase === 'cantado') { const { tipo } = S.canto; S.canto = null; if (tipo === 'linea') this.#sacar(); else this.#cerrar(); } }
  onPlayerJoin(id) { if (['reparto', 'bola', 'cantado'].includes(this.S.fase)) { this.#dar(id); this.S.marcas[id] = this.#delCarton(id).filter((n) => this.S.salidas.includes(n)); } this.ctx.cambio(); } // quien llega tarde lleva marcado lo que ya salió
  onPlayerReconnect() { this.ctx.cambio(); }
  onPlayerLeave(id, definitivo) { const S = this.S; if (definitivo) for (const x of [S.cartones, S.marcas, S.solo, S.listos]) delete x[id]; this.#comprobar(); this.ctx.cambio(); }
  hasPending() { return ['reparto', 'cantado'].includes(this.S.fase); }
  serialize() { return this.S; }
  restore(d) { if (!d || !(d.fase in TRANSICIONES)) throw new Error('estado guardado no reconocido'); this.S = d; }
  getResults() {
    const { est, ganadores } = this.S; const sacar = (k) => Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e[k]]));
    return { meritos: { bingos: sacar('bingos'), lineas: sacar('lineas') }, jugadores: this.ctx.jugadores().filter((p) => est[p.id]).map((p) => ({ id: p.id, puntos: est[p.id].puntos, gana: ganadores.includes(p.id) })) };
  }
  getHostControls() { const S = this.S; const vivo = ['reparto', 'bola', 'cantado'].includes(S.fase); return [vivo && S.ritmo && S.ritmo < 13 && 'despacio', vivo && S.ritmo > 4 && 'deprisa', vivo && S.ronda < S.rondas && 'acortar'].filter(Boolean); }
  onHostAction(id) {
    const S = this.S;
    if (id === 'despacio' || id === 'deprisa') { S.ritmo = Math.min(13, Math.max(4, S.ritmo + (id === 'despacio' ? 2 : -2))); this.ctx.cambio(); return { ok: true, aviso: `Ahora sale una bola cada ${S.ritmo} segundos.` }; }
    if (id === 'acortar') { S.rondas = S.ronda; this.ctx.cambio(); return { ok: true, aviso: 'Este será el último cartón.' }; }
    return { error: 'Ese control no existe.' };
  }

  // ---------- Acciones ----------
  accion_otro(p) { if (this.S.listos[p.id]) return 'Ya te has quedado con este cartón.'; this.#dar(p.id); return undefined; }
  accion_listo(p) { this.S.listos[p.id] = true; this.#comprobar(); return undefined; }
  accion_solo(p, d) { const S = this.S; if (d.si !== true) { delete S.solo[p.id]; return undefined; } S.solo[p.id] = true; this.#marcarSolos(); return undefined; }
  accion_marcar(p, d) {
    const S = this.S; if (!this.#delCarton(p.id).includes(d.numero)) return 'Ese número no está en tu cartón.'; if (S.fase === 'reparto') return 'Aún no ha salido ninguna bola.';
    if (S.solo[p.id]) return 'Tu cartón se marca solo.';
    const l = (S.marcas[p.id] ??= []), i = l.indexOf(d.numero); if (d.si === false) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(d.numero); return undefined;
  }
  accion_cantar(p, d) {
    const S = this.S; const que = de(d.que, ['linea', 'bingo'], null); if (!que) return 'Elige línea o bingo.';
    if (que === 'linea' && S.linea && S.canto?.tipo !== 'linea') return 'La línea ya está cantada. Ahora, a por el bingo.';
    if (S.canto && S.canto.tipo !== que) return 'Espera un momento, que están cantando.';
    if (S.canto?.quienes.includes(p.id)) return 'Ya la has cantado.';
    const marcas = S.marcas[p.id] || [], llenas = this.#filas(p.id).filter((f) => f.every((n) => marcas.includes(n))); const vale = (l) => l.every((n) => S.salidas.includes(n));
    if (que === 'linea' ? !llenas.length : llenas.length < FILAS) return que === 'linea' ? 'Aún no tienes ninguna fila entera.' : 'Aún te faltan números.';
    if (que === 'linea' ? !llenas.some(vale) : !llenas.every(vale)) { // se quitan las marcas de más, que es lo que haría cualquiera al repasar
      const mal = llenas.flat().filter((n) => !S.salidas.includes(n)); S.marcas[p.id] = marcas.filter((n) => S.salidas.includes(n)); return `¡Casi! ${mal.length > 1 ? 'Estos no han salido' : 'Este no ha salido'} todavía: ${mal.join(', ')}.`;
    }
    const e = this.#est(p.id); if (que === 'linea') { e.lineas++; e.puntos += LINEA; } else { e.bingos++; e.puntos += BINGO; }
    const primera = !S.canto; if (primera) S.canto = { tipo: que, quienes: [] }; S.canto.quienes.push(p.id); S[que] = S.canto.quienes;
    this.ctx.efecto({ tipo: 'cantado', que, primera }); if (primera) this.#ir('cantado'); return undefined;
  }

  // ---------- Interior ----------
  #nombre(id) { return this.ctx.jugador(id)?.nombre || this.S.nombres[id] || 'Alguien'; }
  #est(id) { this.S.nombres[id] = this.#nombre(id); return (this.S.est[id] ??= { puntos: 0, lineas: 0, bingos: 0 }); }
  #filas(id) { return this.S.cartones[id] || []; }
  #delCarton(id) { return this.#filas(id).flat(); }
  #ir(fase) {
    const S = this.S; if (!TRANSICIONES[S.fase].includes(fase)) throw new Error(`Transición no permitida: ${S.fase} -> ${fase}`);
    S.fase = fase; S.nFase++; const s = { reparto: REPARTO, bola: S.ritmo, cantado: CANTO }[fase] || 0;
    if (s) this.ctx.iniciarTiempo(s * 1000); else this.ctx.pararTiempo(); this.ctx.cambio();
  }
  #dar(id) { this.#est(id); this.S.cartones[id] = crearCarton(this.S.bolas, () => this.ctx.azar()); this.S.marcas[id] = []; }
  #repartir() {
    const S = this.S; S.ronda++; Object.assign(S, { bombo: barajar(serie(S.bolas), () => this.ctx.azar()), salidas: [], cartones: {}, marcas: {}, listos: {}, linea: null, bingo: null, canto: null });
    for (const p of this.ctx.jugadores()) this.#dar(p.id); this.#ir('reparto');
  }
  #comprobar() { const S = this.S; if (S.fase !== 'reparto') return; const l = this.ctx.jugadores().filter((p) => p.conectado); if (l.length && l.every((p) => S.listos[p.id])) this.#sacar(); }
  #marcarSolos() { const S = this.S; for (const id of Object.keys(S.solo)) if (S.cartones[id]) S.marcas[id] = this.#delCarton(id).filter((n) => S.salidas.includes(n)); }
  #sacar() {
    const S = this.S; if (!S.bombo.length) { this.#cerrar(); return; }
    const n = S.bombo.pop(); S.salidas.push(n); this.#marcarSolos(); this.ctx.efecto({ tipo: 'bola', numero: n, apodo: this.#apodo(n) }); this.#ir('bola');
  }
  #apodo(n) { const a = this.ctx.contenido.apodos; return Object.hasOwn(a, String(n)) ? a[String(n)] : null; }
  #cerrar() {
    const S = this.S; for (const id of Object.keys(S.cartones)) if (this.ctx.jugador(id)) this.#est(id).puntos += NUMERO * (S.marcas[id] || []).filter((n) => S.salidas.includes(n)).length;
    const nombres = (l) => (l || []).map((id) => this.#nombre(id)); S.historia.push({ linea: nombres(S.linea), bingo: nombres(S.bingo), bolas: S.salidas.length });
    if (S.ronda < S.rondas) { this.#repartir(); return; }
    const gente = this.ctx.jugadores().filter((p) => S.est[p.id]).map((p) => ({ id: p.id, nombre: p.nombre, ...S.est[p.id] })).sort((a, b) => b.puntos - a.puntos); const max = gente[0]?.puntos || 0;
    S.ganadores = max > 0 ? gente.filter((g) => g.puntos === max).map((g) => g.id) : []; S.podio = { gente }; this.#ir('podio'); this.ctx.efecto({ tipo: 'final' }); this.ctx.terminar();
  }

  // ---------- Vistas ----------
  /** A cuántas personas les falta un solo número para lo que toca cantar. Sin decir quiénes. */
  #casi() {
    const S = this.S; const faltan = (l) => l.filter((n) => !S.salidas.includes(n)).length;
    return Object.keys(S.cartones).filter((id) => this.ctx.jugador(id)?.conectado && (S.linea ? faltan(this.#delCarton(id)) === 1 : this.#filas(id).some((f) => faltan(f) === 1))).length;
  }
  #titulo() {
    const S = this.S; const juntar = (l) => l.map((id) => this.#nombre(id)).join(', ').replace(/, ([^,]*)$/, ' y $1');
    if (S.fase === 'podio') return !S.ganadores.length ? 'Esta vez no gana nadie.' : S.ganadores.length > 3 ? `¡Empate entre ${S.ganadores.length} personas!` : `¡${S.ganadores.length > 1 ? 'Ganan' : 'Gana'} ${juntar(S.ganadores)}!`;
    if (S.fase === 'cantado') return S.canto.tipo === 'linea' ? '¡Línea!' : '¡Bingo!';
    return S.fase === 'reparto' ? 'Mirad vuestro cartón' : S.linea ? 'A por el bingo' : 'A por la línea';
  }
  getPublicState() {
    const S = this.S; const l = S.fase === 'reparto' ? this.ctx.jugadores().filter((p) => p.conectado) : null; const ultima = S.salidas.at(-1) ?? null; const cierto = S.fase !== 'podio';
    return {
      fase: S.fase, nFase: S.nFase, ronda: S.ronda, rondas: S.rondas, titulo: this.#titulo(), bolas: S.bolas, salidas: cierto ? S.salidas : [], ultima: cierto ? ultima : null, apodo: cierto && ultima ? this.#apodo(ultima) : null, casi: S.fase === 'bola' ? this.#casi() : 0,
      hayLinea: !!S.linea, continuar: S.fase === 'bola' ? 'Sacar otra bola' : null, sinCuenta: S.fase !== 'reparto', progreso: l && { hechos: l.filter((p) => S.listos[p.id]).length, total: l.length },
      canto: S.fase === 'cantado' ? { tipo: S.canto.tipo, quienes: S.canto.quienes.map((id) => ({ id, nombre: this.#nombre(id) })) } : null, historia: S.fase === 'podio' ? S.historia : [], ganadores: S.ganadores, podio: S.podio,
    };
  }
  getPlayerState(id) {
    const S = this.S; if (!this.ctx.jugador(id)) return null;
    return { puede: S.fase === 'reparto', hecho: !!S.listos[id], carton: S.fase === 'podio' ? [] : this.#filas(id), marcas: S.marcas[id] || [], solo: !!S.solo[id], hasCantado: !!S.canto?.quienes.includes(id), puntos: S.est[id]?.puntos || 0 };
  }
}
export const crear = (ctx) => new Bingo(ctx);
