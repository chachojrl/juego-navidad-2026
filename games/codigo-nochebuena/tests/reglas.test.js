import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crear, validarContenido } from '../servidor.js';
import { limpiarTexto, clave } from '../../../server/texto.js';

const contenido = { palabras: JSON.parse(fs.readFileSync(new URL('../contenido/palabras.json', import.meta.url), 'utf8')) };
const semilla = (n) => { let a = n; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; };
/** Partida sin red ni relojes: el test decide cuándo se agota el tiempo. */
function montar({ n = 6, opciones = {}, memoria = {}, historial = {}, azar = semilla(5), listo = true } = {}) {
  const gente = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nombre: `Persona${i}`, equipo: i % 2 ? 'abetos' : 'estrellas', conectado: true })); const m = { gente, terminado: 0 };
  m.j = crear({
    opciones: { tableros: 1, segundos: 120, ...opciones }, contenido, memoria, historial, azar, limpiarTexto, clave, jugadores: () => gente, jugador: (id) => gente.find((p) => p.id === id) || null,
    iniciarTiempo: (ms) => { m.tiempo = ms; }, pararTiempo: () => { m.tiempo = null; }, ampliarTiempo() {}, transcurrido: () => 0, cambio() {}, efecto() {}, terminar: () => { m.terminado++; },
  });
  m.hacer = (id, t, d = {}) => m.j.onAction(id, t, d); m.j.init(); m.j.start(); m.S = () => m.j.S; if (listo) m.j.onTimeout();
  m.cap = () => m.S().capitan[m.S().equipo]; m.rival = () => (m.S().equipo === 'estrellas' ? 'abetos' : 'estrellas');
  m.votan = () => gente.filter((p) => p.equipo === m.S().equipo && p.conectado && !m.S().saben[p.id]);
  m.pista = (texto = 'Zepelín', numero = 2) => m.hacer(m.cap(), 'pista', { texto, numero });
  m.de = (tipo) => m.S().casillas.findIndex((c) => c.tipo === tipo && !c.vista);
  m.todos = (valor) => { const n = m.S().n; for (const p of m.votan()) if (m.S().n === n) assert.ok(m.hacer(p.id, 'votar', { n, valor }).ok); };
  m.paso = () => { assert.equal(m.S().fase, 'finTurno'); assert.equal(m.tiempo, null); m.j.onTimeout(); assert.equal(m.S().fase, 'pista'); };
  return m;
}

