import test from 'node:test';
import assert from 'node:assert/strict';
import { FASES, TRANSICIONES, PRUEBAS } from '../servidor.js';
import { montar, semilla } from './ayuda.js';
import { rival } from '../tablero.js';

const id = (S, e, i = 0) => `${e === 'jovenes' ? 'j' : 'm'}${i}`;
const mal = (q) => q.opciones.findIndex((_, i) => i !== q.correcta && !q.ocultas.includes(i));

test('máquina de estados: todas las fases existen y son alcanzables', () => {
  const dest = new Set(Object.values(TRANSICIONES).flat());
  for (const f of Object.keys(FASES)) { assert.ok(TRANSICIONES[f], f); assert.ok(dest.has(f), f); }
  for (const f of dest) assert.ok(FASES[f], f);
});
test('rechaza acciones de otra fase, de otro equipo o de quien no tiene equipo', () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.j.S; const r = rival(S.atacante);
  assert.ok(m.hacer(id(S, r), 'votar', { valor: 0 }).error);
  assert.ok(m.hacer(id(S, S.atacante), 'responder', { opcion: 0 }).error);
  assert.ok(m.hacer(id(S, S.atacante), 'votar', { valor: 12 }).error);
  assert.ok(m.hacer(id(S, S.atacante), 'votar', { valor: 'constructor' }).error);
  assert.ok(m.hacer(id(S, S.atacante), 'constructor', {}).error);
  assert.ok(m.hacer('nadie', 'votar', {}).error);
  m.gente.push({ id: 'x', nombre: 'X', equipo: null, conectado: true }); assert.ok(m.hacer('x', 'votar', { valor: 0 }).error);
  assert.throws(() => m.j.ir('podio'));
});
test('ataque superado con apuesta: conquista y gana lo apostado', () => {
  const m = montar().empezar(); m.j.S.puntos = { jovenes: 300, mayores: 300 };
  const S = m.atacar('pregunta', { apuesta: 200 }); const a = S.atacante; const v = S.ataque.valor;
  assert.equal(S.fase, 'pregunta'); assert.equal(S.ataque.apuesta, 200);
  assert.ok(m.hacer(id(S, rival(a)), 'responder', { opcion: 0 }).error);
  m.hacer(id(S, a), 'responder', { opcion: S.q.correcta });
  assert.equal(S.fase, 'resultado'); assert.equal(S.puntos[a], 300 + 200 + v); assert.equal(S.tablero[S.ataque.casilla].dueno, a);
});
test('ataque fallado: pierde la apuesta y el rival roba por la mitad', () => {
  const m = montar().empezar(); m.j.S.puntos = { jovenes: 300, mayores: 300 };
  const S = m.atacar('pregunta', { apuesta: 100 }); const a = S.atacante, r = rival(a); const v = S.ataque.valor;
  m.hacer(id(S, a), 'responder', { opcion: mal(S.q) });
  assert.equal(S.fase, 'avisoRobo'); assert.equal(S.puntos[a], 200);
  assert.ok(!JSON.stringify(m.j.getPublicState()).includes('"correcta"'));
  m.j.onTimeout(); assert.equal(S.fase, 'roboPregunta');
  assert.equal(m.j.getPublicState().q.correcta, undefined);
  m.hacer(id(S, r), 'responder', { opcion: S.q.correcta });
  assert.equal(S.puntos[r], 300 + v / 2); assert.equal(S.tablero[S.ataque.casilla].dueno, r); assert.equal(S.resultado.modo, 'robo');
});
test('robo fallado: la casilla queda como estaba', () => {
  const m = montar().empezar(); const S = m.atacar('pregunta');
  m.j.onTimeout(); m.j.onTimeout(); m.j.onTimeout();
  assert.equal(S.fase, 'resultado'); assert.equal(S.tablero[S.ataque.casilla].dueno, null); assert.deepEqual(S.puntos, { jovenes: 0, mayores: 0 });
});
test('apuestas: no más de lo que hay, empate prudente y sin votos cero', () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.j.S; S.puntos = { jovenes: 150, mayores: 150 }; S.bolsa = ['pregunta'];
  m.j.onTimeout(); S.ataque.sorpresa = null; m.j.onTimeout(); assert.equal(S.fase, 'apuesta');
  const [p, q] = m.de(S.atacante);
  assert.ok(m.hacer(p.id, 'votar', { valor: 200 }).error); assert.ok(m.hacer(p.id, 'votar', { valor: 50 }).error); assert.ok(m.hacer(p.id, 'votar', { valor: -100 }).error);
  m.hacer(p.id, 'votar', { valor: 100 }); m.hacer(q.id, 'votar', { valor: 0 });
  assert.equal(S.ataque.apuesta, 0);
  const n = montar().empezar(); n.j.S.puntos = { jovenes: 0, mayores: 0 }; n.atacar('pregunta'); assert.equal(n.j.S.fase, 'pregunta', 'sin puntos no hay apuesta');
});
test('comodín 50/50 por mayoría, una vez y solo tipo test', () => {
  const m = montar({ jovenes: 3, mayores: 3 }).empezar(); const S = m.atacar('pregunta'); const [a, b] = m.de(S.atacante); const e = S.atacante;
  m.hacer(a.id, 'responder', { opcion: mal(S.q) });
  m.hacer(a.id, 'comodin', { tipo: 'cincuenta' }); assert.equal(S.q.ocultas.length, 0, 'uno de tres no es mayoría');
  m.hacer(b.id, 'comodin', { tipo: 'cincuenta' });
  assert.equal(S.q.ocultas.length, 2); assert.ok(!S.q.ocultas.includes(S.q.correcta)); assert.equal(S.comodines[e].cincuenta, 0);
  assert.ok(m.hacer(b.id, 'comodin', { tipo: 'cincuenta' }).error); assert.ok(m.hacer(b.id, 'responder', { opcion: S.q.ocultas[0] }).error);
  assert.ok(m.hacer(m.de(rival(e))[0].id, 'comodin', { tipo: 'tiempo' }).error);
  const n = montar().empezar(); const T = n.atacar('linea'); assert.ok(n.hacer(n.de(T.atacante)[0].id, 'comodin', { tipo: 'cincuenta' }).error);
});
test('comodín tiempo extra: 15 segundos', () => {
  const m = montar().empezar(); const S = m.atacar('linea'); m.hacer(m.de(S.atacante)[0].id, 'comodin', { tipo: 'tiempo' });
  assert.equal(m.ampliado, 15000); assert.equal(S.comodines[S.atacante].tiempo, 0);
});
test('escudo: protege durante dos turnos rivales', () => {
  const m = montar().empezar(); const S = m.j.S; const e = S.atacante, r = rival(e); const p = m.de(e)[0].id;
  assert.ok(m.hacer(p, 'comodin', { tipo: 'escudo', casilla: 12 }).error);
  S.tablero[12].dueno = e; S.tablero[13].dueno = r;
  m.hacer(p, 'comodin', { tipo: 'escudo', casilla: 12 }); assert.equal(S.tablero[12].escudo, 2);
  const libre = () => { while (S.fase !== 'elegir' || S.atacante === e) m.j.onTimeout(); return m.j.getPublicState().atacables.includes(12); };
  assert.equal(libre(), false); const t1 = S.turno;
  while (S.turno === t1) m.j.onTimeout();
  assert.equal(libre(), false); const t2 = S.turno;
  while (S.turno === t2) m.j.onTimeout();
  if (S.tablero[12].dueno === e && S.tablero[13].dueno === r) assert.equal(libre(), true);
  assert.equal(S.tablero[12].escudo, 0);
});
test('sorpresas: ocultas hasta elegir; dobles duplica; comodín se regala; relámpago da 100', () => {
  const m = montar().empezar(); const S = m.j.S;
  assert.ok(m.j.getPublicState().tablero.every((c) => c.sorpresa === null && !('vista' in c)));
  assert.ok(!JSON.stringify([m.j.getPublicState(), m.j.getPlayerState('j0')]).match(/dobles|relampago":"|"comodin"/));
  const i = m.j.getPublicState().atacables[0]; for (const c of S.tablero) c.sorpresa = null;
  S.tablero[i].sorpresa = 'dobles'; S.bolsa = ['pregunta', 'pregunta']; m.hacer(m.de(S.atacante)[0].id, 'votar', { valor: i });
  assert.equal(S.ataque.valor, S.ataque.nivel * 200);
  const n = montar().empezar(); const T = n.atacar('pregunta'); T.tablero[T.ataque.casilla].sorpresa = 'comodin';
  n.hacer(n.de(T.atacante)[0].id, 'responder', { opcion: T.q.correcta });
  assert.ok(T.resultado.extra); assert.equal(Object.values(T.comodines[T.atacante]).reduce((a, b) => a + b), 4);
  const o = montar().empezar(); const U = o.j.S; const k = o.j.getPublicState().atacables[0]; for (const c of U.tablero) c.sorpresa = null; U.tablero[k].sorpresa = 'relampago';
  o.hacer(o.de(U.atacante)[0].id, 'votar', { valor: k }); o.j.onTimeout(); assert.equal(U.fase, 'relampago');
  o.hacer('j0', 'responder', { opcion: U.q.correcta }); o.hacer('m0', 'responder', { opcion: mal(U.q) });
  assert.equal(U.puntos.jovenes, 100); assert.equal(U.fase, 'relampagoFin');
});
test('remontada: comodín extra una sola vez', () => {
  const m = montar().empezar(); const S = m.j.S; S.puntos = { jovenes: 2000, mayores: 0 };
  m.atacar('pregunta'); while (S.fase !== 'resultado') m.j.onTimeout();
  assert.equal(S.resultado.remontada.equipo, 'mayores'); assert.equal(Object.values(S.comodines.mayores).reduce((a, b) => a + b), 4);
  m.j.onTimeout(); m.atacar('pregunta'); while (S.fase !== 'resultado') m.j.onTimeout(); assert.equal(S.resultado.remontada, null);
});
test('diccionario: secreto para el atacante, trolas puntuadas en porcentaje', () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.atacar('diccionario'); const e = S.atacante; const [r1, r2] = m.de(rival(e)); const [a1, a2] = m.de(e);
  assert.equal(S.fase, 'diccEscribir'); const real = S.dicc.palabra.definicion;
  assert.ok(m.j.getPlayerState(r1.id).escribe.definicion === real);
  assert.ok(!JSON.stringify(m.j.getPlayerState(a1.id)).includes(real)); assert.ok(!JSON.stringify(m.j.getPublicState()).includes(real));
  assert.ok(m.hacer(r1.id, 'escribir', { texto: real.toUpperCase() + '!' }).error); assert.ok(m.hacer(a1.id, 'escribir', { texto: 'hola que tal' }).error);
  m.hacer(r1.id, 'escribir', { texto: 'un gorro de lana para gatos' }); m.hacer(r2.id, 'escribir', { texto: '<b>una sopa de piedras</b>' });
  assert.equal(S.fase, 'diccAdivinar'); assert.equal(m.j.getPublicState().q.autores, undefined);
  const trola = S.q.autores.findIndex((l) => l.includes(r1.id));
  m.hacer(a1.id, 'responder', { opcion: trola }); m.hacer(a2.id, 'responder', { opcion: trola });
  assert.equal(S.est[r1.id].trolas, 100); assert.equal(S.est[r1.id].enganados, 2); assert.equal(S.fase, 'avisoRobo');
  m.j.onTimeout(); assert.equal(S.fase, 'roboDiccionario'); assert.equal(S.q.generacion, e);
  for (const p of [r1, r2]) m.hacer(p.id, 'responder', { opcion: S.q.correcta }); assert.equal(S.resultado.ganador, rival(e));
});
test('línea temporal: valida el orden, no filtra años y admite robo', () => {
  const m = montar().empezar(); const S = m.atacar('linea'); const e = S.atacante; const a = m.de(e)[0].id, r = m.de(rival(e))[0].id;
  for (const o of [[0, 1, 2, 3], [0, 0, 1, 2, 3], ['0', 1, 2, 3, 4], 'x', null]) assert.ok(m.hacer(a, 'ordenar', { orden: o }).error);
  assert.ok(!/anio|bueno/.test(JSON.stringify([m.j.getPublicState(), m.j.getPlayerState(a), m.j.getPlayerState(r)])));
  m.hacer(a, 'ordenar', { orden: [...S.linea.bueno].reverse() }); assert.equal(S.fase, 'avisoRobo'); m.j.onTimeout();
  m.hacer(r, 'ordenar', { orden: S.linea.bueno }); assert.equal(S.resultado.ganador, rival(e)); assert.equal(m.j.getPublicState().resultado.revelaciones[0].solucion.length, 5);
});
test('duelo: predicciones, permisos y casilla para el ganador sin robo', () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.atacar('duelo'); assert.equal(S.fase, 'dueloPrediccion');
  const { jovenes: J, mayores: M } = S.duelo.reps; const otros = m.gente.filter((p) => ![J, M].includes(p.id));
  assert.ok(m.hacer(J, 'votar', { valor: 'jovenes' }).error); for (const p of otros) m.hacer(p.id, 'votar', { valor: 'mayores' });
  for (let i = 0; i < 2; i++) {
    assert.equal(S.fase, 'dueloPregunta'); assert.ok(m.hacer(otros[0].id, 'responder', { opcion: 0 }).error);
    m.hacer(M, 'responder', { opcion: S.q.correcta }); m.hacer(J, 'responder', { opcion: mal(S.q) }); assert.equal(S.fase, 'dueloFin'); m.j.onTimeout();
  }
  assert.equal(S.fase, 'resultado', '2-0 cierra el duelo'); assert.equal(S.resultado.ganador, 'mayores'); assert.equal(S.est[otros[0].id].puntos, 50); assert.equal(S.resultado.modo, 'competicion');
});
test('pistas: un intento por pista, porcentajes y menos puntos cuantas más pistas', () => {
  const m = montar({ jovenes: 1, mayores: 3 }).empezar(); const S = m.atacar('pistas'); const v = S.ataque.valor;
  assert.equal(m.j.getPublicState().pista.pistas.length, 1); assert.ok(!('x' in m.j.getPublicState().pista));
  m.hacer('j0', 'intentar', { texto: 'ni idea' }); assert.ok(m.hacer('j0', 'intentar', { texto: 'otra' }).error);
  for (const p of m.de('mayores')) m.hacer(p.id, 'intentar', { paso: true });
  assert.equal(S.pista.n, 2);
  m.reloj = 100; m.hacer('m0', 'intentar', { texto: S.pista.x.respuesta }); m.hacer('m1', 'intentar', { paso: true }); m.hacer('m2', 'intentar', { paso: true });
  m.reloj = 9000; m.hacer('j0', 'intentar', { texto: S.pista.x.respuesta });
  assert.equal(S.resultado.ganador, 'jovenes', '100 % gana a 33 % aunque tarde más'); assert.equal(S.resultado.puntos, v * 1.25);
});
test('pistas: si nadie acierta en cinco, nadie se la queda', () => {
  const m = montar().empezar(); const S = m.atacar('pistas'); for (let i = 0; i < 5; i++) m.j.onTimeout(); assert.equal(S.fase, 'resultado'); assert.equal(S.resultado.ganador, null);
});
test('las pruebas no se repiten dos veces seguidas', () => {
  for (let n = 0; n < 200; n++) { const m = montar({ azar: semilla(n) }).empezar(); let u = null; for (let i = 0; i < 25; i++) { const t = m.j.siguienteTipo(); assert.ok(PRUEBAS[t]); assert.notEqual(t, u); u = t; } }
});
test('final: campanadas, bonus, muerte súbita y premios', () => {
  const m = montar({ jovenes: 1, mayores: 3, opciones: { turnos: 6 } }).empezar(); const S = m.j.S;
  while (S.fase !== 'campanada') m.j.onTimeout(); assert.equal(S.turno, 6);
  S.puntos = { jovenes: 0, mayores: 0 }; for (const c of S.tablero) if (!c.base) c.dueno = null;
  for (let i = 0; i < 5; i++) { assert.equal(S.fase, 'campanada'); const c = S.q.correcta; m.hacer('j0', 'responder', { opcion: c }); for (const p of m.de('mayores')) m.hacer(p.id, 'responder', { opcion: c }); m.j.onTimeout(); }
  assert.equal(S.fase, 'recuento'); assert.deepEqual(S.puntos, { jovenes: 550, mayores: 550 }, 'mismo porcentaje, mismo reparto; 50 por la base');
  m.j.onTimeout(); assert.equal(S.fase, 'subita');
  m.j.onTimeout(); m.j.onTimeout(); assert.equal(S.fase, 'subita', 'sigue el empate');
  m.reloj = 500; m.hacer('j0', 'responder', { opcion: S.q.correcta }); m.reloj = 900; for (const p of m.de('mayores')) m.hacer(p.id, 'responder', { opcion: S.q.correcta });
  assert.equal(S.muerte.ganador, 'jovenes'); m.j.onTimeout(); assert.equal(S.fase, 'podio'); assert.equal(m.terminado, 1);
  assert.equal(S.podio.premios.rapido.nombre, 'Joven 0'); assert.equal(S.podio.personas.length, 4); assert.ok(S.podio.personas.every((p) => p.frase));
  assert.ok(m.j.getResults().jugadores.find((p) => p.id === 'j0').gana);
});
test('muerte súbita interminable: decide el azar tras cinco rondas', () => {
  const m = montar({ opciones: { turnos: 6 } }).empezar(); for (let i = 0; i < 400 && m.j.S.fase !== 'podio'; i++) m.j.onTimeout(); assert.equal(m.j.S.fase, 'podio'); assert.equal(m.j.S.muerte.ronda, 5);
});
test('desconexiones: solo cuentan los conectados y la fase se cierra', () => {
  const m = montar({ jovenes: 3, mayores: 3 }).empezar(); const S = m.atacar('pregunta'); const [a, b, c] = m.de(S.atacante);
  m.hacer(a.id, 'responder', { opcion: S.q.correcta }); b.conectado = false; m.j.onPlayerLeave(b.id); assert.equal(S.fase, 'pregunta'); c.conectado = false; m.j.onPlayerLeave(c.id);
  assert.equal(S.fase, 'resultado'); assert.equal(S.resultado.ganador, S.atacante);
});
test('un equipo entero desconectado no bloquea la partida', () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); for (const p of m.de('mayores')) p.conectado = false;
  for (let i = 0; i < 400 && m.j.S.fase !== 'podio'; i++) m.j.onTimeout(); assert.equal(m.j.S.fase, 'podio');
});
test('guardar y restaurar en cualquier fase da el mismo estado', () => {
  const m = montar({ jovenes: 2, mayores: 2, opciones: { tutorial: true } }).empezar(); const vistas = new Set();
  for (let i = 0; i < 400 && m.j.S.fase !== 'podio'; i++) {
    vistas.add(m.j.S.fase); const copia = JSON.parse(JSON.stringify(m.j.serialize())); const antes = JSON.stringify([m.j.getPublicState(), m.j.getPlayerState('j0')]);
    m.j.restore(copia); assert.equal(JSON.stringify([m.j.getPublicState(), m.j.getPlayerState('j0')]), antes); m.j.onTimeout();
  }
  assert.ok(vistas.size > 15);
});
test('cambiar de equipo a mitad de fase anula su voto', () => {
  const m = montar({ jovenes: 2, mayores: 2 }).empezar(); const S = m.j.S; const p = m.de(S.atacante)[0]; m.hacer(p.id, 'votar', { valor: m.j.getPublicState().atacables[0] });
  p.equipo = rival(p.equipo); m.j.onTeamChange(p.id); assert.ok(!(p.id in S.votos)); assert.equal(m.j.getPlayerState(p.id).puede, false);
});

