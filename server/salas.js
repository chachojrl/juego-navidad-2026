import { randomInt, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { limpiarTexto, clave } from './texto.js';
import { Partida } from './partida.js';
import { AVATARES, avatarLibre } from './avatares.js';
import { limpiarJpeg } from './fotos.js';
import { sumarMeritos, montarGala, seguirGala, verGala, galaValida } from './gala.js';

export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L
export const MAX_NOMBRE = 16;
const resumen = (t) => createHash('sha256').update(String(t)).digest('hex');
export class ErrorSala extends Error {}
const exigir = (c, m) => { if (!c) throw new ErrorSala(m); };

export function normalizarCodigo(c) {
  const x = typeof c === 'string' ? c.slice(0, 20).toUpperCase().replace(/[\s-]/g, '') : '';
  return x.length === 5 && [...x].every((l) => ALFABETO.includes(l)) ? x : null;
}

export class Sala {
  constructor(gestor, codigo) {
    this.gestor = gestor; this.codigo = codigo;
    this.creada = Date.now(); this.actividad = Date.now();
    this.jugadores = new Map();
    this.propietarioId = null; this.anfitrionId = null;
    this.juegoId = null; this.opciones = {}; this.memoria = {}; this.partida = null; this.jugadas = 0;
    this.meritos = {}; this.gala = null; this.caras = 'dibujos';
    this.relevo = null;
  }
  get cfg() { return this.gestor.cfg; }
  get estado() { return this.gala ? 'gala' : !this.partida ? 'vestibulo' : this.partida.terminada ? 'resultados' : 'jugando'; }
  get juego() { return this.gestor.juegos.get(this.juegoId) || null; }

  cambio() { this.actividad = Date.now(); this.gestor.alCambiar(this); }

  // ---------- Jugadores ----------
  #nombreValido(crudo, salvo = null) {
    const nombre = limpiarTexto(crudo, MAX_NOMBRE);
    const k = clave(nombre);
    exigir(k.length > 0, 'Escribe un nombre con alguna letra o número.');
    exigir(![...this.jugadores.values()].some((j) => j.id !== salvo && clave(j.nombre) === k),
      'Ya hay alguien con ese nombre en la sala. Prueba con otro o añade un apodo.');
    return nombre;
  }
  /** Solo antes del primer juego: después, el ranking y los premios ya van con ese nombre. */
  cambiarNombre(id, crudo) {
    const j = this.jugadores.get(id); exigir(j, 'Ya no estás en la sala.');
    exigir(!this.partida && !this.jugadas && !this.gala, 'El nombre solo se puede cambiar antes del primer juego.');
    j.nombre = this.#nombreValido(crudo, id); this.cambio(); return j.nombre;
  }
  entrar(nombreCrudo) {
    const nombre = this.#nombreValido(nombreCrudo);
    const token = randomBytes(24).toString('hex');
    const j = {
      id: randomBytes(5).toString('hex'), nombre, tokenHash: resumen(token), equipo: null, avatar: avatarLibre([...this.jugadores.values()]), puntos: 0, victorias: 0,
      conectado: true, presente: true, entro: Date.now(), gracia: null,
    };
    this.jugadores.set(j.id, j);
    if (!this.propietarioId) { this.propietarioId = j.id; this.anfitrionId = j.id; }
    this.partida?.entra(j.id);
    this.#reanudarSiVacia();
    this.cambio();
    return { jugador: j, token };
  }
  porToken(token) {
    if (typeof token !== 'string' || token.length !== 48) return null;
    const h = Buffer.from(resumen(token));
    return [...this.jugadores.values()].find((j) => timingSafeEqual(h, Buffer.from(j.tokenHash))) || null;
  }
  volver(j) {
    clearTimeout(j.gracia); j.gracia = null;
    const ausente = !j.presente;
    j.conectado = true; j.presente = true;
    if (j.id === this.propietarioId && this.anfitrionId !== j.id) this.anfitrionId = j.id;
    if (j.id === this.anfitrionId) { clearTimeout(this.relevo); this.relevo = null; }
    // Si manda alguien que no está, el relevo ya no tiene por qué esperar a otra desconexión.
    else if (!this.jugadores.get(this.anfitrionId)?.conectado) this.#programarRelevo();
    if (ausente) this.partida?.vuelve(j.id);
    this.#reanudarSiVacia();
    this.cambio();
  }
  desconectar(j) {
    if (!j.conectado) return;
    j.conectado = false;
    if (j.id === this.anfitrionId) this.#programarRelevo();
    clearTimeout(j.gracia);
    j.gracia = setTimeout(() => {
      j.gracia = null; j.presente = false;
      this.partida?.sale(j.id, false);
      this.#pausarSiVacia();
      this.cambio();
    }, this.cfg.msGraciaDesconexion);
    this.cambio();
  }
  #pausarSiVacia() {
    if (this.partida && !this.partida.motivoPausa && !this.partida.terminada && ![...this.jugadores.values()].some((j) => j.presente)) this.partida.pausar('vacia');
  }
  #reanudarSiVacia() { if (this.partida?.motivoPausa === 'vacia') this.partida.reanudar(); }
  #programarRelevo() {
    if (this.relevo) return;
    this.relevo = setTimeout(() => {
      this.relevo = null;
      if (this.jugadores.get(this.anfitrionId)?.conectado) return;
      this.#pasarControl();
      this.cambio();
    }, this.cfg.msRelevoAnfitrion);
  }
  #pasarControl() {
    const s = [...this.jugadores.values()].filter((j) => j.conectado).sort((a, b) => a.entro - b.entro)[0];
    if (s) { this.anfitrionId = s.id; clearTimeout(this.relevo); this.relevo = null; }
  }
  quitar(id) {
    const j = this.jugadores.get(id);
    if (!j) return;
    clearTimeout(j.gracia);
    this.gestor.fotos?.quitar(j.foto);
    this.jugadores.delete(id);
    this.partida?.sale(id, true);
    if (id === this.propietarioId) this.propietarioId = null;
    if (id === this.anfitrionId) {
      this.anfitrionId = null; this.#pasarControl();
      if (!this.anfitrionId) this.anfitrionId = this.jugadores.keys().next().value ?? null;
    }
    this.propietarioId ??= this.anfitrionId;
    if (!this.jugadores.size) { this.gestor.cerrar(this, 'vacia'); return; }
    this.#pausarSiVacia();
    this.cambio();
  }
  elegirAvatar(id, avatar) {
    const j = this.jugadores.get(id); exigir(j && AVATARES.includes(avatar), 'Ese dibujo no existe.');
    if (j.avatar !== avatar) { j.avatar = avatar; this.cambio(); }
  }
  /** Lo que se ve de cada persona: su foto, si el anfitrión ha elegido fotos y la tiene, o su dibujo. */
  cara(j) { return this.caras === 'fotos' && j.foto ? `foto:${j.foto}` : j.avatar; }
  /** `bytes` es la foto ya recortada, o null para quitarla. */
  ponerFoto(id, bytes) {
    const j = this.jugadores.get(id); exigir(j, 'Ya no estás en la sala.'); exigir(!this.gala, 'En la gala no se pueden cambiar las fotos.');
    if (bytes === null) { this.gestor.fotos.quitar(j.foto); j.foto = null; this.cambio(); return; }
    exigir(this.caras === 'fotos', 'El anfitrión ha elegido dibujos.');
    const foto = limpiarJpeg(bytes); exigir(foto, 'Esa foto no vale. Prueba con otra.');
    this.gestor.fotos.quitar(j.foto); j.foto = this.gestor.fotos.poner(foto); this.cambio();
  }
  elegirEquipo(id, equipo, { porAnfitrion = false } = {}) {
    const j = this.jugadores.get(id);
    exigir(j, 'Ese jugador ya no está en la sala.');
    exigir(this.juego?.manifiesto.equipos?.some((e) => e.id === equipo), 'Ese equipo no existe.');
    exigir(porAnfitrion || !j.equipo || this.estado === 'vestibulo', 'Con la partida en marcha solo el anfitrión puede cambiar los equipos.');
    if (j.equipo === equipo) return;
    j.equipo = equipo;
    this.partida?.cambiaEquipo(id);
    this.cambio();
  }

  // ---------- Órdenes del anfitrión ----------
  ordenar(quien, orden, d = {}) {
    exigir(quien === this.anfitrionId, 'Solo el anfitrión puede hacer eso.');
    const p = this.partida;
    exigir(!this.gala || !['juego', 'opcion', 'empezar', 'repartir', 'mover'].includes(orden), 'Terminad primero la gala.');
    switch (orden) {
      case 'juego': {
        exigir(!p, 'Termina primero la partida actual.');
        exigir(this.gestor.juegos.has(d.id), 'Ese juego no está disponible.');
        this.fijarJuego(d.id); break;
      }
      case 'opcion': {
        exigir(!p, 'Las opciones se cambian antes de empezar.');
        const o = this.juego?.manifiesto.opciones.find((x) => x.id === d.id);
        const vale = (x) => o.valores.some((v) => v.valor === x);
        if (o?.tipo === 'varias') {
          exigir(Array.isArray(d.valor) && d.valor.every(vale), 'Esa opción no es válida.');
          exigir(new Set(d.valor).size >= o.minimo, `Deja al menos ${o.minimo}.`);
          this.opciones[o.id] = o.valores.map((v) => v.valor).filter((v) => d.valor.includes(v)); break;
        }
        exigir(o && vale(d.valor), 'Esa opción no es válida.');
        this.opciones[o.id] = d.valor; break;
      }
      case 'caras':
        exigir(!p && !this.gala, 'Eso se cambia en la sala, entre juego y juego.'); exigir(['dibujos', 'fotos'].includes(d.tipo), 'Esa opción no es válida.');
        if (this.caras !== d.tipo) { this.caras = d.tipo; this.#anunciar(d.tipo === 'fotos' ? 'Ahora salen las fotos de cada uno. Ponte la tuya.' : 'Ahora salen los dibujos.'); } break;
      case 'quitarFoto': exigir(this.jugadores.get(d.jugador)?.foto, 'Esa persona no tiene foto.'); this.ponerFoto(d.jugador, null); break;
      case 'empezar': this.empezar(); break;
      case 'pausar': exigir(p && !p.terminada && !p.motivoPausa, 'No hay nada que pausar.'); p.pausar('anfitrion'); break;
      case 'reanudar': exigir(p?.motivoPausa, 'La partida no está en pausa.'); p.reanudar(); break;
      case 'saltar': exigir(p && !p.terminada && !p.motivoPausa, 'Ahora no se puede saltar.');
        // Si alguien está jugando, se avisa y se da un margen: saltar no puede servir para dejar sin respuesta al rival.
        if (p.tiempo.activo && p.pendientes()) {
          exigir(p.tiempo.restante() > this.cfg.msAvisoSalto, 'La fase ya está a punto de cerrarse.');
          p.tiempo.recortar(this.cfg.msAvisoSalto);
          this.#anunciar('El anfitrión cierra esta fase: quedan 5 segundos.');
        } else { p.tiempo.parar(); p.agotar(); }
        break;
      case 'tiempo':
        exigir(p && !p.terminada && p.tiempo.activo, 'Ahora no hay ningún reloj en marcha.');
        p.tiempo.ampliar(30_000); this.#anunciar('El anfitrión da 30 segundos más.'); break;
      case 'control': {
        exigir(p && !p.motivoPausa, 'Ahora no se puede hacer eso.');
        const r = p.control(d.id) || { error: 'Ahora no se puede hacer eso.' };
        exigir(!r.error, r.error); this.#anunciar(r.aviso); break;
      }
      case 'ceder': {
        const j = this.jugadores.get(d.jugador);
        exigir(j?.conectado, 'Esa persona no está conectada.'); exigir(j.id !== quien, 'Ya eres el anfitrión.');
        this.propietarioId = j.id; this.anfitrionId = j.id; clearTimeout(this.relevo); this.relevo = null;
        this.#anunciar(`Ahora el anfitrión es ${j.nombre}.`); break;
      }
      case 'gala':
        exigir(!this.gala, 'La gala ya ha empezado.'); exigir(!p || p.terminada, 'Termina primero la partida actual.'); exigir(this.jugadas > 0, 'Jugad al menos una partida antes de la gala.');
        p?.destruir(); this.partida = null; this.gala = montarGala(this); break;
      case 'seguirGala': {
        exigir(this.gala, 'La gala no ha empezado.'); const v = verGala(this.gala);
        if (d.paso !== v.paso || v.tipo === 'final') break; // un doble toque no abre dos regalos
        this.gestor.alEfecto(this, seguirGala(this.gala)); break;
      }
      case 'vestibulo': if (this.gala) { this.gala = null; break; }
        exigir(p, 'Ya estáis en la sala.'); p.destruir(); this.partida = null; break;
      case 'mover':
        this.elegirEquipo(d.jugador, d.equipo, { porAnfitrion: true });
        if (p) this.#anunciar(`El anfitrión pasa a ${this.jugadores.get(d.jugador).nombre} a ${this.juego.manifiesto.equipos.find((e) => e.id === d.equipo).nombre}.`);
        break;
      case 'repartir': {
        exigir(!p, 'Los equipos se reparten antes de empezar.');
        const eq = this.juego?.manifiesto.equipos; exigir(eq, 'Este juego no va por equipos.');
        const l = [...this.jugadores.values()].map((j) => [randomInt(1e9), j]).sort((x, y) => x[0] - y[0]).map(([, j]) => j); const desde = randomInt(eq.length);
        // Primero quien está conectado: así los presentes quedan igualados.
        [...l.filter((j) => j.conectado), ...l.filter((j) => !j.conectado)].forEach((j, i) => { j.equipo = eq[(i + desde) % eq.length].id; });
        this.#anunciar('Equipos repartidos al azar.'); break;
      }
      case 'expulsar': {
        exigir(this.jugadores.has(d.jugador), 'Ese jugador ya no está en la sala.');
        exigir(d.jugador !== quien, 'No puedes expulsarte: usa «Salir de la sala».');
        exigir(d.jugador !== this.propietarioId, 'No se puede expulsar a quien creó la sala.');
        this.gestor.alExpulsar(this, d.jugador); this.quitar(d.jugador); break;
      }
      case 'cerrar': this.gestor.cerrar(this, 'anfitrion'); return;
      default: exigir(false, 'Orden desconocida.');
    }
    this.cambio();
  }
  /** Lo que toca el anfitrión lo ve toda la sala: así juega sin ventaja. */
  #anunciar(texto) { if (texto) this.gestor.alAvisar(this, texto); }
  fijarJuego(id) {
    if (this.juegoId === id) return;
    this.juegoId = id;
    const m = this.juego.manifiesto;
    this.opciones = Object.fromEntries(m.opciones.map((o) => [o.id, structuredClone(o.defecto)]));
    for (const j of this.jugadores.values()) if (!m.equipos?.some((e) => e.id === j.equipo)) j.equipo = null;
  }
  /** Motivo por el que aún no se puede empezar, o null. */
  impedimento() {
    const m = this.juego?.manifiesto;
    if (!m) return 'Elige un juego.';
    const aqui = [...this.jugadores.values()].filter((j) => j.presente);
    if (aqui.length < m.minJugadores) return `Faltan jugadores: el mínimo es ${m.minJugadores}.`;
    for (const e of m.equipos || []) {
      if (aqui.filter((j) => j.equipo === e.id).length < m.minPorEquipo) return `Falta gente en ${e.nombre} (mínimo ${m.minPorEquipo}).`;
    }
    return null;
  }
  empezar() {
    exigir(!this.partida, 'La partida ya ha empezado.');
    const no = this.impedimento(); exigir(!no, no);
    this.partida = this.#nuevaPartida();
    this.partida.empezar();
  }
  #nuevaPartida() {
    return new Partida(this.juego, this, {
      aceleracion: this.cfg.aceleracion,
      alCambiar: () => this.cambio(),
      alEfecto: (e) => this.gestor.alEfecto(this, e),
      alTerminar: () => this.#cerrarPartida(),
      alFallar: () => queueMicrotask(() => {
        if (!this.partida) return;
        this.partida.destruir(); this.partida = null;
        this.gestor.alAvisar(this, 'El juego ha tenido un problema y volvéis a la sala. Los puntos del ranking siguen a salvo.');
        this.cambio();
      }),
    });
  }
  #cerrarPartida() {
    const r = this.partida.resultados();
    this.jugadas++;
    for (const f of r.jugadores || []) {
      const j = this.jugadores.get(f.id);
      if (!j) continue;
      j.puntos += Math.max(0, Math.round(Number(f.puntos) || 0));
      if (f.gana) j.victorias++;
    }
    sumarMeritos(this, this.juego, r.meritos);
    this.cambio();
  }

  // ---------- Vistas ----------
  publico() {
    const p = this.partida, gala = this.gala && verGala(this.gala); const callar = gala && gala.tipo !== 'final'; // en la gala, los puntos no se saben hasta el podio
    return {
      gala, codigo: this.codigo, estado: this.estado, anfitrionId: this.anfitrionId, juegoId: this.juegoId, opciones: this.opciones, caras: this.caras,
      impedimento: p ? null : this.impedimento(), jugadas: this.jugadas,
      jugadores: [...this.jugadores.values()].map((j) => ({ ...j, avatar: this.cara(j) })).map(({ id, nombre, equipo, avatar, puntos, victorias, conectado }) => ({ id, nombre, equipo, avatar, puntos: callar ? null : puntos, victorias: callar ? null : victorias, conectado })),
      pausa: p?.motivoPausa || null, tiempo: p ? p.tiempo.estado() : null, controles: p ? p.controles() : [],
    };
  }
  serializar() {
    return {
      version: 1, codigo: this.codigo, creada: this.creada, actividad: this.actividad, propietarioId: this.propietarioId,
      anfitrionId: this.anfitrionId, juegoId: this.juegoId, opciones: this.opciones, memoria: this.memoria, jugadas: this.jugadas, meritos: this.meritos, gala: this.gala, caras: this.caras,
      jugadores: [...this.jugadores.values()].map(({ gracia, conectado, presente, ...j }) => j),
      partida: this.partida?.serializar() || null,
    };
  }
  restaurar(d) {
    Object.assign(this, { creada: d.creada, actividad: d.actividad, propietarioId: d.propietarioId, anfitrionId: d.anfitrionId, memoria: d.memoria || {}, jugadas: d.jugadas || 0, meritos: d.meritos || {}, gala: galaValida(d.gala) ? d.gala : null, caras: d.caras === 'fotos' ? 'fotos' : 'dibujos' });
    for (const j of d.jugadores) this.jugadores.set(j.id, { ...j, avatar: AVATARES.includes(j.avatar) ? j.avatar : avatarLibre([...this.jugadores.values()]), foto: this.gestor.fotos?.recuperar(j.foto) ? j.foto : null, conectado: false, presente: false, gracia: null });
    if (this.gestor.juegos.has(d.juegoId)) { this.fijarJuego(d.juegoId); Object.assign(this.opciones, d.opciones); }
    if (d.partida && this.juego) {
      try { const p = this.#nuevaPartida(); p.restaurar(d.partida); this.partida = p; }
      catch (e) { this.partida = null; console.error(`Sala ${this.codigo}: la partida no se pudo recuperar (${e.message}). Se conserva la sala.`); }
    }
    this.#programarRelevo();
  }
  destruir() {
    clearTimeout(this.relevo);
    for (const j of this.jugadores.values()) clearTimeout(j.gracia);
    this.partida?.destruir(); this.partida = null;
  }
}

