import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido } from '../servidor.js';
import { limpiarTexto, clave } from '../../../server/texto.js';

const contenido = { preguntas: JSON.parse(fs.readFileSync(new URL('../contenido/preguntas.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
/** Partida sin red ni relojes: el test decide cuándo se agota el tiempo. */
function montar({ n = 6, opciones = {}, memoria = {}, historial = {}, azar = semilla(5) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, equipo: i % 2 ? 'abetos' : 'estrellas', conectado: true })); const m = { gente, tiempo: null, terminado: 0 };
  m.j = crear({
    opciones: { rondas: 12, historia: 0, temas: ['infancia', 'gustos', 'anecdotas', 'navidad', 'imagina'], ...opciones }, contenido, memoria, historial, azar, limpiarTexto, clave, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo() {}, transcurrido: () => 0, cambio() {}, efecto() {}, terminar: () => { m.terminado++; },
  });
  m.hacer = (id, t, d = {}) => m.j.onAction(id, t, d); m.j.init(); m.j.start(); m.S = () => m.j.S; m.q = (id) => m.j.getPlayerState(id).hoja.pregunta;
  m.escribir = (id, texto) => m.hacer(id, 'escribir', { pregunta: m.q(id).id, texto });
  m.llenar = () => { for (const p of gente) for (let k = 0; m.S().fase === 'secretos' && m.q(p.id); k++) assert.ok(m.escribir(p.id, `Respuesta ${p.id}-${k}`).ok); return m; };
  m.autor = () => m.S().carta.autor; m.votar = (id, valor) => m.hacer(id, 'votar', { n: m.S().nFase, valor });
  m.otro = (id) => m.S().carta.opciones.find((o) => o !== m.autor() && o !== id);
  /** Votan todos: aciertan quienes estén en la lista. */
  m.ronda = (bien = []) => { for (const p of gente) if (m.S().fase === 'votar' && p.conectado && p.id !== m.autor()) assert.ok(m.votar(p.id, bien.includes(p.id) ? m.autor() : m.otro(p.id)).ok); };
  return m;
}

test('contenido válido y suficiente', () => { validarContenido(contenido); assert.ok(contenido.preguntas.length >= 100); assert.throws(() => validarContenido({ preguntas: contenido.preguntas.slice(0, 30) })); });
test('partida completa: salen todos antes de repetir y termina en podio', () => {
  const m = montar().llenar(); const autores = []; assert.equal(m.S().total, 12);
  while (m.S().fase !== 'podio') { autores.push(m.autor()); assert.ok(m.S().carta.opciones.includes(m.autor())); assert.equal(new Set(m.S().carta.opciones).size, 6); m.ronda(m.gente.filter((p) => p.equipo === 'abetos').map((p) => p.id)); assert.equal(m.S().fase, 'revelar'); assert.equal(m.tiempo, null); m.j.onTimeout(); }
  assert.equal(autores.length, 12); assert.equal(new Set(autores.slice(0, 6)).size, 6); assert.ok(autores.every((a, i) => !i || a !== autores[i - 1])); assert.equal(m.S().ganador, 'abetos'); assert.equal(m.terminado, 1);
  assert.ok(m.j.getResults().jugadores.every((j) => j.gana === (m.gente.find((p) => p.id === j.id).equipo === 'abetos')));
});
test('el autor es secreto hasta la revelación, y solo lo sabe él', () => {
  const m = montar().llenar(); const a = m.autor(); const vista = (id) => JSON.stringify([m.j.getPublicState(), m.j.getPlayerState(id)]); const s = m.j.getPublicState();
  assert.ok(!('autor' in s.carta)); assert.equal(s.resultado, null); assert.equal(m.j.getPlayerState(a).papel, 'autor');
  const demas = m.gente.filter((p) => p.id !== a); assert.equal(new Set(demas.map((p) => JSON.stringify({ ...m.j.getPlayerState(p.id), equipo: 0 }))).size, 1); for (const p of demas) assert.ok(!/"autor"|autorId/.test(vista(p.id)));
  m.ronda(); assert.equal(m.j.getPublicState().resultado.autor.id, a);
});
test('al escribir: turnos de preguntas, limpieza, nombre propio y cambio de pregunta', () => {
  const m = montar(); const q = m.q('p0'); for (const t of ['', '  ', null, {}, '!!!']) assert.ok(m.escribir('p0', t).error, String(t)); assert.match(m.escribir('p0', 'Pues soy PERSONÁ0, claro').error, /nombre/);
  assert.ok(m.hacer('p0', 'cambiar', { pregunta: q.id }).ok); assert.notEqual(m.q('p0').id, q.id); assert.ok(m.hacer('p0', 'escribir', { pregunta: q.id, texto: 'Tarde' }).error);
  assert.ok(m.escribir('p0', `<b>hola</b>${'x'.repeat(300)}`).ok); assert.ok(m.S().hojas.p0[0].texto.length <= 90); assert.ok(!JSON.stringify([m.j.getPublicState(), m.j.getPlayerState('p1')]).includes('hola')); assert.ok(m.hacer('p0', 'votar', {}).error);
});
test('votos: reglas y cambio de opinión', () => {
  const m = montar().llenar(); const a = m.autor(); assert.match(m.votar(a, m.otro(a)).error, /disimula/); const p = m.gente.find((x) => x.id !== a).id;
  assert.ok(m.votar(p, p).error); for (const v of ['nadie', null, 3, ['p1']]) assert.ok(m.votar(p, v).error); assert.ok(m.hacer(p, 'votar', { n: 0, valor: a }).error);
  assert.ok(m.votar(p, m.otro(p)).ok); assert.ok(m.votar(p, a).ok); m.j.onTimeout(); assert.deepEqual(m.S().resultado.aciertan, [p]);
});
test('puntos por porcentaje y premio por despistar', () => {
  const m = montar().llenar(); const a = m.gente.find((p) => p.id === m.autor()); const suyos = m.gente.filter((p) => p.equipo === a.equipo && p !== a), otros = m.gente.filter((p) => p.equipo !== a.equipo); const riv = otros[0].equipo;
  m.ronda([suyos[0].id]); let r = m.S().resultado; assert.equal(r.bono, a.equipo); assert.equal(r.puntos[a.equipo], 100); assert.equal(r.puntos[riv], 0); m.j.onTimeout();
  const b = m.gente.find((p) => p.id === m.autor()); const contra = m.gente.filter((p) => p.equipo !== b.equipo); m.ronda([contra[0].id]); r = m.S().resultado; assert.equal(r.bono, null); assert.equal(r.puntos[contra[0].equipo], 30);
});
test('si no vota nadie no hay premio, y sin respuestas la partida acaba en empate', () => {
  const m = montar().llenar(); m.j.onTimeout(); assert.deepEqual(m.S().puntos, { estrellas: 0, abetos: 0 }); const x = montar(); x.j.onTimeout(); assert.equal(x.S().fase, 'podio'); assert.equal(x.S().ganador, null); assert.ok(x.j.getResults().jugadores.every((j) => !j.gana));
});
test('se va gente: no se espera a quien falta ni salen respuestas de quien dejó la sala', () => {
  const m = montar(); for (const p of m.gente.slice(1)) while (m.S().fase === 'secretos' && m.q(p.id)) m.escribir(p.id, `De ${p.id.toUpperCase()}x`); m.gente[0].conectado = false; m.j.onPlayerLeave('p0', false); assert.equal(m.S().fase, 'votar');
  const fuera = m.gente.find((p) => p.id !== m.autor() && p.id !== 'p0'); m.gente.splice(m.gente.indexOf(fuera), 1); m.j.onPlayerLeave(fuera.id, true);
  let k = 0; while (m.S().fase !== 'podio' && k++ < 60) { if (m.S().fase === 'votar') assert.notEqual(m.autor(), fuera.id); m.j.onTimeout(); } assert.equal(m.S().fase, 'podio');
  const y = montar().llenar(); const a = y.gente.find((p) => p.id === y.autor()); y.gente.splice(y.gente.indexOf(a), 1); y.j.onPlayerLeave(a.id, true); y.ronda(); assert.equal(y.j.getPublicState().resultado.autor.nombre, a.nombre);
});
test('grupos: 4 y 30 personas, y entrada tardía', () => {
  const c = montar({ n: 4, opciones: { rondas: 30 } }).llenar(); assert.equal(c.S().total, 20); assert.equal(c.S().carta.opciones.length, 4);
  const g = montar({ n: 30, opciones: { rondas: 30 } }).llenar(); assert.equal(g.S().total, 30); assert.equal(new Set(g.S().cola.map((x) => x.pregunta)).size, 29); const l = new Set(); while (g.S().fase !== 'podio') { l.add(g.autor()); g.j.onTimeout(); g.j.onTimeout(); } assert.equal(l.size, 30);
  const t = montar(); t.gente.push({ id: 'z', nombre: 'Tarde', equipo: null, conectado: true }); t.j.onPlayerJoin('z'); assert.equal(t.j.getPlayerState('z').equipo, null); t.gente.at(-1).equipo = 'abetos'; t.j.onTeamChange('z'); assert.ok(t.q('z'));
});
test('temas elegidos y sin repetir preguntas entre partidas', () => {
  const m = montar({ opciones: { temas: ['navidad'] } }); assert.ok(m.S().dadas.every((id) => id.startsWith('navidad')));
  const historial = {}; const ids = [1, 2, 3, 4].flatMap((s) => montar({ historial, azar: semilla(s) }).S().dadas); assert.equal(new Set(ids).size, ids.length);
});
test('controles del anfitrión: quitar no delata y acortar cierra', () => {
  const m = montar().llenar(); const c = m.S().carta; const r = m.j.onHostAction('quitar'); assert.ok(!r.aviso.includes(c.texto) && !/Persona/.test(r.aviso)); assert.notEqual(m.S().carta.texto, c.texto); assert.equal(m.S().n, 1); assert.equal(m.S().total, 11); assert.deepEqual(m.S().puntos, { estrellas: 0, abetos: 0 });
  assert.ok(m.j.hasPending()); m.j.onHostAction('acortar'); m.ronda(); assert.equal(m.j.getPublicState().ultima, true); m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.deepEqual(m.j.getHostControls(), []); assert.ok(m.j.onHostAction('x').error);
});
test('guardar y recuperar', () => { const m = montar().llenar(); m.votar(m.gente.find((p) => p.id !== m.autor()).id, m.autor()); const d = JSON.parse(JSON.stringify(m.j.serialize())); const x = montar(); x.j.restore(d); assert.deepEqual(x.j.getPublicState(), m.j.getPublicState()); assert.throws(() => x.j.restore({ fase: 'y' })); });
