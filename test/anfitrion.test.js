import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { servidor, Cliente, hasta, salaDe, automatizar } from './bots.js';

const con = (op, fn) => async () => { const a = await servidor(op); const cs = []; try { await fn(a, cs); } finally { cs.forEach((c) => c.cortar()); await a.cerrar(); } };
const oir = (c) => { const l = []; c.s.on('aviso', (t) => l.push(t)); return l; };
describe('mando del anfitrión', { concurrency: 4 }, () => {
  test('saltar deja un margen a quien está jugando y avisa a todos, también a la tele', con({ msAvisoSalto: 700 }, async (a, cs) => {
    const l = await salaDe(a.url, 2, { tutorial: false }); const t = new Cliente(a.url); cs.push(...l, t); await t.pedir('tele:conectar', { codigo: l[0].codigo }); const o = [oir(l[1]), oir(t)];
    await l[0].mandar('empezar'); await hasta(() => l[0].estado.juego); assert.equal((await l[0].mandar('saltar')).ok, true); assert.equal(a.gestor.salas.get(l[0].codigo).partida.logica.S.fase, 'elegir');
    assert.equal((await l[0].mandar('saltar')).ok, false, 'insistir no quita el margen'); const at = l.find((c) => c.estado.yo.juego.puede); const v = at.estado.juego.atacables.at(-1); assert.equal((await at.jugar('votar', { valor: v })).ok, true);
    await hasta(() => l[0].estado.juego.fase === 'anuncio'); assert.equal(l[0].estado.juego.ataque.casilla, v); await hasta(() => o.every((x) => /cierra esta fase/.test(x[0])));
  }));
  test('30 segundos más, controles del juego y opciones múltiples', con({}, async (a, cs) => {
    const l = await salaDe(a.url, 2, { tutorial: false }); cs.push(...l); const [h] = l;
    for (const valor of [['pregunta'], ['pregunta', 'x'], 'pregunta', null, ['pregunta', 'pregunta']]) assert.equal((await h.mandar('opcion', { id: 'pruebas', valor })).ok, false);
    assert.equal((await h.mandar('opcion', { id: 'pruebas', valor: ['pistas', 'pregunta'] })).ok, true); await hasta(() => h.estado.sala.opciones.pruebas.join() === 'pregunta,pistas');
    await h.mandar('empezar'); await hasta(() => h.estado.juego); const r = h.estado.sala.tiempo.restante; await h.mandar('tiempo'); await hasta(() => h.estado.sala.tiempo.restante > r + 25000);
    assert.equal((await h.mandar('control', { id: 'cambiar' })).ok, false, 'no hay pregunta que cambiar'); assert.equal((await h.mandar('control', { id: 'constructor' })).ok, false);
    assert.equal((await h.mandar('control', { id: 'alargar' })).ok, true); await hasta(() => h.estado.juego.totalTurnos === 8);
  }));
  test('ceder el mando es definitivo aunque el anterior se reconecte', con({}, async (a, cs) => {
    const l = await salaDe(a.url, 3); cs.push(...l); assert.equal((await l[0].mandar('ceder', { jugador: l[1].id })).ok, true); await hasta(() => l[2].estado.sala.anfitrionId === l[1].id);
    l[0].cortar(); await l[0].volver(); assert.equal((await l[0].mandar('empezar')).ok, false); assert.equal((await l[1].mandar('empezar')).ok, true);
  }));
  test('partida entera con avance a mano y un anfitrión que toca todos los controles', con({ aceleracion: 40 }, async (a, cs) => {
    const l = await salaDe(a.url, 6); cs.push(...l); const [h] = l; await h.mandar('opcion', { id: 'avance', valor: 'mano' }); l.forEach((c) => automatizar(c)); const f = h.alEstado; const usados = new Set(); let ultima = -1;
    h.alEstado = (e) => { f(e); if (!e.juego || e.sala.estado !== 'jugando' || ultima === e.juego.nFase) return; const n = ultima = e.juego.nFase;
      if (!e.sala.tiempo.activo) { h.mandar('saltar'); return; } const id = e.sala.controles.filter((c) => !usados.has(c))[0]; if (id && n % 2) { usados.add(id); h.mandar('control', { id }); } };
    await h.mandar('empezar'); await hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), 'podio', 60000); assert.deepEqual([...usados].sort(), ['acortar', 'alargar', 'calma', 'cambiar', 'prisa']); for (const c of l) assert.deepEqual(c.errores, []);
  }));
});
