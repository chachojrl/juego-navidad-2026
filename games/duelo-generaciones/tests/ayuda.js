import fs from 'node:fs';
import { crear } from '../servidor.js';
import { limpiarTexto, clave } from '../../../server/texto.js';

const dir = new URL('../contenido/', import.meta.url);
export const contenido = Object.fromEntries(fs.readdirSync(dir).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))]));

/** Azar reproducible. */
export function semilla(n = 1) { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Partida sin red ni relojes: el test decide cuándo se agota el tiempo. */
export function montar({ jovenes = 1, mayores = 1, opciones = {}, azar = semilla(1), memoria = {} } = {}) {
  const gente = [];
  for (let i = 0; i < jovenes; i++) gente.push({ id: `j${i}`, nombre: `Joven ${i}`, equipo: 'jovenes', conectado: true });
  for (let i = 0; i < mayores; i++) gente.push({ id: `m${i}`, nombre: `Mayor ${i}`, equipo: 'mayores', conectado: true });
  const m = { gente, efectos: [], tiempo: null, reloj: 0, ampliado: 0, terminado: 0, memoria };
  const ctx = {
    opciones: { turnos: 12, ritmo: 1, linea: 4, tutorial: false, ...opciones }, contenido, memoria,
    jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null, azar, limpiarTexto, clave,
    iniciarTiempo: (ms) => { m.tiempo = ms; m.reloj = 0; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo: (ms) => { m.ampliado += ms; },
    transcurrido: () => m.reloj, cambio() {}, efecto: (e) => m.efectos.push(e), terminar: () => { m.terminado++; },
  };
  m.j = crear(ctx); m.ctx = ctx;
  m.empezar = () => { m.j.init(); m.j.start(); return m; };
  m.hacer = (id, tipo, datos = {}) => m.j.onAction(id, tipo, datos);
  /** Fuerza una prueba concreta para el próximo ataque. */
  m.atacar = (tipo, { apuesta = 0 } = {}) => {
    const S = m.j.S; S.bolsa = [tipo];
    m.j.onTimeout();                                   // elegir -> anuncio (opción segura)
    S.tablero[S.ataque.casilla].sorpresa = null; S.ataque.sorpresa = null; S.ataque.valor = S.ataque.nivel * 100;
    m.j.onTimeout();
    if (S.fase === 'apuesta') { for (const p of gente.filter((x) => x.equipo === S.atacante)) m.hacer(p.id, 'votar', { valor: apuesta }); }
    return S;
  };
  m.de = (e) => gente.filter((p) => p.equipo === e);
  return m;
}
