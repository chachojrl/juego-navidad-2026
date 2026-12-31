import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido } from '../servidor.js';

const contenido = { preguntas: JSON.parse(fs.readFileSync(new URL('../contenido/preguntas.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
function montar({ n = 6, opciones = {}, memoria = {}, historial = {}, azar = semilla(5) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, equipo: null, conectado: true })); const m = { gente, tiempo: null, terminado: 0 };
  m.j = crear({ opciones: { rondas: 10, caras: 6, segundos: 12, ritmo: 'solo', ...opciones }, contenido, memoria, historial, azar, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, transcurrido: () => 0, cambio() {}, efecto() {}, terminar: () => { m.terminado++; } });
  m.j.init(); m.j.start(); m.S = () => m.j.S; m.vota = (id, valor) => m.j.onAction(id, 'elegir', { n: m.S().nFase, valor }); m.ve = () => m.j.getPublicState(); m.yo = (id) => m.j.getPlayerState(id); return m;
}
test('contenido válido', () => { validarContenido(contenido); assert.ok(contenido.preguntas.length >= 100); assert.throws(() => validarContenido({ preguntas: contenido.preguntas.slice(0, 5) })); });
test('puntúa coincidir con la mayoría y, menos, con la segunda persona', () => {
  const m = montar(); for (const [a, b] of [['p0', 'p1'], ['p1', 'p1'], ['p2', 'p1'], ['p3', 'p2'], ['p4', 'p2'], ['p5', 'p3']]) assert.ok(m.vota(a, b).ok);
  assert.equal(m.S().fase, 'sale'); assert.equal(m.ve().titulo, '¡Persona1!'); assert.deepEqual(['p0', 'p3', 'p5'].map((x) => m.yo(x).gana), [100, 50, 0]); assert.equal(m.yo('p1').soyYo, true); assert.equal(m.tiempo, 6000); m.j.onTimeout(); assert.equal(m.S().n, 2);
});
test('empates, votos sueltos y nadie', () => {
  let m = montar(); for (const [a, b] of [['p0', 'p1'], ['p1', 'p1'], ['p2', 'p2'], ['p3', 'p2'], ['p4', 'p0'], ['p5', 'p3']]) m.vota(a, b); assert.equal(m.ve().resultado.primeros.length, 2); assert.equal(m.yo('p0').gana, 100); assert.equal(m.yo('p3').gana, 100); assert.equal(m.yo('p4').gana, 0);
  m = montar(); m.gente.forEach((p, i) => m.vota(p.id, `p${(i + 1) % 6}`)); assert.deepEqual(m.ve().resultado.primeros, []); assert.ok(m.gente.every((p) => m.yo(p.id).gana === 0)); m.j.onTimeout(); m.j.onTimeout(); assert.equal(m.ve().titulo, 'No ha votado nadie');
});
test('el voto se cambia, se valida y no se ve', () => {
  const m = montar({ n: 9 }); const fuera = m.gente.find((p) => !m.S().caras.includes(p.id)).id, [a, b] = m.S().caras; for (const v of [fuera, null, 3, '__proto__', 'x']) assert.ok(m.vota('p0', v).error); assert.ok(m.j.onAction('p0', 'elegir', { n: 99, valor: a }).error); assert.ok(m.j.onAction('zz', 'elegir', { n: 1, valor: a }).error); assert.ok(m.j.onAction('p0', 'constructor', {}).error);
  assert.ok(m.vota('p0', a).ok); assert.ok(m.vota('p0', b).ok); assert.equal(m.yo('p0').voto, b); assert.ok(!JSON.stringify([m.ve(), m.yo('p1')]).includes('votos')); assert.equal(m.yo('p1').voto, null); assert.equal(m.ve().progreso.hechos, 1);
});
test('las caras se turnan, también con quien llega tarde', () => {
  const m = montar({ n: 20, opciones: { rondas: 25 } }); const cuenta = {}; for (let i = 0; i < 20; i++) { assert.equal(m.S().caras.length, 6); for (const c of m.S().caras) cuenta[c] = (cuenta[c] || 0) + 1; if (i === 9) m.gente.push({ id: 'tarde', nombre: 'Tarde', conectado: true }); m.j.onTimeout(); m.j.onTimeout(); }
  const v = Object.entries(cuenta).filter(([k]) => k !== 'tarde').map(([, x]) => x); assert.ok(Math.max(...v) - Math.min(...v) <= 1, JSON.stringify(cuenta)); assert.ok(cuenta.tarde <= 5); assert.equal(montar({ n: 20, opciones: { caras: 0 } }).S().caras.length, 20);
});
test('última doble, podio, títulos y nada repetido entre partidas', () => {
  const memoria = {}, historial = {}, vistas = new Set();
  for (let k = 0; k < 3; k++) { const m = montar({ memoria, historial }); for (let i = 0; i < 10; i++) { vistas.add(m.S().pregunta); for (const p of m.gente) m.vota(p.id, p.id === 'p5' ? 'p4' : 'p0'); if (i === 9) { assert.equal(m.ve().doble, true); assert.equal(m.yo('p1').gana, 200); } m.j.onTimeout(); }
    assert.equal(m.S().fase, 'podio'); assert.equal(m.terminado, 1); assert.equal(m.ve().ganadores.length, 5); assert.equal(m.yo('p0').titulos.length, 10); assert.equal(m.ve().podio.claros.length, 4); const r = m.j.getResults(); assert.equal(r.jugadores.find((x) => x.id === 'p1').puntos, 550); assert.equal(r.meritos.coronas.p0, 10); assert.ok(!JSON.stringify(m.ve()).includes('titulos')); }
  assert.equal(vistas.size, 30);
});
test('si alguien se va, sus votos y su cara también; los ausentes no bloquean', () => {
  const m = montar({ n: 4 }); m.vota('p0', 'p3'); m.gente.splice(3, 1); m.j.onPlayerLeave('p3', true); assert.ok(!m.S().caras.includes('p3')); assert.equal(m.yo('p0').hecho, false); m.gente[2].conectado = false; m.j.onPlayerLeave('p2', false); m.vota('p0', 'p1'); m.vota('p1', 'p1'); assert.equal(m.S().fase, 'sale'); m.gente.splice(1, 1); m.j.onPlayerLeave('p1', true); assert.equal(m.ve().titulo, '¡Persona1!'); JSON.stringify(m.yo('p0'));
});
test('controles del anfitrión y copia de seguridad', () => {
  const m = montar({ opciones: { ritmo: 'anfitrion' } }); const q = m.S().pregunta; assert.deepEqual(m.j.getHostControls(), ['quitar', 'acortar']); assert.ok(m.j.onHostAction('quitar').ok); assert.notEqual(m.S().pregunta, q); assert.equal(m.S().n, 1); m.j.onHostAction('acortar'); const d = JSON.parse(JSON.stringify(m.j.serialize())); m.j.restore(d); for (const p of m.gente) m.vota(p.id, 'p1'); assert.equal(m.tiempo, null); assert.equal(m.ve().continuar, 'Ver el resultado'); m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.throws(() => m.j.restore({ fase: 'x' }));
});