test('contenido: una sola palabra, sin repetir y de sobra', () => { validarContenido(contenido); assert.ok(contenido.palabras.length >= 500); assert.equal(new Set(contenido.palabras.map((p) => clave(p.texto))).size, contenido.palabras.length); assert.throws(() => validarContenido({ palabras: [] })); });
test('reparto del tablero: 9, 8, 7 y un carbón', () => {
  const m = montar(); const S = m.S(); const c = (t) => S.casillas.filter((x) => x.tipo === t).length; assert.equal(S.casillas.length, 25); assert.deepEqual([c(S.equipo), c(m.rival()), c('nadie'), c('carbon')], [9, 8, 7, 1]); assert.equal(S.fase, 'pista');
});
test('capitanes: se ofrecen, se arrepienten y, si no, al azar', () => {
  const m = montar({ listo: false }); assert.ok(m.hacer('p0', 'capitan').ok); assert.match(m.hacer('p2', 'capitan').error, /adelantado/); m.hacer('p0', 'capitan'); assert.equal(m.S().capitan.estrellas, null); m.hacer('p2', 'capitan'); m.hacer('p1', 'capitan'); assert.equal(m.S().fase, 'pista'); assert.deepEqual(m.S().capitan, { estrellas: 'p2', abetos: 'p1' });
  const x = montar(); assert.ok(x.S().capitan.estrellas && x.S().capitan.abetos);
});
test('la clave solo la recibe el capitán de cada equipo', () => {
  const m = montar(); const s = m.j.getPublicState(); assert.ok(s.casillas.every((c) => c.tipo === null)); assert.ok(!JSON.stringify(s).includes('carbon'));
  for (const p of m.gente) { const y = m.j.getPlayerState(p.id); if (Object.values(m.S().capitan).includes(p.id)) assert.equal(y.clave.length, 25); else { assert.equal(y.clave, null); assert.ok(!JSON.stringify(y).includes('carbon')); } }
  m.pista(); m.todos(m.de(m.S().equipo)); assert.equal(m.j.getPublicState().casillas.filter((c) => c.tipo).length, 1);
});
test('pistas: una palabra, que no esté en el tablero, y con número', () => {
  const m = montar(); const w = m.S().casillas.find((c) => c.texto.length > 5).texto; const no = (t, n = 2) => assert.ok(m.pista(t, n).error, `${t} ${n}`);
  no('dos palabras'); no('uno,dos'); no(''); no(null); no('!!'); no(w); no(w.toUpperCase()); no(`${w}s`); no(`super${w}`); no('Zepelín', 0); no('Zepelín', 10); no('Zepelín', '2'); no('Zepelín', 1.5);
  assert.ok(m.hacer(m.votan()[0].id, 'pista', { texto: 'Zepelín', numero: 1 }).error); assert.ok(m.hacer(m.S().capitan[m.rival()], 'pista', { texto: 'Zepelín', numero: 1 }).error); assert.ok(m.pista().ok); assert.equal(m.S().fase, 'adivinar'); assert.equal(m.S().quedanIntentos, 3);
});
test('se destapa por mayoría; el voto se puede cambiar; el capitán y el rival no votan', () => {
  const m = montar({ n: 10 }); m.pista(); const [a, b, c, d] = m.votan().map((p) => p.id); const i = m.de(m.S().equipo); const v = (id, valor) => m.hacer(id, 'votar', { n: m.S().n, valor }); assert.match(v(m.cap(), i).error, /clave/); assert.match(v(m.gente.find((p) => p.equipo !== m.S().equipo).id, i).error, /otro equipo/);
  for (const x of [-1, 25, 1.5, '3', null, 'otra']) assert.ok(v(a, x).error); v(a, i); v(b, i); assert.equal(m.S().casillas[i].vista, false); v(b, i); v(c, i); assert.equal(m.j.getPublicState().casillas[i].votos, 2); const n = m.S().n; v(d, i); assert.ok(m.S().casillas[i].vista);
  assert.ok(m.hacer(b, 'votar', { n, valor: i }).ok); assert.deepEqual(m.S().votos, {}, 'un voto tardío no cuenta para la siguiente');
});
test('acertar sigue hasta número más uno; fallar o plantarse pasa el turno', () => {
  const m = montar(); const e = m.S().equipo; m.pista('Zepelín', 1); m.todos(m.de(e)); assert.equal(m.S().fase, 'adivinar'); m.todos(m.de(e)); m.paso(); assert.notEqual(m.S().equipo, e);
  m.pista(); m.todos(m.de('nadie')); assert.match(m.j.getPublicState().relato, /de nadie/); m.paso(); assert.equal(m.S().equipo, e); m.pista(); const antes = m.S().palabras[m.rival()]; const r = m.rival(); m.todos(m.de(r)); m.paso(); assert.equal(m.S().palabras[r], antes + 1); assert.equal(m.S().equipo, r); m.pista(); m.todos('plantarse'); m.paso(); assert.equal(m.S().equipo, e); m.pista(); m.j.onTimeout(); assert.match(m.j.getPublicState().relato, /tiempo/); m.paso(); assert.equal(m.S().equipo, r);
});
test('el carbón regala el tablero al rival', () => { const m = montar(); const r = m.rival(); m.pista(); m.todos(m.de('carbon')); assert.equal(m.S().fase, 'finTablero'); assert.deepEqual(m.S().fin, { gana: r, motivo: 'carbon' }); assert.ok(m.j.getPublicState().casillas.every((c) => c.tipo)); m.j.onTimeout(); assert.equal(m.S().ganador, r); assert.equal(m.terminado, 1); assert.ok(m.j.getResults().jugadores.every((j) => j.gana === (m.gente.find((p) => p.id === j.id).equipo === r))); });
test('gana quien destapa las suyas, aunque la última la destape el rival', () => {
  const m = montar(); const e = m.S().equipo; m.pista('Zepelín', 9); for (let i = 0; i < 9; i++) m.todos(m.de(e)); assert.deepEqual(m.S().fin, { gana: e, motivo: 'completo' });
  const x = montar(); const r = x.rival(); for (const c of x.S().casillas.filter((k) => k.tipo === r).slice(1)) c.vista = true; x.pista(); x.todos(x.de(r)); assert.equal(x.S().fin.gana, r);
});
test('al mejor de tres: cambia quien empieza, los capitanes rotan y para con dos', () => {
  const m = montar({ opciones: { tableros: 3 } }); const e = m.S().equipo; const caps = [m.S().capitan[e]]; const fin = (eq) => { if (m.S().equipo !== eq) m.j.onTimeout(); m.pista('Zepelín', 9); while (m.S().fase === 'adivinar') m.todos(m.de(eq)); };
  fin(e); m.j.onTimeout(); assert.equal(m.S().fase, 'capitanes'); assert.notEqual(m.S().equipo, e); m.j.onTimeout(); caps.push(m.S().capitan[e]); assert.notEqual(caps[0], caps[1]); fin(e); m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); assert.equal(m.S().ganados[e], 2);
});
test('aunque nadie juegue, termina', () => { const m = montar({ opciones: { tableros: 3 } }); let i = 0; while (m.S().fase !== 'podio' && i++ < 300) m.j.onTimeout(); assert.equal(m.S().fase, 'podio'); });
test('si se va el capitán, otro toma el relevo y el anterior ya no vota', () => {
  const m = montar({ n: 8 }); const c = m.gente.find((p) => p.id === m.cap()); c.conectado = false; m.j.onPlayerLeave(c.id, false); assert.notEqual(m.cap(), c.id); c.conectado = true; m.j.onPlayerReconnect(c.id); assert.equal(m.j.getPlayerState(c.id).clave, null); assert.equal(m.j.getPlayerState(c.id).sabe, true); m.pista(); assert.match(m.hacer(c.id, 'votar', { n: m.S().n, valor: 0 }).error, /clave/);
  const x = montar({ n: 4 }); const d = x.gente.find((p) => p.id === x.cap()); d.conectado = false; x.j.onPlayerLeave(d.id, false); assert.equal(x.cap(), d.id, 'con uno solo para adivinar se espera al capitán'); d.conectado = true; assert.ok(x.pista().ok);
});
test('si se va quien faltaba por votar, se cuenta con los que quedan', () => { const m = montar({ n: 8 }); m.pista(); const [a, b, c] = m.votan(); const i = m.de(m.S().equipo); m.hacer(a.id, 'votar', { n: m.S().n, valor: i }); b.conectado = false; m.j.onPlayerLeave(b.id, false); assert.equal(m.S().casillas[i].vista, false); c.conectado = false; m.j.onPlayerLeave(c.id, false); assert.ok(m.S().casillas[i].vista); });
test('controles del anfitrión', () => {
  const m = montar({ n: 8 }); m.pista(); assert.ok(m.j.getHostControls().includes('anular')); const e = m.S().equipo; m.j.onHostAction('anular'); assert.equal(m.S().fase, 'pista'); assert.equal(m.S().equipo, e); assert.equal(m.S().pistas.length, 0); m.pista(); m.todos(m.de(e)); assert.ok(!m.j.getHostControls().includes('anular'));
  const c = m.cap(); const r = m.j.onHostAction('relevo'); assert.notEqual(m.cap(), c); assert.match(r.aviso, /capitán/); m.j.onHostAction('prisa'); assert.equal(m.S().segundos, 90); m.j.onHostAction('calma'); assert.equal(m.S().segundos, 120); assert.ok(m.j.hasPending()); assert.ok(m.j.onHostAction('x').error);
});
test('no repite palabras entre partidas', () => { const historial = {}; const v = new Set(); for (let i = 0; i < 20; i++) for (const c of montar({ historial, azar: semilla(i + 1) }).S().casillas) { assert.ok(!v.has(c.texto)); v.add(c.texto); } });
test('el reloj solo corre desde que se da la pista', () => {
  const m = montar(); assert.equal(m.tiempo, null); assert.equal(m.j.getPublicState().sinReloj, true); m.pista(); assert.equal(m.tiempo, 120000); assert.equal(m.j.getPublicState().sinReloj, false);
  m.j.onHostAction('anular'); assert.equal(m.tiempo, null); m.pista(); m.todos('plantarse'); m.paso(); assert.equal(m.tiempo, null); m.j.onTimeout(); assert.match(m.j.getPublicState().relato, /salta/);
});
test('al acabar un turno se espera al anfitrión, que da paso al otro equipo', () => {
  const m = montar({ n: 8 }); const e = m.S().equipo, r = m.rival(); assert.equal(m.j.getPublicState().continuar, null); m.pista(); m.todos(m.de('nadie')); const s = m.j.getPublicState();
  assert.equal(s.fase, 'finTurno'); assert.equal(m.tiempo, null); assert.equal(s.sinReloj, false); assert.equal(m.j.hasPending(), false); assert.match(s.continuar, /^Pasar el turno a /); assert.ok(s.pista); assert.ok(!JSON.stringify(s).includes('carbon'));
  for (const p of m.gente) for (const t of ['pista', 'votar', 'capitan']) assert.ok(m.hacer(p.id, t, { n: s.n, valor: 0, texto: 'Zepelín', numero: 1 }).error); assert.equal(m.S().equipo, e); m.paso(); assert.equal(m.S().equipo, r); assert.equal(m.j.getPublicState().pista, null);
  m.pista(); m.todos(m.de('carbon')); assert.equal(m.tiempo, null); assert.equal(m.j.getPublicState().continuar, 'Ver el resultado');
});
test('guardar y recuperar', () => { const m = montar(); m.pista(); const d = JSON.parse(JSON.stringify(m.j.serialize())); const x = montar(); x.j.restore(d); assert.deepEqual(x.j.getPublicState(), m.j.getPublicState()); x.todos(x.de(x.S().equipo)); assert.throws(() => x.j.restore({ fase: 'y' })); });
