// Plantilla de juego: "¿qué elegirá la mayoría?". Puntúa quien coincide con la opción más votada.
// Copia esta carpeta, cámbiale el nombre y edita. La guía completa está en CREAR_JUEGO.md.
const FASES = { pregunta: { segundos: 15, acciones: ['votar'] }, resultado: { segundos: 6, acciones: [] }, final: { segundos: 0, acciones: [] } };

class MiJuego {
  constructor(ctx) { this.ctx = ctx; this.S = null; }

  /** Prepara el estado inicial. Debe poder convertirse en JSON. */
  init() { this.S = { fase: 'pregunta', ronda: 0, votos: {}, puntos: {}, ganadora: null }; }
  start() { this.#siguiente(); }

  onAction(id, tipo, datos) {
    const S = this.S;
    if (!FASES[S.fase].acciones.includes(tipo)) return { error: 'Eso no se puede hacer ahora.' };
    if (datos.opcion !== 0 && datos.opcion !== 1) return { error: 'Opción no válida.' };
    if (id in S.votos) return { error: 'Ya has votado.' };
    S.votos[id] = datos.opcion;
    this.ctx.cambio();
    this.#comprobar();
    return { ok: true };
  }
  onTimeout() { if (this.S.fase === 'pregunta') this.#resolver(); else if (this.S.fase === 'resultado') this.#siguiente(); }
  onPlayerJoin() { this.ctx.cambio(); }
  onPlayerLeave() { this.#comprobar(); }
  onPlayerReconnect() { this.ctx.cambio(); }

  /** Lo que ve todo el mundo, también la tele. ¡Aquí no pongas secretos! */
  getPublicState() {
    const S = this.S; const p = this.#pregunta();
    return { fase: S.fase, ronda: S.ronda, texto: p.texto, opciones: p.opciones, votos: Object.keys(S.votos).length, ganadora: S.fase === 'resultado' ? S.ganadora : null, puntos: S.fase === 'final' ? S.puntos : null };
  }
  /** Lo que ve solo esa persona. */
  getPlayerState(id) { return { voto: this.S.votos[id] ?? null, puntos: this.S.puntos[id] || 0 }; }

  serialize() { return this.S; }
  restore(datos) { this.S = datos; }
  /** Puntos que se suman al ranking de la sala. */
  getResults() {
    const max = Math.max(0, ...Object.values(this.S.puntos));
    return { jugadores: Object.entries(this.S.puntos).map(([id, puntos]) => ({ id, puntos, gana: puntos === max && max > 0 })) };
  }

  #pregunta() { const l = this.ctx.contenido.preguntas; return l[(Math.max(1, this.S.ronda) - 1) % l.length]; }
  #ir(fase) { this.S.fase = fase; if (FASES[fase].segundos) this.ctx.iniciarTiempo(FASES[fase].segundos * 1000); else this.ctx.pararTiempo(); this.ctx.cambio(); }
  #siguiente() {
    if (this.S.ronda >= this.ctx.opciones.rondas) { this.#ir('final'); this.ctx.terminar(); return; }
    this.S.ronda++; this.S.votos = {}; this.#ir('pregunta');
  }
  #comprobar() {
    const aqui = this.ctx.jugadores().filter((j) => j.conectado);
    if (this.S.fase === 'pregunta' && aqui.length && aqui.every((j) => j.id in this.S.votos)) this.#resolver();
  }
  #resolver() {
    const S = this.S; const n = [0, 0]; for (const v of Object.values(S.votos)) n[v]++;
    S.ganadora = n[0] === n[1] ? null : n[0] > n[1] ? 0 : 1;
    for (const [id, v] of Object.entries(S.votos)) if (v === S.ganadora) S.puntos[id] = (S.puntos[id] || 0) + 100;
    this.#ir('resultado');
  }
}
export const crear = (ctx) => new MiJuego(ctx);
