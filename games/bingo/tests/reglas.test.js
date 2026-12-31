import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, crearCarton, validarContenido } from '../servidor.js';

const contenido = { apodos: JSON.parse(fs.readFileSync(new URL('../contenido/apodos.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
function montar({ n = 3, opciones = {}, azar = semilla(7) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, conectado: true })); const m = { gente, tiempo: null, terminado: 0, efectos: [] };
  m.j = crear({ opciones: { cartones: 1, ritmo: 7, bolas: 90, ...opciones }, contenido, azar, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null, iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, cambio() {}, efecto: (e) => m.efectos.push(e), terminar: () => { m.terminado++; } });
  m.j.init(); m.j.start(); m.S = () => m.j.S; m.haz = (id, tipo, d = {}) => m.j.onAction(id, tipo, { r: m.S().ronda, ...d }); m.ve = () => m.j.getPublicState(); m.yo = (id) => m.j.getPlayerState(id);
  /** Pone en lo alto del bombo los números dados y los saca. */
  m.saca = (l) => { for (const x of l) { const S = m.S(); if (S.salidas.includes(x)) continue; S.bombo = [...S.bombo.filter((y) => y !== x), x]; m.j.onTimeout(); } }; m.marca = (id, l) => l.forEach((numero) => assert.ok(m.haz(id, 'marcar', { numero, si: true }).ok)); return m;
}
test('cartones: 15 números distintos, repartidos y ordenados', () => {
  validarContenido(contenido); assert.throws(() => validarContenido({ apodos: { 91: 'x' } })); const azar = semilla(1);
  for (const b of [60, 90]) for (let i = 0; i < 300; i++) { const c = crearCarton(b, azar), l = c.flat(); assert.deepEqual([c.length, ...c.map((f) => f.length)], [3, 5, 5, 5]); assert.equal(new Set(l).size, 15); assert.ok(l.every((n) => Number.isInteger(n) && n >= 1 && n <= b)); const s = [0, 1, 2, 3, 4].flatMap((k) => c.map((f) => f[k])); assert.deepEqual(s, [...s].sort((x, y) => x - y)); }
});
test('se cambia de cartón antes de empezar y arranca cuando todos están listos', () => {
  const m = montar(); const c = JSON.stringify(m.yo('p0').carton); assert.ok(m.haz('p0', 'otro').ok); assert.notEqual(JSON.stringify(m.yo('p0').carton), c); m.haz('p0', 'listo'); assert.ok(m.haz('p0', 'otro').error); assert.ok(m.haz('p0', 'cantar', { que: 'linea' }).error); m.haz('p1', 'listo'); assert.equal(m.S().fase, 'reparto'); m.haz('p2', 'listo'); assert.equal(m.S().fase, 'bola'); assert.equal(m.S().salidas.length, 1); assert.equal(m.tiempo, 7000); assert.ok(m.haz('p0', 'otro').error);
});
test('línea, bingo compartido y puntos', () => {
  const m = montar(); m.j.onTimeout(); const [f] = m.yo('p0').carton; m.saca(f); assert.ok(m.haz('p0', 'cantar', { que: 'linea' }).error, 'sin marcar no vale'); m.marca('p0', f); assert.ok(m.haz('p0', 'cantar', { que: 'linea' }).ok); assert.equal(m.ve().titulo, '¡Línea!'); assert.equal(m.haz('p0', 'cantar', { que: 'linea' }).ok, undefined);
  m.S().cartones.p1 = structuredClone(m.S().cartones.p0); m.marca('p1', f); assert.ok(m.haz('p1', 'cantar', { que: 'linea' }).ok); assert.equal(m.ve().canto.quienes.length, 2); m.j.onTimeout(); assert.equal(m.S().fase, 'bola'); assert.match(m.haz('p1', 'cantar', { que: 'linea' }).error, /ya está cantada/);
  const t = m.yo('p0').carton.flat(); m.saca(t); m.marca('p0', t); m.haz('p1', 'solo', { si: true }); assert.equal(m.yo('p1').marcas.length, 15); assert.ok(m.haz('p1', 'cantar', { que: 'bingo' }).ok); assert.ok(m.haz('p0', 'cantar', { que: 'bingo' }).ok); m.j.onTimeout();
  assert.equal(m.S().fase, 'podio'); assert.equal(m.terminado, 1); const r = m.j.getResults(); const de = (id) => r.jugadores.find((x) => x.id === id); assert.equal(de('p0').puntos, 475); assert.equal(de('p1').puntos, 475); assert.ok(de('p0').gana && !de('p2').gana); assert.deepEqual([r.meritos.bingos.p0, r.meritos.lineas.p1], [1, 1]); assert.deepEqual(m.ve().historia[0].bingo, ['Persona1', 'Persona0']);
});
test('cantar de más avisa, limpia las marcas malas y se sigue jugando', () => {
  const m = montar(); m.j.onTimeout(); const [f] = m.yo('p0').carton; m.saca(f.slice(0, 4)); m.marca('p0', f); const antes = m.S().salidas.includes(f[4]); const r = m.haz('p0', 'cantar', { que: 'linea' }); if (!antes) { assert.match(r.error, new RegExp(`todavía: ${f[4]}\\.`)); assert.ok(!m.yo('p0').marcas.includes(f[4])); assert.equal(m.S().fase, 'bola'); }
  for (const d of [{ numero: 0 }, { numero: '7' }, { numero: null }, {}]) assert.ok(m.haz('p0', 'marcar', d).error); assert.ok(m.haz('p0', 'cantar', { que: 'todo' }).error); assert.ok(m.j.onAction('p0', 'marcar', { r: 9, numero: f[0] }).error); assert.ok(m.j.onAction('zz', 'marcar', { r: 1 }).error); assert.ok(m.haz('p0', 'constructor').error); assert.ok(m.haz('p0', 'marcar', { numero: f[0], si: false }).ok); assert.ok(!m.yo('p0').marcas.includes(f[0]));
});
test('ni el bombo ni los cartones ajenos salen del servidor', () => {
  const m = montar(); m.j.onTimeout(); m.S().bombo = m.S().bombo.map((n) => n); const t = JSON.stringify([m.ve(), m.yo('p0')]); assert.ok(!t.includes('bombo')); assert.ok(!t.includes(JSON.stringify(m.S().cartones.p1))); assert.ok(!('carton' in m.ve()) && !('cartones' in m.ve()));
});
test('si nadie canta, se acaban las bolas y la partida termina', () => { const m = montar({ opciones: { bolas: 60 } }); for (let i = 0; i < 70 && m.S().fase !== 'podio'; i++) m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.equal(m.ve().historia[0].bolas, 60); assert.equal(m.ve().ganadores.length, 0); });
test('varios cartones, llegar tarde, irse, controles y copia', () => {
  const m = montar({ opciones: { cartones: 2 } }); m.j.onTimeout(); m.j.onTimeout(); m.gente.push({ id: 'tarde', nombre: 'Tarde', conectado: true }); m.j.onPlayerJoin('tarde'); assert.equal(m.yo('tarde').carton.flat().length, 15); m.gente.shift(); m.j.onPlayerLeave('p0', true); assert.equal(m.S().cartones.p0, undefined);
  assert.deepEqual(m.j.getHostControls(), ['despacio', 'deprisa', 'acortar']); m.j.onHostAction('despacio'); assert.equal(m.S().ritmo, 9); for (let i = 0; i < 9; i++) m.j.onHostAction('deprisa'); assert.equal(m.S().ritmo, 4); m.j.restore(JSON.parse(JSON.stringify(m.j.serialize()))); m.haz('p1', 'solo', { si: true }); m.saca(m.yo('p1').carton.flat()); assert.ok(m.haz('p1', 'cantar', { que: 'bingo' }).ok); m.j.onTimeout(); assert.equal(m.S().fase, 'reparto'); assert.equal(m.S().ronda, 2); assert.equal(m.yo('p1').solo, true); assert.equal(m.yo('p1').marcas.length, 0); assert.throws(() => m.j.restore({ fase: 'x' }));
  assert.equal(montar({ opciones: { ritmo: 0 } }).j.getHostControls().length, 0);
});
