import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { servidor, Cliente, hasta, espera, carpeta, salaDe, automatizar } from './bots.js';

const COD = { juego: 'codigo-nochebuena' };
const fin = (l, ms = 90000) => hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), `podio (${l[0].estado?.juego?.fase}, tablero ${l[0].estado?.juego?.tablero})`, ms);
describe('Código Nochebuena con bots', { concurrency: 4 }, () => {
for (const n of [4, 10, 30]) test(`partida al mejor de tres con ${n} jugadores`, async () => {
  const a = await servidor({ aceleracion: 60 }); const l = await salaDe(a.url, n, { ...COD, opciones: { tableros: 3 } }); const tele = new Cliente(a.url); const fugas = [];
  try {
    await tele.pedir('tele:conectar', { codigo: l[0].codigo }); l.forEach((c) => automatizar(c));
    for (const c of [tele, ...l]) { const antes = c.alEstado; c.alEstado = (e) => { const p = e.juego, y = e.yo?.juego; if (['pista', 'adivinar'].includes(p?.fase) && (p.casillas.some((x) => x.tipo && !x.vista) || (y?.clave && !y.capitan) || p.casillas.length !== 25)) fugas.push(c.id || 'tele'); antes?.(e); }; }
    assert.ok((await l[0].mandar('empezar')).ok); await fin(l); for (const c of l) assert.deepEqual(c.errores, []); assert.deepEqual(fugas, []); const p = l[0].estado.juego; assert.ok(Math.max(p.ganados.estrellas, p.ganados.abetos) >= 1); assert.equal(l[0].estado.sala.jugadas, 1);
  } finally { [tele, ...l].forEach((c) => c.cortar()); await a.cerrar(); }
});
test('reinicio del servidor y cortes a mitad de tablero', async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 40, dirDatos }); const l = await salaDe(a.url, 8, { ...COD, opciones: { tableros: 3 } });
  try {
    l.forEach((c) => automatizar(c, { retraso: 150 })); await l[0].mandar('empezar'); await hasta(() => l[0].estado.juego?.fase === 'adivinar'); l.forEach((c) => { c.quieto = true; }); await a.cerrar();
    a = await servidor({ aceleracion: 40, dirDatos }); assert.equal(a.recuperadas, 1); l.forEach((c) => { c.quieto = false; c.url = a.url; c.estado = null; c.cortar(); }); for (const c of l) assert.ok((await c.volver()).ok); await hasta(() => l.every((c) => c.estado?.sala.pausa === 'reinicio')); await l[0].mandar('reanudar');
    for (let i = 0; i < 6 && l[0].estado.juego.fase !== 'podio'; i++) { const c = l[1 + (i % 7)]; c.cortar(); await espera(60 + (i % 3) * 120); assert.ok((await c.volver()).ok); } await fin(l);
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
});
