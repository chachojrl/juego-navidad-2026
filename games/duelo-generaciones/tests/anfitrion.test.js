import test from 'node:test';
import assert from 'node:assert/strict';
import { montar, semilla } from './ayuda.js';

const TODAS = { pregunta: 'pregunta', diccionario: 'diccEscribir', linea: 'linea', pistas: 'pista' };
for (const [tipo, fase] of Object.entries(TODAS)) test(`cambiar la pregunta en ${tipo}: contenido nuevo, votos a cero y misma fase`, () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.atacar(tipo); assert.equal(S.fase, fase);
  const huella = () => JSON.stringify([S.q?.id, S.dicc?.palabra.id, S.linea?.titulo, S.pista?.x.id]); const antes = huella(), n = S.nFase; m.tiempo = null;
  assert.ok(m.j.getHostControls().includes('cambiar')); assert.equal(m.j.onHostAction('cambiar').ok, true);
  assert.notEqual(huella(), antes); assert.equal(S.fase, fase); assert.equal(S.nFase, n + 1); assert.ok(m.tiempo > 0); assert.equal(m.j.hasPending(), true);
  for (let i = 0; i < 40 && S.fase !== 'elegir'; i++) m.j.onTimeout(); assert.equal(S.fase, 'elegir');
});
test('cambiar también funciona en los robos y conserva a quién le toca', () => {
  for (const tipo of ['pregunta', 'diccionario', 'linea']) {
    const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.atacar(tipo); while (!S.fase.startsWith('robo')) m.j.onTimeout();
    const f = S.fase, quien = m.j.participantes(); m.j.onHostAction('cambiar'); assert.equal(S.fase, f); assert.deepEqual(m.j.participantes(), quien); m.j.onTimeout(); assert.equal(S.fase, 'resultado');
  }
});
test('al cambiar la pregunta se devuelve el 50/50 gastado', () => {
  const m = montar().empezar(); const S = m.atacar('pregunta'); const e = S.atacante; m.hacer(m.de(e)[0].id, 'comodin', { tipo: 'cincuenta' }); assert.equal(S.comodines[e].cincuenta, 0);
  m.j.onHostAction('cambiar'); assert.equal(S.comodines[e].cincuenta, 1); assert.deepEqual(S.q.ocultas, []);
});
test('acortar iguala los turnos, alargar suma dos y el ritmo cambia la próxima fase', () => {
  const m = montar().empezar(); const S = m.j.S; m.j.onHostAction('acortar'); assert.equal(S.totalTurnos, 2, 'los dos equipos juegan'); assert.ok(!m.j.getHostControls().includes('acortar'));
  m.j.onHostAction('alargar'); assert.equal(S.totalTurnos, 4); m.j.onHostAction('acortar'); m.j.onHostAction('calma'); assert.equal(m.j.ritmo, 1.25);
  const t = new Set(); for (let i = 0; i < 200 && S.fase !== 'campanada'; i++) { t.add(S.turno); m.j.onTimeout(); } assert.deepEqual([...t], [1, 2]); assert.ok(!m.j.getHostControls().includes('alargar'));
});
test('avance a mano: las pantallas de lectura no tienen reloj, las de jugar sí', () => {
  const m = montar({ opciones: { avance: 'mano' } }).empezar(); const S = m.j.S;
  for (let i = 0; i < 400 && S.fase !== 'podio'; i++) { const lee = ['anuncio', 'relampagoFin', 'dueloFin', 'resultado', 'campanadaFin', 'recuento', 'subitaFin'].includes(S.fase); assert.equal(m.tiempo === null, lee, S.fase); m.j.onTimeout(); }
  assert.equal(S.fase, 'podio');
});
test('solo salen las pruebas elegidas, sin repetir seguidas, y se puede jugar sin apuestas', () => {
  for (let s = 1; s < 15; s++) {
    const m = montar({ azar: semilla(s), opciones: { pruebas: ['pregunta', 'linea'], apuestas: false } }).empezar(); const S = m.j.S; S.puntos = { jovenes: 900, mayores: 900 }; const v = []; let turno = 0;
    for (let i = 0; i < 400 && S.fase !== 'campanada'; i++) { assert.notEqual(S.fase, 'apuesta'); if (S.fase === 'anuncio' && S.turno !== turno) { turno = S.turno; v.push(S.ataque.tipo); } m.j.onTimeout(); }
    assert.equal(v.length, 12); assert.ok(v.every((t, i) => ['pregunta', 'linea'].includes(t) && t !== v[i - 1]));
  }
});
