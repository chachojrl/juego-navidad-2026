import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import QRCode from 'qrcode';
import { Server } from 'socket.io';
import { crearConfig, RAIZ } from './config.js';
import { cargarJuegos } from './registro.js';
import { Almacen } from './persistencia.js';
import { GestorSalas, ErrorSala, normalizarCodigo } from './salas.js';
import { Fotos } from './fotos.js';
import { cabeceras, Limite, Cubo } from './seguridad.js';
import { urlBase } from './red.js';

export async function crearApp(extra = {}) {
  const cfg = crearConfig(extra);
  const { juegos, fallidos } = await cargarJuegos(cfg.dirJuegos);
  const publico = path.join(RAIZ, 'public');
  const app = express();
  app.disable('x-powered-by');
  app.use(cabeceras);
  app.use(compression());

  let servidor;
  if (cfg.forzarHttps) {
    if (!cfg.certificado || !cfg.clave) throw new Error('FORCE_HTTPS=true necesita TLS_CERT_FILE y TLS_KEY_FILE. Para jugar en casa déjalo en false.');
    servidor = https.createServer({ cert: fs.readFileSync(path.resolve(RAIZ, cfg.certificado)), key: fs.readFileSync(path.resolve(RAIZ, cfg.clave)) }, app);
  } else servidor = http.createServer(app);
  const puertoReal = () => servidor.address()?.port || cfg.puerto;

  // ---------- Páginas ----------
  const pagina = (f) => (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(publico, f));
  app.get('/', pagina('index.html'));
  app.get('/sala/:codigo', (req, res, next) => (normalizarCodigo(req.params.codigo) ? pagina('sala.html')(req, res) : next()));
  app.get('/pantalla/:codigo', (req, res, next) => (normalizarCodigo(req.params.codigo) ? pagina('pantalla.html')(req, res) : next()));
  for (const p of ['ruleta', 'campanadas', 'privacidad', 'terminos', 'cookies']) app.get(`/${p}`, pagina(`${p}.html`));
  app.get('/qr/:codigo.svg', async (req, res, next) => {
    const c = normalizarCodigo(req.params.codigo);
    if (!c) return next();
    const url = `${urlBase({ host: req.headers.host, cfg, puerto: puertoReal() })}/sala/${c}`;
    try { res.type('svg').set('Cache-Control', 'no-cache').send(await QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' })); }
    catch (e) { next(e); }
  });
  const fotos = new Fotos(cfg.dirDatos);
  app.get('/fotos/:id.jpg', (req, res, next) => { const f = fotos.leer(req.params.id); if (!f) return next(); return res.type('jpeg').set('Cache-Control', 'private, max-age=3600').send(f); });
  const estatico = { index: false, setHeaders: (res) => res.set('Cache-Control', 'no-cache') };
  for (const j of juegos.values()) app.use(`/juegos/${j.id}`, express.static(j.dirCliente, estatico));
  app.use(express.static(publico, { ...estatico, extensions: false }));
  app.use((req, res) => res.status(404).sendFile(path.join(publico, '404.html')));
  app.use((err, req, res, _next) => { // eslint-disable-line
    const estado = err.status >= 400 && err.status < 500 ? 404 : 500;
    if (estado === 500) console.error(err);
    if (!res.headersSent) res.status(estado).sendFile(path.join(publico, '404.html'));
  });

  // ---------- Tiempo real ----------
  const io = new Server(servidor, {
    maxHttpBufferSize: 65_536, pingInterval: 10_000, pingTimeout: 12_000, serveClient: true, perMessageDeflate: false,
    allowRequest: (req, cb) => { // solo páginas servidas por este mismo servidor
      const o = req.headers.origin;
      let vale = !o;
      try { vale ||= new URL(o).host === req.headers.host; } catch { /* origen inválido */ }
      cb(null, vale);
    },
  });
  const catalogo = [...juegos.values()].map((j) => j.manifiesto);
  const almacen = cfg.dirDatos ? new Almacen(cfg.dirDatos) : null;
  const canal = (s) => `sala:${s.codigo}`;
  const enchufes = new Map();     // idJugador -> socket
  const pendientes = new Map();   // agrupa cambios muy seguidos en un solo envío

  const emitir = (sala) => {
    pendientes.delete(sala.codigo);
    if (gestor.salas.get(sala.codigo) !== sala) return;
    const juego = sala.partida?.publico() ?? null;
    const base = sala.publico();
    io.to(`${canal(sala)}:tele`).emit('estado', { sala: base, juego });
    for (const j of sala.jugadores.values()) {
      const s = enchufes.get(j.id);
      if (s) s.emit('estado', { sala: base, juego, yo: { id: j.id, dibujo: j.avatar, foto: !!j.foto, juego: sala.partida?.privado(j.id) ?? null } });
    }
  };
  const gestor = new GestorSalas({
    cfg, juegos, almacen, fotos,
    eventos: {
      cambio: (s) => { if (!pendientes.has(s.codigo)) pendientes.set(s.codigo, setTimeout(() => emitir(s), 25)); },
      efecto: (s, e) => io.to(canal(s)).emit('efecto', e),
      avisar: (s, texto) => io.to(canal(s)).emit('aviso', texto),
      expulsar: (s, id) => { const e = enchufes.get(id); if (e) { e.emit('fuera', 'expulsado'); soltar(e); } },
      cerrar: (s, motivo) => {
        clearTimeout(pendientes.get(s.codigo)); pendientes.delete(s.codigo);
        io.to(canal(s)).emit('fuera', motivo);
        for (const j of s.jugadores.values()) { const e = enchufes.get(j.id); if (e) soltar(e); }
        io.in(canal(s)).socketsLeave([canal(s), `${canal(s)}:tele`]);
      },
    },
  });
  const recuperadas = gestor.recuperar();

  /** Desvincula un socket de su jugador sin tocar la sala. */
  function soltar(socket) {
    const { sala, jugador } = socket.data;
    if (jugador && enchufes.get(jugador.id) === socket) enchufes.delete(jugador.id);
    if (sala) { socket.leave(canal(sala)); socket.leave(`${canal(sala)}:tele`); }
    socket.data.sala = null; socket.data.jugador = null;
  }
  /** Se va de donde estuviera (si estaba) como si se hubiera desconectado. */
  function abandonar(socket) {
    const { sala, jugador } = socket.data; const suyo = jugador && enchufes.get(jugador.id) === socket;
    soltar(socket);
    if (suyo) sala.desconectar(jugador);
  }
  function vincular(socket, sala, jugador) {
    const previo = enchufes.get(jugador.id);
    if (previo && previo !== socket) { previo.emit('fuera', 'otra-pestana'); soltar(previo); }
    if (socket.data.jugador !== jugador) abandonar(socket);
    socket.data.sala = sala; socket.data.jugador = jugador;
    enchufes.set(jugador.id, socket); socket.join(canal(sala));
  }

  const fallosCodigo = new Limite(cfg.maxCodigosFallidos, 60_000);
  const salasPorIp = new Limite(cfg.maxSalasPorIp, 600_000);

  io.on('connection', (socket) => {
    const ip = socket.handshake.address;
    const cubo = new Cubo(cfg.rafagaAcciones, cfg.accionesPorSegundo);
    const url = () => urlBase({ host: socket.handshake.headers.host, cfg, puerto: puertoReal() });
    const buscar = (codigo) => {
      if (fallosCodigo.superado(ip)) throw new ErrorSala('Demasiados intentos con códigos erróneos. Espera un minuto.');
      const s = gestor.buscar(codigo);
      if (!s) { fallosCodigo.apuntar(ip); throw new ErrorSala('No hay ninguna sala con ese código. Compruébalo en la pantalla del anfitrión.'); }
      return s;
    };
    const oir = (evento, fn) => socket.on(evento, (datos, responder) => {
      const resp = typeof responder === 'function' ? responder : typeof datos === 'function' ? datos : () => {};
      if (!cubo.gastar()) return resp({ ok: false, error: 'Vas muy deprisa. Espera un segundo.' });
      const d = datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : {};
      try { return resp({ ok: true, ...(fn(d) || {}) }); }
      catch (e) {
        if (!(e instanceof ErrorSala)) console.error(`Error en ${evento}:`, e);
        return resp({ ok: false, error: e instanceof ErrorSala ? e.message : 'Algo ha fallado. Inténtalo otra vez.' });
      }
    });
    const aqui = () => {
      const { sala, jugador } = socket.data;
      if (!sala || !jugador) throw new ErrorSala('No estás en ninguna sala.');
      return { sala, jugador };
    };
    const ficha = (sala, jugador, token) => ({ codigo: sala.codigo, id: jugador.id, ...(token && { token }), url: url(), catalogo });

    oir('sala:crear', (d) => {
      if (salasPorIp.superado(ip)) throw new ErrorSala('Has creado muchas salas seguidas. Espera unos minutos.');
      const { sala, jugador, token } = gestor.crear(d.nombre);
      salasPorIp.apuntar(ip);
      vincular(socket, sala, jugador); sala.cambio();
      return ficha(sala, jugador, token);
    });
    oir('sala:unirse', (d) => {
      const sala = buscar(d.codigo);
      const { jugador, token } = sala.entrar(d.nombre);
      vincular(socket, sala, jugador); sala.cambio();
      return ficha(sala, jugador, token);
    });
    oir('sala:reconectar', (d) => {
      const sala = buscar(d.codigo);
      const jugador = sala.porToken(d.token);
      if (!jugador) { fallosCodigo.apuntar(ip); return { ok: false, caducada: true, error: 'Tu sesión en esta sala ya no existe. Vuelve a entrar con tu nombre.' }; }
      vincular(socket, sala, jugador); sala.volver(jugador);
      return ficha(sala, jugador);
    });
    oir('sala:existe', (d) => { buscar(d.codigo); });
    oir('tele:conectar', (d) => {
      const sala = buscar(d.codigo);
      abandonar(socket);
      socket.data.sala = sala; socket.join([canal(sala), `${canal(sala)}:tele`]);
      socket.emit('estado', { sala: sala.publico(), juego: sala.partida?.publico() ?? null });
      return { codigo: sala.codigo, url: url(), catalogo };
    });
    oir('sala:equipo', (d) => { const { sala, jugador } = aqui(); sala.elegirEquipo(jugador.id, d.equipo); });
    oir('sala:nombre', (d) => { const { sala, jugador } = aqui(); return { nombre: sala.cambiarNombre(jugador.id, d.nombre) }; });
    oir('sala:avatar', (d) => { const { sala, jugador } = aqui(); sala.elegirAvatar(jugador.id, d.avatar); });
    oir('sala:foto', (d) => { const { sala, jugador } = aqui(); sala.ponerFoto(jugador.id, d.foto ?? null); });
    oir('sala:salir', () => { const { sala, jugador } = aqui(); soltar(socket); sala.quitar(jugador.id); });
    oir('anfitrion', (d) => { const { sala, jugador } = aqui(); sala.ordenar(jugador.id, d.orden, d); });
    oir('juego:accion', (d) => {
      const { sala, jugador } = aqui();
      if (!sala.partida) throw new ErrorSala('No hay ninguna partida en marcha.');
      if (typeof d.tipo !== 'string' || d.tipo.length > 30) throw new ErrorSala('Acción no válida.');
      const datos = d.datos && typeof d.datos === 'object' && !Array.isArray(d.datos) ? d.datos : {};
      const r = sala.partida.accion(jugador.id, d.tipo, datos);
      if (r.error) return { ok: false, error: r.error };
      return {};
    });
    socket.on('disconnect', () => abandonar(socket));
  });

  return {
    cfg, app, io, servidor, gestor, juegos, fallidos, recuperadas,
    escuchar: () => new Promise((ok, mal) => { servidor.once('error', mal); servidor.listen(cfg.puerto, cfg.host, () => { servidor.off('error', mal); ok(puertoReal()); }); }),
    async cerrar() { gestor.guardarTodo(); gestor.destruir(); for (const t of pendientes.values()) clearTimeout(t); await new Promise((ok) => io.close(ok)); },
  };
}
