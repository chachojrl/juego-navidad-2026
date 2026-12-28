import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/tema.js';
import { momento, cuenta, faltan, aviso } from '../public/js/uvas.js';

test('la decoración cambia sola con la fecha', () => {
  const f = (...d) => globalThis.fiesta(new Date(...d)); assert.equal(f(2026, 11, 24).titulo, 'Nochebuena 2026'); assert.equal(f(2026, 11, 25, 23).nochevieja, false); assert.equal(f(2026, 11, 26).nochevieja, true);
  const v = f(2026, 11, 31, 23, 59, 59), n = f(2027, 0, 1, 0, 0, 1); assert.deepEqual([v.titulo, v.saludo, v.ano, n.titulo, n.saludo, n.ano], ['Nochevieja 2026', '¡Feliz Nochevieja!', 2027, 'Año Nuevo 2027', '¡Feliz 2027!', 2027]); assert.equal(v.medianoche, n.medianoche); assert.equal(v.medianoche, new Date(2027, 0, 1).getTime()); assert.equal(f(2027, 0, 7).nochevieja, false);
});
test('cuartos, doce uvas cada tres segundos y año nuevo', () => {
  assert.equal(momento(-20001).fase, 'espera'); assert.deepEqual(momento(-20000), { fase: 'cuartos', cuartos: 0, uvas: 0 }); assert.equal(momento(-4000).cuartos, 4); assert.equal(momento(-1).fase, 'cuartos'); assert.deepEqual([0, 2999, 3000, 33000, 35999].map((t) => momento(t).uvas), [1, 1, 2, 12, 12]); assert.equal(momento(36000).fase, 'feliz');
});
test('textos de la cuenta atrás y avisos', () => {
  const m = 60000, hr = 60 * m; assert.deepEqual(cuenta(3 * 24 * hr + 4 * hr + 5000), { dias: '3 días', reloj: '04:00:05' }); assert.equal(cuenta(-5).reloj, '00:00:00'); assert.deepEqual([26 * hr, 3 * hr + 12 * m, 2 * hr, 12 * m, 20000].map(faltan), ['1 día y 2 h', '3 h 12 min', '2 h', '12 min', 'menos de un minuto']);
  assert.match(aviso(-5 * m - 500, -5 * m + 400), /uvas/); assert.match(aviso(-60 * m - 1, -60 * m), /una hora/); assert.equal(aviso(-20 * m, -19 * m), null); assert.equal(aviso(-90 * m, -2 * m), null, 'tras dormir el ordenador no salen avisos atrasados');
});
