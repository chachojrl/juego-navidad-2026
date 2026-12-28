import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido } from '../servidor.js';
import { limpiarTexto, clave } from '../../../server/texto.js';

const contenido = { preguntas: JSON.parse(fs.readFileSync(new URL('../contenido/preguntas.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
function montar({ n = 6, opciones = {}, memoria = {}, historial = {}, azar = semilla(3) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, equipo: null, conectado: true })); const m = { gente, tiempo: null, va: 0, terminado: 0, efectos: [] };
  m.j = crear({ opciones: { rondas: 5, inventar: 75, ...opciones }, contenido, memoria, historial, azar, limpiarTexto, clave, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo() {}, transcurrido: () => m.va, cambio() {}, efecto: (e) => m.efectos.push(e), terminar: () => { m.terminado++; } });
  m.j.init(); m.j.start(); m.S = () => m.j.S; m.q = () => contenido.preguntas.find((p) => p.id === m.S().pregunta);
  m.haz = (id, t, d = {}) => m.j.onAction(id, t, { n: m.S().nFase, ...d }); m.escribir = (id, texto) => m.haz(id, 'escribir', { texto });
  m.todos = () => { for (const p of gente) if (m.S().fase === 'inventar') assert.ok((m.S().autores.includes(p.id) ? m.escribir(p.id, `Mentira de ${p.id} ${m.S().n}`) : m.haz(p.id, 'nose')).ok); assert.equal(m.S().fase, 'picar'); };
  m.verdad = () => m.S().opciones.findIndex((o) => o.verdad); m.de = (id) => m.S().opciones.findIndex((o) => o.autor === id);
  m.destapar = () => { while (!m.j.getPublicState().fin) m.j.onTimeout(); };
  return m;
}
test('contenido válido', () => { validarContenido(contenido); assert.ok(contenido.preguntas.length >= 90); assert.throws(() => validarContenido({ preguntas: contenido.preguntas.slice(0, 9) })); const x = structuredClone(contenido); x.preguntas[0].trampas[0] = 'Unicornio'; assert.throws(() => validarContenido(x), /trampa/); });
test('partida completa: puntos por verdad y por engaño', () => {
  const m = montar(); m.todos(); const v = m.verdad(), t = m.de('p0'); assert.match(m.haz('p0', 'votar', { valor: t }).error, /tuya/); m.haz('p0', 'votar', { valor: v }); for (const id of ['p1', 'p2']) m.haz(id, 'votar', { valor: v }); for (const id of ['p3', 'p4', 'p5']) m.haz(id, 'votar', { valor: t });
  assert.equal(m.S().fase, 'descubrir'); assert.equal(m.tiempo, 5000); let s = m.j.getPublicState(); assert.equal(s.opciones[t].autor, 'Persona0'); assert.equal(s.fin, false); assert.equal(s.continuar, null); assert.equal(m.j.getPlayerState('p0').puntos, 0, 'los puntos no adelantan la verdad');
  m.j.onTimeout(); s = m.j.getPublicState(); assert.equal(s.fin, true); assert.equal(m.tiempo, null); assert.ok(s.explica); assert.deepEqual(['p0', 'p1', 'p3'].map((id) => m.j.getPlayerState(id).puntos), [220, 100, 0]); // 100 + 200·3/5
  for (let i = 1; i < 5; i++) { m.j.onTimeout(); assert.equal(m.S().n, i + 1); m.todos(); m.j.onTimeout(); m.destapar(); } m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.equal(m.terminado, 1); const r = m.j.getResults(); assert.deepEqual(r.jugadores.find((x) => x.id === 'p0'), { id: 'p0', puntos: 260, gana: true }); assert.equal(r.meritos.mentiroso.p0, 3); assert.equal(r.meritos.olfato.p1, 1);
});
test('ni la verdad ni los autores viajan antes de destaparse', () => {
  const m = montar({ n: 9 }); const q = m.q(); const ver = (id) => JSON.stringify([m.j.getPublicState(), m.j.getPlayerState(id)]); assert.ok(!ver('p1').includes(q.explica) && !ver('p1').includes(q.id)); m.escribir(m.S().autores[0], 'Mi trola'); assert.ok(!ver(m.S().autores[1]).includes('Mi trola'));
  m.j.onTimeout(); const s = m.j.getPublicState(); assert.ok(s.opciones.every((o) => !o.abierta && Object.keys(o).length === 2)); assert.equal(s.opciones.length, 5); assert.ok(!ver('p1').includes(q.explica)); m.haz('p0', 'votar', { valor: m.S().opciones.findIndex((o) => !o.verdad && !o.autor) }); m.j.onTimeout();
  const d = m.j.getPublicState(); assert.equal(d.opciones.filter((o) => o.abierta).length, 1); assert.ok(!/"verdad":true/.test(JSON.stringify(d)) && !d.explica);
});
test('no se puede escribir la verdad ni repetir, y el aviso es el mismo', () => {
  const m = montar(); const q = m.q(); const [a, b] = m.S().autores; assert.ok(m.escribir(a, 'Una trola muy buena.').ok); const e1 = m.escribir(b, 'una TRÓLA muy buena').error, e2 = m.escribir(b, q.verdad.toUpperCase()).error; assert.ok(e1 && e1 === e2); for (const t of q.acepta) assert.equal(m.escribir(b, t).error, e1);
  for (const t of ['', '  ', '...', null, 7, {}]) assert.ok(m.escribir(b, t).error); assert.ok(m.escribir(b, `<b>hola</b>${'x'.repeat(200)}`).ok); assert.ok(m.S().textos[b].texto.length <= 42); assert.equal(m.S().textos[a].texto, 'Una trola muy buena'); assert.ok(m.haz(m.S().autores[2], 'nose').error);
});
test('quien no miente puede acertar la verdad por 50 puntos', () => {
  const m = montar({ n: 10 }); const q = m.q(); assert.equal(m.S().autores.length, 6); const libre = m.gente.find((p) => !m.S().autores.includes(p.id)).id; assert.ok(m.escribir(libre, q.acepta[0]).ok); m.j.onTimeout(); assert.equal(m.de(libre), -1); assert.ok(!('sabe' in (m.j.getPlayerState(libre).escrito || {}))); m.haz(libre, 'votar', { valor: m.verdad() }); m.j.onTimeout(); m.destapar(); assert.equal(m.j.getPlayerState(libre).ganado, 150); assert.equal(m.j.getPlayerState(libre).sabia, true); assert.deepEqual(m.j.getPublicState().saben, [m.gente.find((p) => p.id === libre).nombre]);
});
test('con treinta personas escriben todas antes de que nadie repita', () => { const m = montar({ n: 30 }); const l = []; for (let i = 0; i < 5; i++) { l.push(...m.S().autores); m.j.onTimeout(); m.j.onTimeout(); m.destapar(); m.j.onTimeout(); } assert.equal(new Set(l).size, 30); });
test('cuando acaban las mentiras, el resto tiene 12 segundos', () => { const m = montar({ n: 9 }); for (const a of m.S().autores) m.escribir(a, `Trola ${a}`); assert.equal(m.S().fase, 'inventar'); assert.equal(m.tiempo, 12000); const x = montar({ n: 9 }); x.va = 70000; for (const a of x.S().autores) x.escribir(a, `Trola ${a}`); assert.equal(x.tiempo, 75000); });
test('salidas y entradas', () => {
  const m = montar(); const [a, b] = m.S().autores; m.escribir(a, 'Se queda sin dueño'); m.gente.splice(m.gente.findIndex((p) => p.id === a), 1); m.j.onPlayerLeave(a, true); for (const p of m.gente) if (p.id !== b) m.escribir(p.id, `Trola ${p.id}`); m.gente.find((p) => p.id === b).conectado = false; m.j.onPlayerLeave(b, false); assert.equal(m.S().fase, 'picar'); assert.ok(!m.S().opciones.some((o) => o.autor === a));
  m.gente.push({ id: 'z', nombre: 'Tarde', equipo: null, conectado: true }); m.j.onPlayerJoin('z'); assert.ok(m.j.getPlayerState('z').puede); assert.ok(m.haz('z', 'votar', { valor: m.verdad() }).ok); m.j.onTimeout(); m.destapar(); assert.equal(m.j.getPlayerState('z').puntos, 100);
});
test('acciones no válidas y controles', () => {
  const m = montar(); assert.ok(m.haz('p0', 'votar', { valor: 0 }).error); assert.ok(m.j.onAction('p0', 'escribir', { n: 99, texto: 'a' }).error); assert.ok(m.haz('x', 'escribir').error); const q = m.S().pregunta; assert.ok(m.j.onHostAction('quitar').ok); assert.notEqual(m.S().pregunta, q); assert.equal(m.S().n, 1); m.todos(); for (const v of [-1, 99, '0', null, 1.5]) assert.ok(m.haz('p0', 'votar', { valor: v }).error);
  m.j.onHostAction('acortar'); m.j.onTimeout(); m.destapar(); assert.equal(m.j.getPublicState().continuar, 'Ver el resultado'); m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.deepEqual(m.S().ganadores, []); assert.deepEqual(m.j.getHostControls(), []);
});
test('no se repiten preguntas y se recupera el estado', () => {
  const historial = {}; const ids = []; for (let s = 1; s < 7; s++) { const m = montar({ historial, azar: semilla(s) }); for (let i = 0; i < 5; i++) { ids.push(m.S().pregunta); m.j.onTimeout(); m.j.onTimeout(); m.destapar(); m.j.onTimeout(); } } assert.equal(new Set(ids).size, 30);
  const m = montar(); m.todos(); m.j.onTimeout(); const x = montar(); x.j.restore(JSON.parse(JSON.stringify(m.j.serialize()))); assert.deepEqual(x.j.getPublicState(), m.j.getPublicState()); assert.throws(() => x.j.restore({ fase: 'y' }));
});
