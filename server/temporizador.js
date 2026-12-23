/** Cuenta atrás única por partida, con pausa y ampliación. Manda siempre el servidor. */
export class Temporizador {
  constructor(alAgotarse, aceleracion = 1) {
    this.alAgotarse = alAgotarse;
    this.aceleracion = aceleracion;
    this.parar();
  }
  parar() {
    clearTimeout(this.reloj);
    this.reloj = null; this.total = 0; this.queda = 0; this.desde = 0;
    this.activo = false; this.pausado = this.pausado ?? false;
  }
  iniciar(ms) {
    this.parar();
    this.total = ms / this.aceleracion; this.queda = this.total; this.activo = true;
    if (!this.pausado) this.#armar();
  }
  #armar() {
    this.desde = performance.now();
    this.reloj = setTimeout(() => {
      this.queda = 0; this.activo = false; this.reloj = null;
      this.alAgotarse();
    }, Math.max(0, this.queda));
  }
  restante() {
    if (!this.activo) return 0;
    return this.pausado ? this.queda : Math.max(0, this.queda - (performance.now() - this.desde));
  }
  /** Tiempo consumido de la fase, sin contar pausas y en escala real. */
  transcurrido() { return Math.max(0, this.total - this.restante()) * this.aceleracion; }
  pausar() {
    if (this.pausado) return;
    this.queda = this.restante(); this.pausado = true;
    clearTimeout(this.reloj); this.reloj = null;
  }
  reanudar() {
    if (!this.pausado) return;
    this.pausado = false;
    if (this.activo) this.#armar();
  }
  ampliar(ms) {
    if (!this.activo) return;
    const extra = ms / this.aceleracion;
    this.queda = this.restante() + extra; this.total += extra;
    if (!this.pausado) { clearTimeout(this.reloj); this.#armar(); }
  }
  /** Deja como mucho `ms` reales, sin alterar el tiempo ya consumido. */
  recortar(ms) {
    if (!this.activo) return;
    const sobra = this.restante() - ms;
    if (sobra <= 0) return;
    this.queda = ms; this.total -= sobra;
    if (!this.pausado) { clearTimeout(this.reloj); this.#armar(); }
  }
  estado() {
    return { activo: this.activo, pausado: this.pausado, restante: Math.round(this.restante()), total: Math.round(this.total) };
  }
  serializar() { return { ...this.estado() }; }
  /** Tras un reinicio siempre se vuelve en pausa. */
  restaurar(d) {
    this.parar(); this.pausado = true;
    this.total = d?.total ?? 0; this.queda = d?.restante ?? 0; this.activo = !!d?.activo;
  }
}
