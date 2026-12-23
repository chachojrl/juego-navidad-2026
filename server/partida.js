import { randomInt } from 'node:crypto';
import { Temporizador } from './temporizador.js';
import { limpiarTexto, clave } from './texto.js';

const azarSeguro = () => randomInt(0, 2 ** 40) / 2 ** 40;

/** Envuelve un juego cualquiera: le da un contexto y captura sus errores. */
export class Partida {
  constructor(juego, sala, { aceleracion = 1, azar = azarSeguro, alCambiar, alEfecto, alTerminar, alFallar }) {
    Object.assign(this, { juego, sala, alFallar });
    this.motivoPausa = null; this.terminada = false;
    this.tiempo = new Temporizador(() => this.agotar(), aceleracion);
    const vista = (j) => j && { id: j.id, nombre: j.nombre, equipo: j.equipo, conectado: j.presente };
    this.ctx = {
      opciones: { ...sala.opciones }, contenido: juego.contenido,
      memoria: (sala.memoria[juego.id] ??= {}),
      historial: sala.gestor.historialDe(juego.id), // compartido por todas las salas
      jugadores: () => [...sala.jugadores.values()].map(vista),
      jugador: (id) => vista(sala.jugadores.get(id)) || null,
      azar, limpiarTexto, clave,
      iniciarTiempo: (ms) => this.tiempo.iniciar(ms),
      pararTiempo: () => this.tiempo.parar(),
      ampliarTiempo: (ms) => this.tiempo.ampliar(ms),
      transcurrido: () => this.tiempo.transcurrido(),
      cambio: alCambiar, efecto: alEfecto,
      terminar: () => { if (!this.terminada) { this.terminada = true; alTerminar(); } },
    };
    this.logica = juego.crear(this.ctx);
  }
  #llamar(metodo, ...args) {
    try { return this.logica[metodo]?.(...args); }
    catch (e) {
      console.error(`[${this.juego.id}] error en ${metodo}:`, e);
      this.alFallar(metodo, e);
      return undefined;
    }
  }
  empezar() { this.#llamar('init'); this.#llamar('start'); }
  agotar() { this.#llamar('onTimeout'); }
  accion(id, tipo, datos) {
    if (this.motivoPausa) return { error: 'La partida está en pausa.' };
    return this.#llamar('onAction', id, tipo, datos) || { error: 'Esa acción no vale ahora.' };
  }
  entra(id) { this.#llamar('onPlayerJoin', id); }
  sale(id, definitivo) { this.#llamar('onPlayerLeave', id, definitivo); }
  vuelve(id) { this.#llamar('onPlayerReconnect', id); }
  cambiaEquipo(id) { if (this.logica.onTeamChange) this.#llamar('onTeamChange', id); }
  publico() { return this.#llamar('getPublicState'); }
  privado(id) { return this.#llamar('getPlayerState', id); }
  /** ¿Queda gente por jugar en esta fase? (opcional en el contrato) */
  pendientes() { return !!this.logica.hasPending && !!this.#llamar('hasPending'); }
  /** Controles propios del juego que el anfitrión puede usar ahora (opcional). */
  controles() { return (!this.terminada && this.logica.getHostControls && this.#llamar('getHostControls')) || []; }
  control(id) { return this.controles().includes(id) ? this.#llamar('onHostAction', id) : { error: 'Ahora no se puede hacer eso.' }; }
  resultados() { return this.#llamar('getResults') || { jugadores: [] }; }
  pausar(motivo) { this.motivoPausa = motivo; this.tiempo.pausar(); }
  reanudar() { this.motivoPausa = null; this.tiempo.reanudar(); }
  destruir() { this.tiempo.parar(); }
  serializar() {
    return { estado: this.logica.serialize(), tiempo: this.tiempo.serializar(), terminada: this.terminada, motivoPausa: this.motivoPausa };
  }
  restaurar(d) {
    this.terminada = d.terminada; this.tiempo.restaurar(d.tiempo);
    this.motivoPausa = 'reinicio';
    this.logica.restore(d.estado);   // si falla, lo gestiona quien restaura la sala
    if (this.terminada) this.reanudar();
  }
}
