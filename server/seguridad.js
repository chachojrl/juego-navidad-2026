/** Cabeceras pensadas para HTTP en casa: sin HSTS ni upgrade-insecure-requests. */
export function cabeceras(req, res, next) {
  res.set({
    'Content-Security-Policy': [
      "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:", "font-src 'self'",
      "connect-src 'self' ws: wss:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
}

/** Contador por clave dentro de una ventana de tiempo. */
export class Limite {
  constructor(max, ms) { this.max = max; this.ms = ms; this.mapa = new Map(); }
  #lista(k) {
    const t = Date.now(); const l = (this.mapa.get(k) || []).filter((x) => t - x < this.ms);
    if (l.length) this.mapa.set(k, l); else this.mapa.delete(k);
    return l;
  }
  superado(k) { return this.#lista(k).length >= this.max; }
  apuntar(k) {
    if (this.mapa.size > 5000) for (const c of [...this.mapa.keys()]) this.#lista(c);
    const l = this.#lista(k); l.push(Date.now()); this.mapa.set(k, l);
  }
}

/** Cubo de fichas: permite ráfagas cortas pero frena el envío continuo. */
export class Cubo {
  constructor(rafaga, porSegundo) { this.max = rafaga; this.ritmo = porSegundo; this.fichas = rafaga; this.t = Date.now(); }
  gastar() {
    const t = Date.now();
    this.fichas = Math.min(this.max, this.fichas + ((t - this.t) / 1000) * this.ritmo); this.t = t;
    if (this.fichas < 1) return false;
    this.fichas--; return true;
  }
}
