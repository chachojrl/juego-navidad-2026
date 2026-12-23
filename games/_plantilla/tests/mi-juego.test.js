import test from 'node:test';
import assert from 'node:assert/strict';
import { crear } from '../servidor.js';

test('la mayoría puntúa y la partida termina', () => {
  const gente = ['a', 'b', 'c'].map((id) => ({ id, nombre: id, conectado: true })); let fin = 0;
  const j = crear({ opciones: { rondas: 1 }, contenido: { preguntas: [{ texto: '¿?', opciones: ['x', 'y'] }] }, jugadores: () => gente, iniciarTiempo() {}, pararTiempo() {}, cambio() {}, terminar: () => fin++ });
  j.init(); j.start();
  assert.ok(j.onAction('a', 'loquesea', {}).error);
  j.onAction('a', 'votar', { opcion: 0 }); j.onAction('b', 'votar', { opcion: 0 }); j.onAction('c', 'votar', { opcion: 1 });
  assert.equal(j.getPublicState().ganadora, 0); j.onTimeout();
  assert.equal(fin, 1); assert.equal(j.getResults().jugadores.length, 2);
});
