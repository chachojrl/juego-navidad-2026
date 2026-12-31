import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { servidor, Cliente, hasta, espera, carpeta, salaDe, automatizar } from './bots.js';

const SACO = { juego: 'saco-de-palabras' };
const fin = (l, ms = 100000) => hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), `podio (${l[0].estado?.juego?.fase}, ronda ${l[0].estado?.juego?.ronda})`, ms);
const con = (extra, f) => async () => { const a = await servidor(extra); const cs = []; try { await f(a, cs); } finally { cs.forEach((c) => c.cortar()); await a.cerrar(); } };

describe('el saco de palabras y la elección de juego', { concurrency: 4 }, () => {
for (const n of [4, 10, 30]) test(`partida completa con ${n} jugadores`, con({ aceleracion: 60 }, async (a, cs) => {
  const l = await salaDe(a.url, n, { ...SACO, opciones: { palabras: n === 10 ? 'propias' : 'juego', cartas: 18, reparto: n === 4 ? 'mismas' : 'distintas' } }); cs.push(...l); l.forEach((c) => automatizar(c)); const tele = new Cliente(a.url); cs.push(tele); await tele.pedir('tele:conectar', { codigo: l[0].codigo });
  const sala = a.gestor.salas.get(l[0].codigo); const fugas = [];
  const mirar = (c, id) => { const antes = c.alEstado; c.alEstado = (e) => { const y = e.yo?.juego; if (e.juego?.fase === 'turno' && ((!id && e.juego.carta) || (id && y?.papel === 'equipo' && y.carta))) fugas.push(id || 'tele'); antes?.(e); }; }; mirar(tele); l.forEach((c) => mirar(c, c.id));
  assert.ok((await l[0].mandar('empezar')).ok); await fin(l); for (const c of l) assert.deepEqual(c.errores, []); assert.deepEqual(fugas, []);
  const { puntos } = l[0].estado.juego; assert.equal(puntos.estrellas + puntos.abetos, 54); assert.equal(sala.jugadas, 1); assert.ok(l[0].estado.sala.jugadores.every((j) => j.puntos > 0));
}));
test('quien crea la sala elige juego y puede cambiar entre partidas sin perder el ranking', con({ aceleracion: 60 }, async (a, cs) => {
  const h = new Cliente(a.url); cs.push(h); const r = await h.crear('Ana', null); await hasta(() => h.estado); assert.equal(h.estado.sala.juegoId, null); assert.equal(h.estado.sala.impedimento, 'Elige un juego.'); assert.equal((await h.mandar('empezar')).ok, false);
  assert.deepEqual(r.catalogo.map((j) => j.id).sort(), ['bingo', 'codigo-nochebuena', 'duelo-generaciones', 'la-mentira', 'pinta-y-adivina', 'quien-de-nosotros', 'quien-lo-dijo', 'saco-de-palabras', 'ultimo-en-pie']); assert.equal((await h.mandar('juego', { id: '../x' })).ok, false);
  for (const n of ['Leo', 'Eva', 'Teo']) { const c = new Cliente(a.url); cs.push(c); await c.unirse(r.codigo, n); } assert.equal((await cs[1].mandar('juego', { id: 'saco-de-palabras' })).ok, false); assert.equal((await cs[1].mandar('repartir')).ok, false);
  await h.mandar('juego', { id: 'saco-de-palabras' }); await h.mandar('opcion', { id: 'cartas', valor: 18 }); assert.equal((await h.equipo('jovenes')).ok, false); assert.ok((await h.mandar('repartir')).ok); await hasta(() => h.estado.sala.jugadores.every((j) => j.equipo));
  assert.equal(h.estado.sala.jugadores.filter((j) => j.equipo === 'abetos').length, 2); cs.forEach((c) => automatizar(c)); assert.ok((await h.mandar('empezar')).ok); assert.equal((await h.mandar('juego', { id: 'duelo-generaciones' })).ok, false); assert.equal((await h.mandar('repartir')).ok, false); await fin(cs);
  const antes = h.estado.sala.jugadores.map((j) => j.puntos); await h.mandar('vestibulo'); await h.mandar('juego', { id: 'duelo-generaciones' }); await hasta(() => h.estado.sala.juegoId === 'duelo-generaciones'); assert.ok(h.estado.sala.jugadores.every((j) => j.equipo === null)); assert.equal(h.estado.sala.opciones.cartas, undefined);
  await Promise.all(cs.map((c, i) => c.equipo(i % 2 ? 'mayores' : 'jovenes'))); await h.mandar('opcion', { id: 'turnos', valor: 6 }); assert.ok((await h.mandar('empezar')).ok); await hasta(() => cs.every((c) => c.estado.juego?.tablero)); await fin(cs);
  assert.ok(h.estado.sala.jugadores.every((j, i) => j.puntos >= antes[i])); assert.equal(h.estado.sala.jugadas, 2);
}));
test('reinicio del servidor y cortes a mitad de partida', async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 20, dirDatos }); const l = await salaDe(a.url, 6, { ...SACO, opciones: { cartas: 18 } });
  try {
    l.forEach((c) => automatizar(c, { retraso: 80 })); await l[0].mandar('empezar'); await hasta(() => l[0].estado.juego?.puntos.estrellas + l[0].estado.juego?.puntos.abetos > 6); l.forEach((c) => { c.quieto = true; }); await espera(150); await a.cerrar();
    a = await servidor({ aceleracion: 40, dirDatos }); assert.equal(a.recuperadas, 1); l.forEach((c) => { c.quieto = false; c.url = a.url; c.estado = null; c.cortar(); }); for (const c of l) assert.ok((await c.volver()).ok); await hasta(() => l.every((c) => c.estado?.sala.pausa === 'reinicio')); await l[0].mandar('reanudar');
    for (let i = 0; i < 8 && l[0].estado.juego.fase !== 'podio'; i++) { const c = l[1 + (i % 5)]; c.cortar(); await espera(60 + (i % 3) * 120); assert.ok((await c.volver()).ok); }
    await fin(l); const p = l[0].estado.juego.puntos; assert.equal(p.estrellas + p.abetos, 54);
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
});
