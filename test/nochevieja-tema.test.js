import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/tema.js';
import { momento, cuenta } from '../public/js/uvas.js';

test('la decoración cambia sola con la fecha', () => {
  const f = (...d) => globalThis.fiesta(new Date(...d)); assert.equal(f(2026, 11, 24).titulo, 'Nochebuena 2026'); assert.equal(f(2026, 11, 25, 23).nochevieja, false); assert.equal(f(2026, 11, 26).nochevieja, true);
  const v = f(2026, 11, 31, 23, 59, 59), n = f(2027, 0, 1, 0, 0, 1); assert.deepEqual([v.titulo, v.saludo, v.ano, n.titulo, n.saludo, n.ano], ['Nochevieja 2026', '¡Feliz Nochevieja!', 2027, 'Año Nuevo 2027', '¡Feliz 2027!', 2027]); assert.equal(v.medianoche, n.medianoche); assert.equal(v.medianoche, new Date(2027, 0, 1).getTime()); assert.equal(f(2027, 0, 7).nochevieja, false);
});
test('cuartos, doce uvas cada tres segundos y año nuevo', () => {
  assert.equal(momento(-20001).fase, 'espera'); assert.deepEqual(momento(-20000), { fase: 'cuartos', cuartos: 0, uvas: 0 }); assert.equal(momento(-4000).cuartos, 4); assert.equal(momento(-1).fase, 'cuartos'); assert.deepEqual([0, 2999, 3000, 33000, 35999].map((t) => momento(t).uvas), [1, 1, 2, 12, 12]); assert.equal(momento(36000).fase, 'feliz');
});
test('textos de la cuenta atrás', () => {
  const hr = 3600000; assert.deepEqual(cuenta(3 * 24 * hr + 4 * hr + 5000), { dias: '3 días', reloj: '04:00:05' }); assert.equal(cuenta(-5).reloj, '00:00:00');
});