export class GestorSalas {
  constructor({ cfg, juegos, almacen, fotos = null, eventos = {} }) {
    this.cfg = cfg; this.juegos = juegos; this.almacen = almacen; this.fotos = fotos; this.salas = new Map();
    const h = almacen?.leerHistorial() ?? null; this.historial = h || {}; this.historialNuevo = !h;
    const nada = () => {};
    this.eventos = { cambio: nada, efecto: nada, expulsar: nada, avisar: nada, cerrar: nada, ...eventos };
    this.limpieza = setInterval(() => this.limpiar(), 60_000); this.limpieza.unref();
  }
  /** Memoria de un juego común a todas las salas. No guarda nombres ni datos de nadie. */
  historialDe(id) { return (this.historial[id] ??= {}); }
  alCambiar(s) { if (!this.salas.has(s.codigo)) return; if (s.partida) this.almacen?.programarHistorial(() => this.historial); this.almacen?.programar(s.codigo, () => this.salas.has(s.codigo) && s.serializar()); this.eventos.cambio(s); }
  alEfecto(s, e) { this.eventos.efecto(s, e); }
  alExpulsar(s, id) { this.eventos.expulsar(s, id); }
  alAvisar(s, t) { this.eventos.avisar(s, t); }
  crear(nombre) {
    exigir(this.salas.size < this.cfg.maxSalas, 'Hay demasiadas salas abiertas. Cerrad alguna.');
    let codigo;
    do { codigo = Array.from({ length: 5 }, () => ALFABETO[randomInt(ALFABETO.length)]).join(''); } while (this.salas.has(codigo));
    const sala = new Sala(this, codigo);
    const r = sala.entrar(nombre);      // si el nombre no vale, la sala no llega a existir
    if (this.juegos.size === 1) sala.fijarJuego([...this.juegos.keys()][0]);
    this.salas.set(codigo, sala);
    sala.cambio();
    return { sala, ...r };
  }
  buscar(codigo) { const c = normalizarCodigo(codigo); return (c && this.salas.get(c)) || null; }
  cerrar(sala, motivo) {
    this.salas.delete(sala.codigo); for (const j of sala.jugadores.values()) this.fotos?.quitar(j.foto); sala.destruir(); this.almacen?.borrar(sala.codigo); this.eventos.cerrar(sala, motivo);
  }
  limpiar(ahora = Date.now()) {
    for (const s of [...this.salas.values()]) if (ahora - s.actividad > this.cfg.msInactividad) this.cerrar(s, 'inactividad');
  }
  recuperar() {
    let n = 0;
    for (const d of this.almacen?.leerTodas() || []) {
      try {
        if (this.historialNuevo) for (const [id, m] of Object.entries(d.memoria || {})) this.juegos.get(id)?.heredar?.(m, this.historialDe(id));
        const codigo = normalizarCodigo(d.codigo);
        if (!codigo || this.salas.has(codigo)) continue;
        if (Date.now() - d.actividad > this.cfg.msInactividad) { this.almacen.borrar(codigo); continue; }
        const s = new Sala(this, codigo); s.restaurar(d); this.salas.set(codigo, s); n++;
      } catch (e) { console.error(`Copia no recuperable: ${e.message}`); }
    }
    this.fotos?.limpiar();
    if (this.historialNuevo) this.almacen?.guardarHistorial(this.historial);
    return n;
  }
  guardarTodo() { this.almacen?.cancelar(); this.almacen?.guardarHistorial(this.historial); for (const s of this.salas.values()) this.almacen?.guardar(s.codigo, s.serializar()); }
  destruir() { clearInterval(this.limpieza); this.almacen?.cancelar(); for (const s of this.salas.values()) s.destruir(); }
}
