import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { servidor, Cliente, hasta, espera, carpeta, salaDe, automatizar } from './bots.js';

const fin = (l, ms = 80000) => hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), `podio (${l[0].estado?.juego?.fase}, ${l[0].estado?.juego?.n})`, ms);
/** Qué no puede llegar nunca a un móvil o a la tele antes de tiempo, en cada juego. Se mira con el servidor aún en la misma fase. */
const FUGA = {
  'ultimo-en-pie': (e) => e.juego.fase === 'frase' && (e.juego.resultado || JSON.stringify(e.juego).includes('verdad')),
  bingo: (e, S) => JSON.stringify([e.juego, e.yo?.juego]).includes('bombo') || Object.entries(S.cartones).some(([id, c]) => id !== e.yo?.id && JSON.stringify([e.juego, e.yo?.juego]).includes(JSON.stringify(c))),
  'quien-de-nosotros': (e) => e.juego.fase === 'elige' && (e.juego.resultado || JSON.stringify([e.juego, e.yo?.juego]).includes('votos')),
  'la-mentira': (e, S, contenido) => ['inventar', 'picar'].includes(e.juego.fase) && (JSON.stringify([e.juego, e.yo?.juego]).includes(contenido.preguntas.find((p) => p.id === S.pregunta).explica) || e.juego.opciones?.some((o) => 'verdad' in o || 'autor' in o)),
  'pinta-y-adivina': (e, S, contenido) => ['lapices', 'pintar'].includes(e.juego.fase) && !e.yo?.juego.dibuja && JSON.stringify([e.juego, e.yo?.juego]).includes(`"${contenido.palabras.find((p) => p.id === S.palabra).texto}"`),
};
const CASOS = [['bingo', 2, {}], ['bingo', 30, { cartones: 2 }], ['quien-de-nosotros', 3, { rondas: 10 }], ['quien-de-nosotros', 30, { rondas: 10, caras: 0 }], ['quien-de-nosotros', 20, { rondas: 15 }], ['ultimo-en-pie', 3, { mangas: 3 }], ['ultimo-en-pie', 30, { mangas: 3 }], ['la-mentira', 3, { rondas: 5 }], ['la-mentira', 30, { rondas: 5 }], ['pinta-y-adivina', 4, { rondas: 6 }], ['pinta-y-adivina', 30, { rondas: 6 }]];
describe('juegos de Nochevieja con bots', { concurrency: 3 }, () => {
for (const [juego, n, opciones] of CASOS) test(`${juego}: partida completa con ${n} jugadores`, async () => {
  const a = await servidor({ aceleracion: 25 }); const l = await salaDe(a.url, n, { juego, opciones }); const tele = new Cliente(a.url); const fugas = [];
  try {
    await tele.pedir('tele:conectar', { codigo: l[0].codigo }); const logica = () => a.gestor.salas.get(l[0].codigo).partida.logica;
    // En «Pinta y adivina» alguien acierta de vez en cuando; en las demás rondas se acaba el tiempo.
    for (const c of l) { automatizar(c); c.chivatazo = (k) => { const { S, ctx } = logica(); return k > 4 && S.n % 3 ? ctx.contenido.palabras.find((p) => p.id === S.palabra).texto : null; }; }
    for (const c of [tele, ...l]) { const antes = c.alEstado; c.alEstado = (e) => { if (e.juego) { const { S, ctx } = logica(); if (S.nFase === e.juego.nFase && FUGA[juego](e, S, ctx.contenido)) fugas.push(c.id || 'tele'); } antes?.(e); }; }
    assert.ok((await l[0].mandar('empezar')).ok); await fin(l); for (const c of l) assert.deepEqual(c.errores, []); assert.deepEqual(fugas, []); assert.equal(l[0].estado.sala.jugadas, 1); assert.ok(l[0].estado.sala.jugadores.some((j) => j.puntos > 0));
  } finally { [tele, ...l].forEach((c) => c.cortar()); await a.cerrar(); }
});
for (const [juego, fase] of [['bingo', 'bola'], ['quien-de-nosotros', 'elige'], ['ultimo-en-pie', 'veredicto'], ['la-mentira', 'picar'], ['pinta-y-adivina', 'pintar']]) test(`${juego}: reinicio del servidor y cortes a mitad`, async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 20, dirDatos }); const l = await salaDe(a.url, 6, { juego, opciones: juego === 'ultimo-en-pie' ? {} : juego === 'bingo' ? { cartones: 2 } : juego === 'quien-de-nosotros' ? { rondas: 25 } : { rondas: juego === 'la-mentira' ? 5 : 6 } });
  try {
    l.forEach((c) => automatizar(c)); await l[0].mandar('empezar'); await hasta(() => l[0].estado.juego?.fase === fase);
    await a.cerrar(); a = await servidor({ aceleracion: 20, dirDatos }); assert.equal(a.recuperadas, 1); l.forEach((c) => { c.url = a.url; c.estado = null; c.cortar(); }); for (const c of l) assert.ok((await c.volver()).ok); await hasta(() => l.every((c) => c.estado?.sala.pausa === 'reinicio')); await l[0].mandar('reanudar');
    for (let i = 0; i < 6 && l[0].estado.juego.fase !== 'podio'; i++) { const c = l[1 + (i % 5)]; c.cortar(); await espera(250); await c.volver(); await espera(200); }
    await fin(l);
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
test('los trazos llegan a todos sin reenviar el dibujo entero', async () => {
  const a = await servidor(); const l = await salaDe(a.url, 6, { juego: 'pinta-y-adivina' }); const tele = new Cliente(a.url); const vistos = [];
  try {
    await tele.pedir('tele:conectar', { codigo: l[0].codigo }); tele.s.on('efecto', (e) => vistos.push(e)); await l[0].mandar('empezar'); await hasta(() => l[0].estado.juego); const dib = l.filter((c) => c.estado.yo.juego.dibuja); assert.equal(dib.length, 2); for (const c of dib) await c.jugar('listo', { n: c.estado.juego.nFase }); await hasta(() => tele.estado.juego.fase === 'pintar');
    const n = tele.estado.juego.nFase, antes = tele.vistos.length; let estados = 0; tele.alEstado = () => estados++; for (let i = 0; i < 20; i++) assert.ok((await dib[0].jugar('trazo', { n, t: 0, d: i, c: 1, g: 1, p: [i, i] })).ok);
    await hasta(() => vistos.filter((e) => e.tipo === 'trazo').length === 20); assert.equal(estados, 0); assert.equal(antes, tele.vistos.length); const x = new Cliente(a.url); await x.pedir('tele:conectar', { codigo: l[0].codigo }); await hasta(() => x.estado?.juego); assert.equal(x.estado.juego.trazos[dib[0].estado.yo.equipo ?? dib[0].estado.yo.juego.equipo][0].p.length, 40, 'quien llega después recibe el dibujo entero'); x.cortar();
  } finally { [tele, ...l].forEach((c) => c.cortar()); await a.cerrar(); }
});
});
