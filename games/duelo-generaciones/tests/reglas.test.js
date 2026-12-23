import test from 'node:test';
import assert from 'node:assert/strict';
import { crearTablero, vecinas, atacables, nivelAtaque, mayorZona, bonusTablero, BASES } from '../tablero.js';
import { masVotada, supera, repartir, combinarOrdenes, posicionesCorrectas, aciertaTexto, mereceRemontada, vestirDefinicion } from '../reglas.js';
import { montarOpciones } from '../pruebas/diccionario.js';
import { elegirRepresentante, ganadorDuelo } from '../pruebas/duelo.js';
import { Mazo, validarContenido } from '../mazo.js';
import { contenido, semilla } from './ayuda.js';
import { clave } from '../../../server/texto.js';

const nuevo = (n = 1) => crearTablero(contenido.ajustes, semilla(n));

test('tablero: 25 casillas, esquinas opuestas, 3 sorpresas distintas fuera de las bases', () => {
  for (let n = 0; n < 50; n++) {
    const t = nuevo(n);
    assert.equal(t.length, 25);
    assert.equal(t[BASES.jovenes].dueno, 'jovenes'); assert.equal(t[BASES.mayores].dueno, 'mayores');
    assert.equal(BASES.jovenes + BASES.mayores, 24);
    assert.deepEqual(t.filter((c) => c.sorpresa).map((c) => c.sorpresa).sort(), ['comodin', 'dobles', 'relampago']);
    assert.ok(!t.some((c) => c.base && c.sorpresa));
    assert.equal(new Set(t.map((c) => c.lugar)).size, 25);
    assert.ok(t.filter((c) => !c.base).every((c) => [1, 2, 3].includes(c.nivel) && c.categoria));
  }
});
test('vecinas: sin diagonales ni saltos de fila', () => {
  assert.deepEqual(vecinas(0).sort((a, b) => a - b), [1, 5]);
  assert.deepEqual(vecinas(12).sort((a, b) => a - b), [7, 11, 13, 17]);
  assert.ok(!vecinas(4).includes(5));
});
test('atacables: solo contiguas, nunca bases ni escudos', () => {
  const t = nuevo();
  assert.deepEqual(atacables(t, 'jovenes').sort((a, b) => a - b), [15, 21]);
  t[21].dueno = 'mayores'; assert.ok(atacables(t, 'jovenes').includes(21));
  t[21].escudo = 2; assert.deepEqual(atacables(t, 'jovenes'), [15]);
  t[3].dueno = 'jovenes'; assert.ok(!atacables(t, 'jovenes').includes(BASES.mayores));
  t[3].dueno = null; t[15].dueno = 'mayores'; t[15].escudo = 2;
  assert.ok(atacables(t, 'jovenes').length > 0, 'rodeado de escudos sigue habiendo opciones');
});
test('atacar una casilla rival sube un nivel, con tope 300', () => {
  assert.equal(nivelAtaque({ dueno: null, nivel: 1 }, 'jovenes'), 1);
  assert.equal(nivelAtaque({ dueno: 'mayores', nivel: 1 }, 'jovenes'), 2);
  assert.equal(nivelAtaque({ dueno: 'mayores', nivel: 3 }, 'jovenes'), 3);
});
test('bonus: 150 por fila o columna y 50 por casilla de la mayor zona', () => {
  const t = nuevo(); for (const c of t) c.dueno = null;
  for (const i of [0, 1, 2, 3, 4, 9, 14, 19, 24]) t[i].dueno = 'jovenes';   // una fila y una columna
  t[20].dueno = 'jovenes';                                                    // suelta: no suma zona
  assert.equal(mayorZona(t, 'jovenes').length, 9);
  const b = bonusTablero(t, 'jovenes'); assert.equal(b.lineas, 2); assert.equal(b.puntos, 2 * 150 + 9 * 50);
  assert.equal(bonusTablero(t, 'mayores').puntos, 0);
});
test('votos: mayoría, empate y nadie', () => {
  assert.equal(masVotada([3, 3, 5], () => 'x'), 3);
  assert.equal(masVotada([3, 5], (l) => { assert.deepEqual(l, [3, 5]); return 5; }), 5);
  assert.equal(masVotada([], () => 'x'), null);
});
test('el 50 % basta y con nadie conectado no se supera', () => {
  assert.ok(supera(1, 2)); assert.ok(!supera(1, 3)); assert.ok(!supera(0, 0));
});
test('reparto de 200 puntos por porcentaje, no por número de personas', () => {
  assert.deepEqual(repartir(1, 1), [100, 100]); assert.deepEqual(repartir(1, 0), [200, 0]);
  assert.deepEqual(repartir(0, 0), [0, 0]); assert.deepEqual(repartir(0.5, 0.25), [133, 67]);
});
test('línea temporal: posición media', () => {
  const bueno = [2, 0, 1, 4, 3];
  assert.equal(posicionesCorrectas(combinarOrdenes([bueno], [0, 1, 2, 3, 4]), bueno), 5);
  assert.equal(posicionesCorrectas(combinarOrdenes([bueno, bueno, [3, 4, 1, 0, 2]], [0, 1, 2, 3, 4]), bueno), 5);
  assert.equal(combinarOrdenes([], [0, 1]), null); assert.equal(posicionesCorrectas(null, bueno), 0);
});
test('respuestas escritas: perdona tildes, artículos y una errata', () => {
  const ok = (a, b) => aciertaTexto(a, [b], clave);
  assert.ok(ok('la cabina', 'Cabina')); assert.ok(ok('TURRON', 'turrón')); assert.ok(ok('mortadeo', 'mortadelo')); assert.ok(ok('yo-yo', 'yoyó'));
  assert.ok(!ok('a', 'yoyó')); assert.ok(!ok('simio', 'simpson')); assert.ok(!ok('', 'x'));
});
test('remontada: más de 500 y una sola vez', () => {
  assert.ok(!mereceRemontada(0, 500, false)); assert.ok(mereceRemontada(0, 501, false)); assert.ok(!mereceRemontada(0, 900, true));
});
test('diccionario: rellena con las del JSON, agrupa repetidas y no delata por estilo', () => {
  const r = montarOpciones('la buena.', [{ autor: 'a', texto: 'una trola' }, { autor: 'b', texto: 'Una trola.' }, { autor: 'c', texto: 'La Buena' }], ['f uno', 'f dos', 'f tres'], semilla(3), clave);
  assert.equal(r.length, 4); assert.equal(r.filter((x) => x.real).length, 1);
  assert.deepEqual(r.find((x) => x.autores.length).autores, ['a', 'b']);
  assert.ok(r.every((x) => /^[A-Z]/.test(x.texto) && !x.texto.endsWith('.')));
  const muchas = montarOpciones('x real', [...Array(15)].map((_, i) => ({ autor: `${i}`, texto: `trola ${i}` })), ['a', 'b', 'c'], semilla(3), clave);
  assert.equal(muchas.length, 5); assert.equal(vestirDefinicion(' hola… '), 'Hola');
});
test('duelo: rotación y desempate por tiempo', () => {
  assert.equal(elegirRepresentante([{ id: 'a' }, { id: 'b' }], { a: 1 }, Math.random), 'b'); assert.equal(elegirRepresentante([], {}, Math.random), null);
  assert.equal(ganadorDuelo({ jovenes: 2, mayores: 1 }, { jovenes: 9, mayores: 1 }, Math.random), 'jovenes');
  assert.equal(ganadorDuelo({ jovenes: 1, mayores: 1 }, { jovenes: 9, mayores: 1 }, Math.random), 'mayores');
  assert.equal(ganadorDuelo({ jovenes: 0, mayores: 0 }, { jovenes: 1, mayores: 9 }, Math.random), null);
});
test('contenido: cantidades pedidas, válido y sin repetidos', () => {
  validarContenido(contenido);
  assert.equal(contenido['preguntas-jovenes'].length, 120); assert.equal(contenido['preguntas-mayores'].length, 120);
  for (const g of ['jovenes', 'mayores']) assert.equal(contenido.palabras.filter((p) => p.generacion === g).length, 30);
  assert.equal(contenido.lineas.length, 20); assert.equal(contenido.pistas.length, 30);
  for (const l of contenido.lineas) assert.deepEqual(l.hechos.map((h) => h.anio), [...l.hechos.map((h) => h.anio)].sort((a, b) => a - b));
  const textos = [...contenido['preguntas-jovenes'], ...contenido['preguntas-mayores']].map((p) => clave(p.pregunta)); assert.equal(new Set(textos).size, 240);
  // Ninguna pista anterior a la última contiene la respuesta.
  for (const p of contenido.pistas) for (const t of p.pistas.slice(0, 4)) assert.ok(!clave(t).includes(clave(p.respuesta)), `${p.id}: ${t}`);
});
test('contenido: no se repite en la sala hasta agotarlo', () => {
  const memoria = {}; const vistas = new Set();
  for (let i = 0; i < 120; i++) { const p = new Mazo(contenido, memoria, semilla(i)).pregunta('jovenes', { nivel: 2, categoria: 'musica' }); assert.ok(!vistas.has(p.id)); vistas.add(p.id); }
  assert.ok(vistas.has(new Mazo(contenido, memoria, semilla(9)).pregunta('jovenes', {}).id));
});