test('tras un duelo en el último turno, la ronda final no arrastra su marcador', () => {
  const m = montar({ jovenes: 2, mayores: 2, opciones: { turnos: 6 } }).empezar(); const S = m.j.S; S.turno = S.totalTurnos; m.atacar('duelo');
  let vista = false; for (let i = 0; i < 200 && S.fase !== 'podio'; i++) { m.j.onTimeout(); const p = m.j.getPublicState(); if (S.fase === 'dueloPregunta') vista = !!p.duelo; if (S.final) assert.ok(!p.duelo, S.fase); if (S.fase === 'campanadaFin') assert.match(p.instruccion, /Nadie ha acertado/); }
  assert.ok(vista); assert.equal(S.fase, 'podio');
});

test('en el duelo, cada equipo ve lo que elige su duelista y nadie más lo ve', () => {
  const m = montar({ jovenes: 3, mayores: 3 }).empezar(); const S = m.atacar('duelo'); m.j.onTimeout(); assert.equal(S.fase, 'dueloPregunta');
  const J = S.duelo.reps.jovenes, M = S.duelo.reps.mayores; const de = (e, r) => m.de(e).find((p) => p.id !== r).id; const amigo = de('jovenes', J), rivalV = de('mayores', M);
  assert.equal(m.j.getPlayerState(amigo).companero.respuesta, null); m.hacer(J, 'responder', { opcion: 2 });
  assert.equal(m.j.getPlayerState(amigo).companero.respuesta, 2); assert.equal(m.j.getPlayerState(rivalV).companero.respuesta, null); assert.equal(m.j.getPlayerState(M).companero, null);
  assert.equal(m.j.getPublicState().q.respondieron, undefined); assert.doesNotMatch(JSON.stringify(m.j.getPlayerState(rivalV)), /"respuesta":2/);
  m.hacer(M, 'responder', { opcion: 1 }); assert.deepEqual(m.j.getPublicState().q.respondieron, { [J]: 2, [M]: 1 }); assert.equal(m.j.getPlayerState(amigo).companero, null);
});
