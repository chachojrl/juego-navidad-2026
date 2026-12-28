import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido } from '../servidor.js';

const contenido = { frases: JSON.parse(fs.readFileSync(new URL('../contenido/frases.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
function montar({ n = 6, opciones = {}, memoria = {}, historial = {}, azar = semilla(3) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, equipo: null, conectado: true })); const m = { gente, tiempo: null, va: 0, terminado: 0, efectos: [] };
  m.j = crear({ opciones: { mangas: 1, vidas: 1, segundos: 15, ritmo: 'anfitrion', ...opciones }, contenido, memoria, historial, azar, limpiarTexto: String, clave: String, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo() {}, transcurrido: () => m.va, cambio() {}, efecto: (e) => m.efectos.push(e), terminar: () => { m.terminado++; } });
  m.j.init(); m.j.start(); m.S = () => m.j.S; m.verdad = () => contenido.frases.find((f) => f.id === m.S().frase).verdad; m.di = (id, valor) => m.j.onAction(id, 'responder', { n: m.S().nFase, valor });
  /** Contestan todos los que siguen: aciertan los de la lista. */
  m.ronda = (bien) => { const v = m.verdad(); for (const id of Object.keys(m.S().vidas).filter((x) => m.S().vidas[x])) assert.ok(m.di(id, bien.includes(id) ? v : !v).ok); assert.equal(m.S().fase, 'veredicto'); };
  return m;
}
test('contenido válido, variado y equilibrado', () => { validarContenido(contenido); const v = contenido.frases.filter((f) => f.verdad).length; assert.ok(contenido.frases.length >= 150 && Math.abs(v / contenido.frases.length - 0.5) < 0.06); assert.throws(() => validarContenido({ frases: contenido.frases.slice(0, 50) })); });
test('quien falla cae, gana la última persona y se reparten puntos', () => {
  const m = montar(); m.ronda(['p0', 'p1', 'p2']); assert.deepEqual(m.j.getPublicState().resultado.caen.map((x) => x.id), ['p3', 'p4', 'p5']); assert.equal(m.tiempo, null); m.j.onTimeout(); assert.match(m.di('p3', true).error, /en pie/);
  assert.ok(m.j.onAction('p3', 'apostar', { valor: 'p1' }).ok); assert.ok(m.j.onAction('p4', 'apostar', { valor: 'p0' }).ok); m.ronda(['p1']); const s = m.j.getPublicState(); assert.deepEqual(s.fin.ganan.map((x) => x.id), ['p1']); assert.deepEqual(s.fin.videntes, ['Persona3']); assert.equal(m.j.getPlayerState('p3').vidente, true); m.j.onTimeout();
  assert.equal(m.S().fase, 'podio'); assert.equal(m.terminado, 1); const r = Object.fromEntries(m.j.getResults().jugadores.map((x) => [x.id, x])); assert.deepEqual([r.p1.puntos, r.p1.gana, r.p0.puntos, r.p3.puntos, r.p4.puntos], [120, true, 10, 30, 0]); assert.equal(m.j.getResults().meritos.racha.p1, 2); assert.equal(m.j.getResults().meritos.vidente.p3, 1);
});
test('la solución y las respuestas ajenas no viajan antes del veredicto', () => {
  const m = montar(); m.di('p0', m.verdad()); const vista = JSON.stringify([m.j.getPublicState(), m.j.getPlayerState('p1')]); assert.ok(!/verdad"|explica|"id":"(fiesta|animales)/.test(vista)); assert.deepEqual(m.j.getPublicState().contestado, ['p0']); assert.equal(m.j.getPublicState().resultado, null); assert.equal(m.j.getPlayerState('p1').respuesta, null);
});
test('si fallan todos, se salvan todos; quien se ha ido, no', () => {
  const m = montar(); m.gente[5].conectado = false; m.j.onPlayerLeave('p5', false); const v = m.verdad(); for (const p of m.gente.slice(0, 5)) m.di(p.id, !v); assert.equal(m.S().fase, 'veredicto'); assert.equal(m.S().resultado.salvados, true); assert.equal(m.j.getPublicState().quedan, 5); assert.equal(m.j.getPlayerState('p5').vive, false);
});
test('reglas de las respuestas', () => { const m = montar(); for (const v of ['si', 1, null, undefined]) assert.ok(m.di('p0', v).error); assert.ok(m.j.onAction('p0', 'responder', { n: 99, valor: true }).error); assert.ok(m.di('p0', true).ok); assert.match(m.di('p0', false).error, /Ya has/); assert.ok(m.j.onAction('p0', 'apostar', { valor: 'p1' }).error); assert.ok(m.j.onAction('x', 'responder', {}).error); assert.ok(m.j.onAction('p0', 'constructor', {}).error); });
test('dos vidas y quince frases como mucho', () => {
  const m = montar({ opciones: { vidas: 2 } }); m.ronda(['p0', 'p1']); assert.equal(m.j.getPublicState().quedan, 6); assert.equal(m.S().resultado.tocados.length, 4); let k = 1; while (!m.S().finManga) { m.j.onTimeout(); m.ronda(['p0', 'p1']); k++; } assert.equal(k, 15); assert.deepEqual(m.S().finManga.ganan, ['p0', 'p1']);
});
test('bolas de nieve: una por frase, dos como mucho por persona y nunca a quien ya ha contestado', () => {
  const m = montar(); m.ronda(['p0', 'p1']); m.j.onTimeout(); const tira = (q, a) => m.j.onAction(q, 'bola', { valor: a }); assert.match(tira('p0', 'p1').error, /caído/); assert.ok(tira('p2', 'p0').ok); assert.deepEqual(m.efectos.at(-1), { tipo: 'bola', a: 'p0', de: 'Persona2', para: 'Persona0' }); assert.ok(tira('p2', 'p0').error); assert.ok(tira('p3', 'p0').ok); assert.match(tira('p4', 'p0').error, /bastante/); assert.ok(tira('p4', 'p5').error);
  m.di('p1', m.verdad()); assert.match(tira('p4', 'p1').error, /contestado/); const x = montar(); x.ronda(['p0', 'p1']); x.j.onTimeout(); x.va = 12500; assert.match(x.j.onAction('p2', 'bola', { valor: 'p0' }).error, /tiempo/);
});
test('apuestas: si cae la tuya, eliges otra', () => {
  const m = montar({ n: 8 }); m.ronda(['p0', 'p1', 'p2', 'p3']); assert.ok(m.j.onAction('p7', 'apostar', { valor: 'p3' }).ok); assert.equal(m.j.getPlayerState('p7').apuesta.vale, 40); assert.ok(m.j.onAction('p7', 'apostar', { valor: 'p2' }).error); m.j.onTimeout(); m.ronda(['p0', 'p1']); assert.equal(m.j.getPlayerState('p7').apuesta, null); assert.ok(m.j.onAction('p7', 'apostar', { valor: 'p6' }).error); assert.ok(m.j.onAction('p7', 'apostar', { valor: 'p0' }).ok);
});
test('mangas nuevas con todos, entrada tardía y salidas', () => {
  const m = montar({ opciones: { mangas: 3 } }); m.gente.push({ id: 'z', nombre: 'Tarde', equipo: null, conectado: true }); m.j.onPlayerJoin('z'); assert.equal(m.j.getPlayerState('z').espera, true); m.ronda(['p0']); m.j.onTimeout(); assert.equal(m.S().manga, 2); assert.equal(m.j.getPublicState().quedan, 7);
  m.gente.splice(0, 1); m.j.onPlayerLeave('p0', true); assert.equal(m.j.getPublicState().quedan, 6); m.j.onHostAction('acortar'); m.j.onTimeout(); assert.equal(m.S().resultado.salvados, true); m.j.onTimeout(); m.ronda(['z']); m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.ok(!m.j.getResults().jugadores.some((x) => x.id === 'p0'));
  const y = montar({ n: 3 }); for (const p of y.gente) { p.conectado = false; } y.j.onTimeout(); assert.equal(y.S().finManga.ganan.length, 0);
});
test('frases sin repetir entre partidas y salas; quitar no cuenta', () => {
  const historial = {}; for (let s = 1; s < 11; s++) { const m = montar({ historial, azar: semilla(s) }); for (let i = 0; i < 13; i++) { m.ronda(['p0', 'p1']); m.j.onTimeout(); } } assert.equal(new Set(historial.vistas).size, historial.vistas.length); assert.equal(historial.vistas.length, 140);
  const m = montar(); const f = m.S().frase; assert.ok(m.j.onHostAction('quitar').ok); assert.notEqual(m.S().frase, f); assert.equal(m.S().n, 1);
});
test('treinta personas, guardar y recuperar, ritmo automático', () => {
  const m = montar({ n: 30, opciones: { ritmo: 'solo' } }); m.ronda(m.gente.slice(0, 15).map((p) => p.id)); assert.equal(m.tiempo, 7000); const d = JSON.parse(JSON.stringify(m.j.serialize())); const x = montar({ n: 30 }); x.j.restore(d); assert.deepEqual(x.j.getPublicState(), m.j.getPublicState()); assert.throws(() => x.j.restore({ fase: 'y' }));
});
