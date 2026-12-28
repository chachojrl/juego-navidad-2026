import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const METODOS = ['init', 'start', 'onAction', 'onTimeout', 'onPlayerJoin', 'onPlayerLeave',
  'onPlayerReconnect', 'getPublicState', 'getPlayerState', 'serialize', 'restore', 'getResults'];

const ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const exigir = (cond, msg) => { if (!cond) throw new Error(msg); };

export function validarManifiesto(m, carpeta) {
  exigir(m && typeof m === 'object', 'manifest.json no es un objeto');
  exigir(m.id === carpeta, `"id" debe coincidir con la carpeta (${carpeta})`);
  for (const c of ['nombre', 'descripcion', 'duracion']) exigir(typeof m[c] === 'string' && m[c], `falta "${c}"`);
  exigir(m.duracionCorta === undefined || (typeof m.duracionCorta === 'string' && m.duracionCorta.length <= 14), '"duracionCorta" debe ser un texto de 14 letras como mucho');
  exigir(Number.isInteger(m.minJugadores) && m.minJugadores >= 1, '"minJugadores" debe ser un entero positivo');
  m.opciones ??= [];
  exigir(Array.isArray(m.opciones), '"opciones" debe ser una lista');
  for (const o of m.opciones) {
    exigir(ID.test(o.id || '') && typeof o.etiqueta === 'string', 'cada opción necesita "id" y "etiqueta"');
    exigir(Array.isArray(o.valores) && o.valores.length > 1, `la opción "${o.id}" necesita "valores"`);
    const vale = (x) => o.valores.some((v) => v.valor === x);
    if (o.tipo === 'varias') { o.minimo ??= 1; exigir(Array.isArray(o.defecto) && o.defecto.length >= o.minimo && o.defecto.every(vale), `el "defecto" de "${o.id}" debe ser una lista de sus valores`); }
    else exigir(vale(o.defecto), `el "defecto" de "${o.id}" no está entre sus valores`);
  }
  m.controles ??= [];
  exigir(Array.isArray(m.controles) && m.controles.every((c) => ID.test(c.id || '') && c.etiqueta), '"controles" necesita "id" y "etiqueta" en cada uno');
  m.premios ??= [];
  exigir(Array.isArray(m.premios) && m.premios.every((p) => ID.test(p.id || '') && ['titulo', 'uno', 'varios'].every((k) => typeof p[k] === 'string' && p[k])), '"premios" necesita "id", "titulo", "uno" y "varios" en cada uno');
  if (m.ayuda) {
    const textos = (l) => Array.isArray(l) && l.every((t) => typeof t === 'string');
    exigir(typeof m.ayuda.objetivo === 'string', '"ayuda" necesita "objetivo"');
    m.ayuda.resumen ??= []; m.ayuda.secciones ??= [];
    exigir(textos(m.ayuda.resumen) && m.ayuda.secciones.every((x) => x.titulo && textos(x.puntos)), '"ayuda": revisa "resumen" y "secciones"');
  }
  if (m.equipos) {
    exigir(Array.isArray(m.equipos) && m.equipos.length >= 2, '"equipos" necesita al menos dos');
    for (const e of m.equipos) { exigir(ID.test(e.id || '') && e.nombre, 'cada equipo necesita "id" y "nombre"'); exigir(e.color === undefined || /^#[0-9a-f]{6}$/i.test(e.color), `el color de "${e.id}" debe ser como #ffc247`); }
    m.minPorEquipo ??= 1;
  }
  return m;
}

function leerJson(archivo) {
  try { return JSON.parse(fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { throw new Error(`${path.basename(archivo)}: ${e.message}`); }
}

/** Contexto de mentira para comprobar que un juego se puede crear. */
const ctxVacio = (contenido) => ({
  opciones: {}, contenido, memoria: {}, historial: {}, jugadores: () => [], jugador: () => null, azar: Math.random,
  iniciarTiempo() {}, pararTiempo() {}, ampliarTiempo() {}, transcurrido: () => 0,
  cambio() {}, efecto() {}, terminar() {}, limpiarTexto: (t) => String(t), clave: (t) => String(t),
});

export async function cargarJuegos(dir, registrar = console) {
  const juegos = new Map(); const fallidos = [];
  let carpetas = [];
  try {
    carpetas = fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !/^[_.]/.test(d.name)).map((d) => d.name).sort();
  } catch (e) { registrar.error(`No se puede leer ${dir}: ${e.message}`); }

  for (const id of carpetas) {
    const base = path.join(dir, id);
    try {
      exigir(ID.test(id), 'el nombre de la carpeta solo admite minúsculas, números y guiones');
      const manifiesto = validarManifiesto(leerJson(path.join(base, 'manifest.json')), id);
      for (const f of ['servidor.js', 'cliente/jugador.js', 'cliente/tele.js', 'cliente/estilos.css']) {
        exigir(fs.existsSync(path.join(base, f)), `falta ${f}`);
      }
      manifiesto.icono = fs.existsSync(path.join(base, 'cliente/icono.svg'));
      const contenido = {};
      const dc = path.join(base, 'contenido');
      if (fs.existsSync(dc)) {
        for (const f of fs.readdirSync(dc).filter((x) => x.endsWith('.json'))) contenido[f.slice(0, -5)] = leerJson(path.join(dc, f));
      }
      const mod = await import(pathToFileURL(path.join(base, 'servidor.js')).href);
      exigir(typeof mod.crear === 'function', 'servidor.js debe exportar crear(ctx)');
      if (mod.validarContenido) mod.validarContenido(contenido);
      const prueba = mod.crear(ctxVacio(contenido));
      const faltan = METODOS.filter((k) => typeof prueba?.[k] !== 'function');
      exigir(!faltan.length, `faltan métodos del contrato: ${faltan.join(', ')}`);
      if (manifiesto.controles.length) for (const k of ['getHostControls', 'onHostAction']) exigir(typeof prueba[k] === 'function', `hay "controles" pero falta ${k}`);
      juegos.set(id, { id, manifiesto, contenido, crear: mod.crear, heredar: mod.heredar, dirCliente: path.join(base, 'cliente') });
    } catch (e) {
      fallidos.push({ id, error: e.message });
      registrar.error(`⚠️  Juego "${id}" desactivado: ${e.message}`);
    }
  }
  return { juegos, fallidos };
}
