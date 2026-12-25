import test from 'node:test';
import assert from 'node:assert/strict';
import { anadir, sanear, sacar, devolver, quitar, quedan, azar, destino, senalado, MAX_NOMBRES, MAX_LETRAS } from '../public/js/bombo.js';
const vacio = { nombres: [], salidos: [] };

test('los nombres se separan, se limpian y no se repiten', () => {
  const r = anadir(vacio, ' Ana, Leo\nTía  Pili;ANA\r\n,,\n<b>Eva</b>'); assert.deepEqual(r.bombo.nombres, ['Ana', 'Leo', 'Tía Pili', '<b>Eva</b>']); assert.deepEqual(r.repetidos, ['ANA']); assert.equal(r.nuevos, 4);
  const m = anadir(vacio, Array.from({ length: 50 }, (_, i) => `Primo ${i}`).join('\n')); assert.equal(m.bombo.nombres.length, MAX_NOMBRES); assert.equal(m.sobran, 50 - MAX_NOMBRES); assert.equal(anadir(vacio, 'x'.repeat(99)).bombo.nombres[0].length, MAX_LETRAS);
});
test('salen todos una sola vez, se puede devolver y quitar', () => {
  let b = anadir(vacio, 'Ana,Leo,Eva,Teo').bombo; const orden = []; while (quedan(b).length) { const l = quedan(b); const n = l[azar(l.length)]; orden.push(n); b = sacar(b, n); assert.ok(!quedan(b).includes(n)); }
  assert.deepEqual([...orden].sort(), ['Ana', 'Eva', 'Leo', 'Teo']); assert.deepEqual(b.salidos, orden); assert.deepEqual(sacar(b, 'Ana'), b); assert.deepEqual(quedan(devolver(b, 'Eva')), ['Eva']); const q = quitar(b, 'Leo'); assert.ok(!q.nombres.includes('Leo') && !q.salidos.includes('Leo'));
});
test('la flecha acaba siempre en quien ha salido y el azar es parejo', () => {
  for (let n = 1; n <= MAX_NOMBRES; n++) for (let i = 0; i < n; i++) for (const d of [0, 0.5, 1]) { const g = destino(123.4 * i, i, n, d); assert.equal(senalado(g, n), i, `${i} de ${n}`); assert.ok(g >= 123.4 * i + 2160); }
  const c = [0, 0, 0, 0, 0]; for (let i = 0; i < 20000; i++) c[azar(5)]++; c.forEach((x) => assert.ok(x > 3600 && x < 4400, String(c)));
});
test('lo guardado se revisa antes de usarlo', () => {
  for (const x of [null, 3, 'a', {}, { nombres: 'Ana' }, { nombres: [1, null], salidos: ['Ana'] }]) assert.deepEqual(sanear(x), vacio);
  assert.deepEqual(sanear({ nombres: ['Ana', 'ana', 'Leo'], salidos: ['Leo', 'Leo', 'Eva'] }), { nombres: ['Ana', 'Leo'], salidos: ['Leo'] });
});
