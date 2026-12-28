import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido, raiz, casi } from '../servidor.js';
import { limpiarTexto, clave } from '../../../server/texto.js';

const contenido = { palabras: JSON.parse(fs.readFileSync(new URL('../contenido/palabras.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
function montar({ n = 6, opciones = {}, memoria = {}, historial = {}, azar = semilla(3) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, equipo: i % 2 ? 'abetos' : 'estrellas', conectado: true })); const m = { gente, tiempo: null, terminado: 0, efectos: [], cambios: 0 };
  m.j = crear({ opciones: { rondas: 6, nivel: 'mezcla', segundos: 90, ...opciones }, contenido, memoria, historial, azar, limpiarTexto, clave, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo() {}, transcurrido: () => 0, cambio() { m.cambios++; }, efecto: (e) => m.efectos.push(e), terminar: () => { m.terminado++; } });
  m.j.init(); m.j.start(); m.S = () => m.j.S; m.haz = (id, t, d = {}) => m.j.onAction(id, t, { n: m.S().nFase, ...d }); m.dib = (e) => m.S().dibuja[e]; m.w = () => contenido.palabras.find((p) => p.id === m.S().palabra);
  m.listos = () => { for (const e of ['estrellas', 'abetos']) assert.ok(m.haz(m.dib(e), 'listo').ok); assert.equal(m.S().fase, 'pintar'); }; m.ojo = (e) => gente.find((p) => p.equipo === e && p.id !== m.dib(e)).id;
  m.trazo = (id, t, d, p, x = {}) => m.haz(id, 'trazo', { t, d, c: 1, g: 1, p, ...x });
  return m;
}
test('contenido válido y comparación de palabras', () => {
  validarContenido(contenido); assert.ok(contenido.palabras.length >= 400); for (const [a, b] of [['Los calcetines', 'calcetín'], ['PINGUINOS', 'pingüino'], ['muñeco nieve', 'Muñeco de nieve'], ['peces', 'pez'], ['un árbol de navidad!', 'Árbol de Navidad'], ['la', 'la']]) assert.equal(raiz(a), raiz(b), `${a} = ${b}`); assert.notEqual(raiz('casa'), raiz('caso'));
  assert.ok(casi('pinguimo', 'pinguino')); assert.ok(casi('murcielgo', 'murcielago')); assert.ok(!casi('gato', 'perro')); assert.ok(!casi('sal', 'sol')); assert.throws(() => validarContenido({ palabras: contenido.palabras.slice(0, 50) }));
});
test('ronda completa: espera a los dos, gana quien acierta antes y puntúa', () => {
  const m = montar(); assert.equal(m.tiempo, null); const a = m.dib('estrellas'); assert.ok(m.haz(m.ojo('estrellas'), 'listo').error); m.haz(a, 'listo'); assert.equal(m.S().fase, 'lapices'); m.haz(m.dib('abetos'), 'listo'); assert.equal(m.tiempo, 90000);
  assert.ok(m.trazo(a, 0, 0, [10, 10, 20, 20]).ok); assert.match(m.haz(a, 'intentar', { texto: m.w().texto }).error, /dibujas/); const o = m.ojo('abetos'); assert.ok(m.haz(o, 'intentar', { texto: 'Zzzz' }).ok); assert.equal(m.S().fase, 'pintar'); const ultima = m.dib('abetos'); assert.ok(m.haz(o, 'intentar', { texto: `el ${m.w().texto.toUpperCase()}` }).ok);
  const s = m.j.getPublicState(); assert.equal(s.fase, 'cuadros'); assert.deepEqual([s.resultado.id, s.resultado.equipo, s.resultado.palabra, s.puntos.abetos], [o, 'abetos', m.w().texto, 1]); assert.equal(m.tiempo, null); m.j.onHostAction('acortar'); m.j.onTimeout(); assert.equal(m.S().ganador, 'abetos'); assert.equal(m.terminado, 1);
  const r = Object.fromEntries(m.j.getResults().jugadores.map((x) => [x.id, x])); assert.deepEqual([r[o].puntos, r[ultima].puntos, r[a].puntos, r[o].gana, r[a].gana], [200, 200, 0, true, false]); assert.equal(m.j.getResults().meritos.artista[ultima], 1);
});
test('la palabra solo la ven quienes dibujan, y los intentos no la delatan', () => {
  const m = montar(); const w = m.w(); const ver = (id) => JSON.stringify([m.j.getPublicState(), m.j.getPlayerState(id)]); const o = m.ojo('estrellas');
  for (const paso of [() => {}, () => m.listos()]) { paso(); assert.ok(!ver(o).includes(`"${w.texto}"`) && !ver(o).includes(w.id)); assert.equal(m.j.getPlayerState(m.dib('abetos')).palabra, w.texto); }
  const n = m.cambios; m.haz(o, 'intentar', { texto: 'cosa' }); assert.equal(m.cambios, n, 'un intento no reenvía el dibujo a todos'); assert.deepEqual(m.efectos.at(-1), { tipo: 'intento', n: m.S().nFase, texto: 'cosa', nombre: m.gente.find((p) => p.id === o).nombre, equipo: 'estrellas', casi: false });
});
test('trazos: orden, límites y dueño', () => {
  const m = montar(); m.listos(); const a = m.dib('estrellas'), n = m.cambios; assert.ok(m.trazo(a, 0, 0, [1, 1]).ok); assert.ok(m.trazo(a, 0, 1, [2, 2, 3, 3]).ok); assert.ok(m.trazo(a, 1, 0, [5, 5], { c: 4, g: 2 }).ok); assert.deepEqual(m.S().trazos.estrellas, [{ c: 1, g: 1, p: [1, 1, 2, 2, 3, 3] }, { c: 4, g: 2, p: [5, 5] }]); assert.equal(m.cambios, n); assert.equal(m.efectos.at(-1).tipo, 'trazo');
  for (const x of [[1, 0, [5, 5]], [0, 3, [5, 5]], [5, 0, [5, 5]], [2, 0, [1]], [2, 0, []], [2, 0, [1001, 5]], [2, 0, [5, 751]], [2, 0, [-1, 5]], [2, 0, [1.5, 5]], [2, 0, ['1', 5]], [2, 0, 'hola'], [2, 0, Array(242).fill(1)]]) assert.ok(m.trazo(a, ...x).error, JSON.stringify(x).slice(0, 40)); for (const x of [{ c: 8 }, { c: '#fff' }, { g: 3 }, { g: -1 }]) assert.ok(m.trazo(a, 2, 0, [5, 5], x).error);
  assert.match(m.trazo(m.ojo('estrellas'), 0, 0, [1, 1]).error, /No te toca/); assert.ok(m.haz(a, 'deshacer').ok); assert.equal(m.S().trazos.estrellas.length, 1); assert.ok(m.haz(a, 'borrar').ok); assert.equal(m.S().trazos.estrellas.length, 0); let r; let t = 0; do r = m.trazo(a, t++, 0, Array(240).fill(7)); while (r.ok); assert.match(r.error, /No cabe/); assert.equal(t, 76);
});
test('si se acaba el tiempo no puntúa nadie, y los turnos rotan', () => {
  const m = montar({ n: 6 }); const l = []; for (let i = 0; i < 6; i++) { l.push(m.dib('estrellas')); m.listos(); m.trazo(m.dib('estrellas'), 0, 0, [1, 1]); m.j.onTimeout(); assert.equal(m.j.getPublicState().resultado.equipo, null); m.j.onTimeout(); } assert.equal(new Set(l.slice(0, 3)).size, 3); assert.equal(m.S().fase, 'podio'); assert.equal(m.S().ganador, null); assert.ok(m.j.getResults().jugadores.every((x) => !x.gana && x.puntos === 0)); assert.equal(m.j.getResults().meritos.abstracto[l[0]], 2);
});
test('si se va quien dibuja, sale otra persona y empieza de cero', () => {
  const m = montar(); m.listos(); const a = m.dib('estrellas'); m.trazo(a, 0, 0, [1, 1]); m.gente.find((p) => p.id === a).conectado = false; m.j.onPlayerLeave(a, false); assert.notEqual(m.dib('estrellas'), a); assert.equal(m.S().trazos.estrellas.length, 0); assert.equal(m.j.getPlayerState(m.dib('estrellas')).palabra, m.w().texto);
  const x = montar({ n: 4 }); for (const p of x.gente.filter((q) => q.equipo === 'abetos')) { p.conectado = false; x.j.onPlayerLeave(p.id, false); } assert.equal(x.dib('abetos'), null); assert.equal(x.j.getPublicState().dibuja.abetos, null); x.gente[1].conectado = true; x.j.onPlayerReconnect('p1'); assert.equal(x.dib('abetos'), 'p1');
  const y = montar(); y.gente.push({ id: 'z', nombre: 'Tarde', equipo: null, conectado: true }); y.j.onPlayerJoin('z'); assert.equal(y.j.getPlayerState('z').equipo, null); assert.ok(y.haz('z', 'intentar', { texto: 'a' }).error);
});
test('controles del anfitrión y botón de empezar', () => {
  const m = montar(); const w = m.S().palabra, a = m.dib('estrellas'); m.j.onHostAction('palabra'); assert.notEqual(m.S().palabra, w); m.j.onHostAction('dibujantes'); assert.notEqual(m.dib('estrellas'), a); m.j.onTimeout(); assert.equal(m.S().fase, 'pintar'); assert.deepEqual(m.j.getHostControls(), ['acortar']); assert.ok(m.haz('p0', 'constructor').error);
});
test('niveles, sin repetir palabras, y recuperar a media ronda', () => {
  const f = montar({ opciones: { nivel: 'facil' } }); assert.equal(f.w().nivel, 1); const historial = {}; const l = []; for (let s = 1; s < 11; s++) { const m = montar({ historial, azar: semilla(s) }); for (let i = 0; i < 6; i++) { l.push(m.S().palabra); m.j.onTimeout(); m.j.onTimeout(); m.j.onTimeout(); } } assert.equal(new Set(l).size, 60);
  const m = montar(); m.listos(); m.trazo(m.dib('abetos'), 0, 0, [1, 2, 3, 4]); const x = montar(); x.j.restore(JSON.parse(JSON.stringify(m.j.serialize()))); assert.deepEqual(x.j.getPublicState(), m.j.getPublicState()); assert.throws(() => x.j.restore({ fase: 'y' }));
});
