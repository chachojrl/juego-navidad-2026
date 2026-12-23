import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido, heredar } from '../servidor.js';
import { limpiarTexto, clave } from '../../../server/texto.js';

const contenido = { palabras: JSON.parse(fs.readFileSync(new URL('../contenido/palabras.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
/** Partida sin red ni relojes: el test decide cuándo se agota el tiempo. */
function montar({ n = 4, opciones = {}, memoria = {}, historial = {}, azar = semilla(7) } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona ${i}`, equipo: i % 2 ? 'abetos' : 'estrellas', conectado: true }));
  const m = { gente, efectos: [], tiempo: null, terminado: 0 };
  m.j = crear({
    opciones: { palabras: 'juego', reparto: 'mismas', cartas: 18, segundos: 45, ...opciones }, contenido, memoria, historial, azar, limpiarTexto, clave, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo() {}, transcurrido: () => 0, cambio() {}, efecto: (e) => m.efectos.push(e.tipo), terminar: () => { m.terminado++; },
  });
  m.hacer = (id, t, d = {}) => m.j.onAction(id, t, d); m.j.init(); m.j.start();
  m.S = () => m.j.S; m.actor = () => m.S().actor;
  m.turno = () => { while (m.S().fase !== 'turno') m.j.onTimeout(); return m.actor(); };
  m.tocar = (t) => m.hacer(m.actor(), t, { n: m.S().turno.n });
  m.rivales = () => gente.filter((p) => p.equipo !== m.S().equipo); m.propios = () => gente.filter((p) => p.equipo === m.S().equipo && p.id !== m.actor());
  return m;
}
const vaciar = (m) => { const r = m.S().ronda; while (m.S().ronda === r && m.S().fase !== 'podio') { if (m.S().fase === 'turno') m.tocar('acertada'); else m.j.onTimeout(); } };

test('contenido válido, amplio y sin repetidos', () => {
  validarContenido(contenido); assert.ok(contenido.palabras.length >= 900); assert.throws(() => validarContenido({ palabras: contenido.palabras.slice(0, 10) }));
  assert.equal(new Set(contenido.palabras.map((p) => clave(p.texto))).size, contenido.palabras.length);
});
test('tres rondas con las mismas palabras y un punto por acierto', () => {
  const m = montar(); const cartas = m.S().cartas.map((c) => c.texto); assert.equal(cartas.length, 18); assert.equal(m.S().fase, 'ronda');
  for (let r = 0; r < 3; r++) { assert.equal(m.S().ronda, r); assert.deepEqual([...m.S().saco].sort((a, b) => a - b), cartas.map((_, i) => i)); vaciar(m); }
  assert.equal(m.S().fase, 'podio'); assert.equal(m.terminado, 1); assert.deepEqual(m.S().cartas.map((c) => c.texto), cartas);
  const { puntos, porRonda } = m.S(); assert.equal(puntos.estrellas + puntos.abetos, 54); assert.ok(porRonda.every((x) => x.estrellas + x.abetos === 18));
  const g = m.j.getResults(); assert.ok(g.jugadores.every((j) => j.gana === (puntos[m.gente.find((p) => p.id === j.id).equipo] === Math.max(...Object.values(puntos)))));
});
test('por defecto, cada ronda trae palabras nuevas y no gasta las de rondas que no se juegan', () => {
  const memoria = {}, historial = {}; const m = montar({ opciones: { reparto: 'distintas' }, memoria, historial }); const vistas = [];
  for (let r = 0; r < 3; r++) { assert.equal(m.S().ronda, r); assert.equal(historial.vistas.length, 18 * (r + 1)); const t = m.S().saco.map((i) => m.S().cartas[i].texto); assert.equal(t.length, 18); assert.equal(m.j.getPublicState().total, 18); vistas.push(...t); vaciar(m); }
  assert.equal(new Set(vistas.map(clave)).size, 54); assert.equal(m.S().fase, 'podio'); assert.equal(m.S().puntos.estrellas + m.S().puntos.abetos, 54);
  const porTexto = Object.fromEntries(contenido.palabras.map((p) => [p.texto, p.categoria])); assert.ok(vistas.slice(36).every((t) => !['personas', 'sitios', 'comida'].includes(porTexto[t])), 'la mímica usa palabras que se pueden hacer con gestos');
});
test('más de quince partidas sin repetir ninguna palabra', () => {
  const historial = {}; const vistas = new Set(); for (let i = 0; i < 16; i++) { const m = montar({ opciones: { reparto: 'distintas' }, historial, azar: semilla(i + 1) }); while (m.S().fase !== 'podio') vaciar(m); for (const c of m.S().cartas) { assert.ok(!vistas.has(c.texto), `${i}: ${c.texto}`); vistas.add(c.texto); } }
});
test('las palabras propias se reparten entre las tres rondas', () => {
  const m = montar({ opciones: { reparto: 'distintas', palabras: 'propias' } }); assert.equal(m.S().porPersona, 6); for (const p of m.gente) m.hacer(p.id, 'escribir', { palabras: [1, 2, 3, 4, 5, 6].map((i) => `Cosa ${p.id} ${i}`) });
  const propias = m.S().cartas.filter((c) => c.autor); assert.equal(propias.length, 24); for (const r of [0, 1, 2]) assert.equal(propias.filter((c) => c.ronda === r).length, 8); assert.equal(m.j.getPublicState().total, 18);
});
test('una partida guardada con la versión anterior se puede terminar', () => {
  const m = montar(); const d = JSON.parse(JSON.stringify(m.j.serialize())); delete d.distintas; d.cartas.forEach((c) => delete c.ronda); const x = montar(); x.j.restore(d); vaciar(x); assert.equal(x.S().saco.length, 18); while (x.S().fase !== 'podio') vaciar(x);
});
test('la palabra solo la ven quien explica y el equipo rival', () => {
  const m = montar({ n: 6 }); m.turno(); const texto = m.S().cartas[m.S().saco[0]].texto;
  assert.ok(!JSON.stringify(m.j.getPublicState()).includes(texto)); for (const p of m.propios()) assert.ok(!JSON.stringify(m.j.getPlayerState(p.id)).includes(texto));
  assert.equal(m.j.getPlayerState(m.actor()).carta.texto, texto); for (const p of m.rivales()) assert.equal(m.j.getPlayerState(p.id).carta.texto, texto);
  m.j.onTimeout(); const visto = m.gente.map((p) => m.j.getPlayerState(p.id).carta); assert.ok(visto.every((c) => c === null)); assert.ok(!JSON.stringify(m.j.getPublicState()).includes(texto), 'la que queda sin acertar vuelve al saco en secreto');
});
test('solo toca quien explica, y un doble toque no cuenta dos veces', () => {
  const m = montar({ n: 6 }); m.turno(); assert.ok(m.hacer(m.propios()[0].id, 'acertada', { n: 1 }).error); assert.ok(m.hacer(m.rivales()[0].id, 'acertada', { n: 1 }).error);
  const a = m.actor(); assert.ok(m.hacer(a, 'acertada', { n: 1 }).ok); m.hacer(a, 'acertada', { n: 1 }); m.hacer(a, 'pasar', { n: 1 }); assert.equal(m.S().turno.aciertos.length, 1); assert.equal(m.S().turno.pasadas, 0);
  for (const d of [{}, { n: '2' }, { n: null }, { n: 9 }]) assert.ok(m.hacer(a, 'acertada', d).error); assert.ok(m.hacer(a, 'listo').error); assert.ok(m.hacer(a, 'constructor').error); assert.ok(m.hacer('nadie', 'acertada', { n: 2 }).error);
});
test('pasar devuelve la palabra al fondo; deshacer recupera la última', () => {
  const m = montar(); m.turno(); const [a, b] = m.S().saco; m.tocar('pasar'); assert.equal(m.S().saco[0], b); assert.equal(m.S().saco.at(-1), a);
  m.tocar('acertada'); assert.ok(m.tocar('deshacer').ok); assert.equal(m.S().saco[0], b); assert.equal(m.S().turno.aciertos.length, 0); assert.ok(m.tocar('deshacer').error);
  while (m.S().saco.length > 1) m.tocar('acertada'); assert.ok(m.tocar('pasar').error); m.tocar('acertada'); assert.equal(m.S().fase, 'finTurno'); assert.equal(m.j.getPublicState().finDeRonda, true);
});
test('la falta necesita más de la mitad del equipo rival y se puede retirar', () => {
  const m = montar({ n: 8 }); m.turno(); const r = m.rivales(); const carta = m.S().saco[0]; assert.ok(m.hacer(m.propios()[0].id, 'falta', { n: 1 }).error);
  m.hacer(r[0].id, 'falta', { n: 1 }); m.hacer(r[0].id, 'falta', { n: 1 }); assert.equal(m.j.getPlayerState(r[0].id).falta.votos, 0);
  for (const p of r.slice(0, 2)) m.hacer(p.id, 'falta', { n: 1 }); assert.equal(m.S().saco[0], carta); m.hacer(r[2].id, 'falta', { n: 1 }); assert.notEqual(m.S().saco[0], carta); assert.equal(m.S().turno.pitadas, 1); m.hacer(r[3].id, 'falta', { n: 1 }); assert.deepEqual(m.S().turno.faltas, {});
});
test('se turnan los equipos y explican todos antes de repetir', () => {
  const m = montar({ n: 6, opciones: { cartas: 42 } }); const quien = [], eq = [];
  for (let i = 0; i < 6; i++) { quien.push(m.turno()); eq.push(m.S().equipo); m.j.onTimeout(); m.j.onTimeout(); }
  assert.equal(new Set(quien).size, 6); assert.ok(eq.every((e, i) => !i || e !== eq[i - 1]));
});
test('aunque nadie acierte nada, la partida termina en empate', () => {
  const m = montar(); let i = 0; while (m.S().fase !== 'podio' && i++ < 1000) m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.equal(m.S().ganador, null); assert.ok(m.j.getResults().jugadores.every((j) => !j.gana && j.puntos === 0)); assert.match(m.j.getPublicState().instruccion, /Empate/);
});
test('si se va quien explica, sale otra persona o se cierra el turno sin perder lo ganado', () => {
  const m = montar({ n: 6 }); while (m.S().fase !== 'preparar') m.j.onTimeout(); const a = m.gente.find((p) => p.id === m.actor()); a.conectado = false; m.j.onPlayerLeave(a.id, false); assert.notEqual(m.actor(), a.id); assert.equal(m.S().fase, 'preparar');
  m.turno(); m.tocar('acertada'); const b = m.gente.find((p) => p.id === m.actor()); const e = m.S().equipo; m.gente.splice(m.gente.indexOf(b), 1); m.j.onPlayerLeave(b.id, true); assert.equal(m.S().fase, 'finTurno'); assert.equal(m.S().puntos[e], 1); vaciar(m);
});
test('si un equipo se queda sin nadie, sigue el otro', () => {
  const m = montar(); const e = m.S().equipo; for (const p of m.gente) if (p.equipo === e) { p.conectado = false; m.j.onPlayerLeave(p.id, false); } m.turno(); assert.notEqual(m.S().equipo, e);
});
test('palabras propias: se limpian, sin duplicados, una por autor y el resto del juego', () => {
  const m = montar({ opciones: { palabras: 'propias' } }); assert.equal(m.S().fase, 'escribir'); assert.equal(m.S().porPersona, 5);
  assert.ok(m.hacer('p0', 'escribir', { palabras: [' ', '', null, {}] }).error); assert.ok(m.hacer('p0', 'escribir', { palabras: 'hola' }).error); assert.ok(m.hacer('p0', 'escribir', { palabras: Array(9).fill('x1') }).error);
  assert.ok(m.hacer('p0', 'escribir', { palabras: ['La tía Pili', 'la TIA pili', '<b>x</b>' + 'y'.repeat(99)] }).ok); assert.equal(m.S().escritas.p0.length, 2); assert.ok(m.S().escritas.p0[1].length <= 32); assert.ok(m.hacer('p0', 'escribir', { palabras: ['otra'] }).error);
  assert.ok(!JSON.stringify(m.j.getPublicState()).includes('Pili')); assert.ok(!JSON.stringify(m.j.getPlayerState('p1')).includes('Pili'));
  m.hacer('p1', 'escribir', { palabras: ['La tia pili', 'El pueblo'] }); m.hacer('p2', 'escribir', { palabras: ['El coche'] }); m.gente[3].conectado = false; m.j.onPlayerLeave('p3', false);
  assert.equal(m.S().fase, 'ronda'); const t = m.S().cartas.map((c) => clave(c.texto)); assert.equal(t.length, 18); assert.equal(new Set(t).size, 18); for (const x of ['La tía Pili', 'El pueblo', 'El coche']) assert.ok(t.includes(clave(x)), x);
});
test('mitad y mitad: con mucha gente nunca se pasa del total', () => {
  const m = montar({ n: 30, opciones: { palabras: 'mezcla' } }); assert.equal(m.S().porPersona, 1); m.gente.forEach((p, i) => m.hacer(p.id, 'escribir', { palabras: [`Cosa ${i}`] })); assert.equal(m.S().cartas.length, 18);
});
test('no se repiten palabras entre partidas ni entre salas hasta agotarlas', () => {
  const historial = {}; const vistas = new Set(); const veces = Math.floor(contenido.palabras.length / 42);
  for (let i = 0; i < veces; i++) for (const c of montar({ opciones: { cartas: 42 }, historial, azar: semilla(i + 1) }).S().cartas) { assert.ok(!vistas.has(c.texto), c.texto); vistas.add(c.texto); }
  const h = {}; heredar({ usadas: ['a', 'b'] }, h); assert.deepEqual(h.vistas, ['a', 'b']); assert.equal(montar({ opciones: { cartas: 42 }, historial }).S().cartas.length, 42);
});
test('entre turnos no hay reloj: el anfitrión da paso y quien explica dice cuándo está listo', () => {
  const m = montar({ n: 6 }); const ver = () => m.j.getPublicState(); assert.equal(m.S().fase, 'ronda'); assert.equal(m.tiempo, null); assert.equal(ver().continuar, 'Empezar la ronda');
  m.j.onTimeout(); assert.equal(m.S().fase, 'preparar'); assert.equal(m.tiempo, null); assert.equal(ver().sinReloj, true); assert.equal(ver().continuar, null); m.j.onHostAction('relevo'); assert.equal(m.tiempo, null);
  assert.ok(m.j.onAction(m.actor(), 'listo', {}).ok); assert.equal(m.tiempo, 45000); m.j.onTimeout(); assert.equal(m.S().fase, 'finTurno'); assert.equal(m.tiempo, null); assert.match(ver().continuar, /^Pasar el turno a /);
  vaciar(m); assert.equal(m.S().ronda, 1); m.j.onHostAction('acortar'); while (m.S().fase !== 'finTurno' || !ver().finDeRonda) { if (m.S().fase === 'turno') m.tocar('acertada'); else m.j.onTimeout(); } assert.equal(ver().continuar, 'Ver el resultado');
});
test('controles del anfitrión', () => {
  const m = montar({ n: 6 }); while (m.S().fase !== 'preparar') m.j.onTimeout(); const a = m.actor(); assert.ok(m.j.getHostControls().includes('relevo')); m.j.onHostAction('relevo'); assert.notEqual(m.actor(), a);
  m.j.onHostAction('calma'); assert.equal(m.S().segundos, 60); m.j.onHostAction('prisa'); m.j.onHostAction('prisa'); assert.equal(m.S().segundos, 30); assert.ok(!m.j.getHostControls().includes('prisa'));
  m.turno(); const n = m.S().saco[0]; const r = m.j.onHostAction('quitar'); assert.ok(!r.aviso.includes(m.S().cartas[n].texto)); assert.ok(!m.S().saco.includes(n)); assert.equal(m.j.getPublicState().total, 17); assert.ok(m.j.hasPending());
  m.j.onHostAction('acortar'); vaciar(m); assert.equal(m.S().fase, 'podio'); assert.deepEqual(m.j.getHostControls(), []); assert.ok(m.j.onHostAction('nada').error);
});
test('guardar y recuperar a mitad de turno', () => {
  const m = montar(); m.turno(); m.tocar('acertada'); const d = JSON.parse(JSON.stringify(m.j.serialize())); const x = montar(); x.j.restore(d); assert.deepEqual(x.j.getPublicState(), m.j.getPublicState()); assert.ok(x.tocar('acertada').ok); assert.throws(() => x.j.restore({ fase: 'otra' }));
});
