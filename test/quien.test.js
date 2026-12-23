import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { servidor, Cliente, hasta, espera, carpeta, salaDe, automatizar } from './bots.js';

const DIJO = { juego: 'quien-lo-dijo' };
const fin = (l, ms = 90000) => hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), `podio (${l[0].estado?.juego?.fase}, ${l[0].estado?.juego?.n})`, ms);
describe('¿Quién lo dijo? con bots', { concurrency: 4 }, () => {
for (const [n, rondas] of [[4, 8], [10, 12], [30, 30]]) test(`partida completa con ${n} jugadores`, async () => {
  const a = await servidor({ aceleracion: 40 }); const l = await salaDe(a.url, n, { ...DIJO, opciones: { rondas, historia: 20 } }); const tele = new Cliente(a.url); const fugas = [];
  try {
    await tele.pedir('tele:conectar', { codigo: l[0].codigo }); l.forEach((c) => automatizar(c)); const S = () => a.gestor.salas.get(l[0].codigo).partida.logica.S;
    for (const c of [tele, ...l]) { const antes = c.alEstado; c.alEstado = (e) => { const p = e.juego; if (p?.fase === 'votar' && (p.resultado || p.carta.autor || (e.yo?.juego.papel === 'autor' && p.nFase === S().nFase && S().carta.autor !== c.id))) fugas.push(c.id || 'tele'); antes?.(e); }; }
    assert.ok((await l[0].mandar('empezar')).ok); await fin(l); for (const c of l) assert.deepEqual(c.errores, []); assert.deepEqual(fugas, []); assert.equal(l[0].estado.juego.n, rondas); assert.equal(l[0].estado.sala.jugadas, 1);
  } finally { [tele, ...l].forEach((c) => c.cortar()); await a.cerrar(); }
});
test('la historia espera al anfitrión; reinicio y cortes a mitad', async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 20, dirDatos }); const l = await salaDe(a.url, 6, { ...DIJO, opciones: { rondas: 8 } });
  try {
    l.forEach((c) => automatizar(c)); await l[0].mandar('empezar'); await hasta(() => l[0].estado.juego?.fase === 'revelar'); await espera(1500); assert.equal(l[0].estado.juego.fase, 'revelar'); assert.equal(l[0].estado.sala.tiempo.activo, false); assert.equal((await l[1].mandar('saltar')).ok, false);
    await a.cerrar(); a = await servidor({ aceleracion: 20, dirDatos }); assert.equal(a.recuperadas, 1); l.forEach((c) => { c.url = a.url; c.estado = null; c.cortar(); }); for (const c of l) assert.ok((await c.volver()).ok); await hasta(() => l.every((c) => c.estado?.sala.pausa === 'reinicio')); await l[0].mandar('reanudar');
    for (let i = 0; i < 200 && l[0].estado.juego.fase !== 'podio'; i++) { if (l[0].estado.juego.fase === 'revelar') await l[0].mandar('saltar'); if (i % 9 === 5) { const c = l[1 + (i % 5)]; c.cortar(); await espera(200); await c.volver(); } await espera(60); }
    await fin(l, 5000);
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
});
