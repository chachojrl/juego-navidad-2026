import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { sumarMeritos, montarGala, seguirGala, verGala } from '../server/gala.js';
import { servidor, Cliente, hasta, carpeta, salaDe, automatizar } from './bots.js';

const juego = { id: 'x', manifiesto: { nombre: 'Equis', premios: [{ id: 'a', titulo: 'Más aciertos', uno: 'acierto', varios: 'aciertos' }, { id: 'b', titulo: 'Mejor racha', uno: 'seguido', varios: 'seguidos', mejor: true }] } };
const sala = (puntos, extra = {}) => ({ jugadas: 1, meritos: {}, gestor: { juegos: new Map([['x', juego]]) }, jugadores: new Map(puntos.map((p, i) => [`p${i}`, { id: `p${i}`, nombre: `N${i}`, puntos: p, victorias: 0 }])), ...extra });

test('los méritos se suman, o se queda el mejor, y no se fía de los datos', () => {
  const s = sala([10, 20, 30]); sumarMeritos(s, juego, { a: { p0: 2, p1: 1, fuera: 9 }, b: { p0: 5 } }); sumarMeritos(s, juego, { a: { p0: 3, p1: -4, p2: 'x' }, b: { p0: 4, p1: NaN } }); sumarMeritos(s, juego, undefined);
  assert.deepEqual(s.meritos.x, { a: { p0: 5, p1: 1 }, b: { p0: 5 } });
});
test('orden: premios, tercero, segundo, primero y podio; con empates', () => {
  const s = sala([50, 80, 80, 20, 0, 10], { jugadas: 2 }); s.jugadores.get('p3').victorias = 2; sumarMeritos(s, juego, { a: { p0: 1, p3: 1 } }); const g = montarGala(s);
  assert.deepEqual(g.pasos.map((p) => p.titulo), ['Más aciertos', 'Quien más veces ha ganado', 'Tercer puesto', 'Segundo puesto', 'Primer puesto', 'El podio de la noche']);
  assert.deepEqual(g.pasos[0].gente.map((x) => x.id), ['p0', 'p3']); assert.equal(g.pasos[0].detalle, '1 acierto'); assert.deepEqual(g.pasos[4].gente.map((x) => x.id), ['p1', 'p2']); assert.deepEqual(g.pasos[5].lista.map((x) => x.puesto), [1, 1, 2, 3, 4, null]);
});
test('un premio que ganarían todos no sale, y sin puntos hay podio igualmente', () => { const s = sala([0, 0]); sumarMeritos(s, juego, { a: { p0: 1, p1: 1 } }); const g = montarGala(s); assert.equal(g.pasos.length, 1); assert.equal(verGala(g).tipo, 'final'); });
test('el nombre no se envía hasta abrir el regalo', () => {
  const g = montarGala(sala([5, 9, 7])); let abiertos = 0;
  while (verGala(g).tipo !== 'final') { const v = verGala(g); if (!v.abierto) assert.ok(!/"nombre"|puntos/.test(JSON.stringify(v))); else abiertos++; assert.ok(v.boton); seguirGala(g); } assert.equal(abiertos, 3); assert.equal(verGala(g).boton, null);
});
describe('gala con bots', { concurrency: 2 }, () => {
test('se juega, se abren los regalos, sobrevive a un reinicio y se vuelve a la sala', async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 60, dirDatos }); const l = await salaDe(a.url, 6, { juego: 'codigo-nochebuena' }); let tele = new Cliente(a.url); const h = l[0];
  try {
    await tele.pedir('tele:conectar', { codigo: h.codigo }); assert.match((await h.mandar('gala')).error, /al menos una partida/); l.forEach((c) => automatizar(c)); await h.mandar('empezar'); await hasta(() => h.estado.juego?.fase === 'pista'); assert.match((await h.mandar('gala')).error, /Termina primero/);
    await hasta(() => l.every((c) => c.estado.juego?.fase === 'podio'), 'podio', 60000); assert.equal((await l[1].mandar('gala')).ok, false); assert.ok((await h.mandar('gala')).ok); await hasta(() => tele.estado.sala.gala && h.estado.sala.estado === 'gala');
    assert.equal(h.estado.juego, null); assert.ok(tele.estado.sala.jugadores.every((j) => j.puntos === null)); assert.equal((await l[1].mandar('seguirGala', { paso: 0 })).ok, false); for (const o of ['empezar', 'juego', 'repartir', 'mover']) assert.match((await h.mandar(o, { id: 'saco-de-palabras' })).error, /gala/);
    await h.mandar('seguirGala', { paso: 0 }); await h.mandar('seguirGala', { paso: 0 }); await hasta(() => h.estado.sala.gala.abierto); assert.equal(h.estado.sala.gala.paso, 1, 'un doble toque no abre dos'); assert.ok(h.estado.sala.gala.gente.length);
    const antes = h.estado.sala.gala; tele.cortar(); await a.cerrar(); a = await servidor({ aceleracion: 60, dirDatos }); for (const c of l) { c.url = a.url; c.estado = null; c.cortar(); assert.ok((await c.volver()).ok); } await hasta(() => h.estado?.sala.gala); assert.deepEqual(h.estado.sala.gala, antes);
    for (let i = 0; i < 40 && h.estado.sala.gala.tipo !== 'final'; i++) { const { paso } = h.estado.sala.gala; await h.mandar('seguirGala', { paso }); await hasta(() => h.estado.sala.gala.paso !== paso); }
    const g = h.estado.sala.gala; assert.equal(g.lista.length, 6); assert.ok(g.lista[0].puntos > 0); assert.ok(h.estado.sala.jugadores.some((j) => j.puntos === g.lista[0].puntos)); await h.mandar('vestibulo'); await hasta(() => h.estado.sala.estado === 'vestibulo'); assert.equal(h.estado.sala.jugadas, 1); assert.ok((await h.mandar('empezar')).ok);
  } finally { [tele, ...l].forEach((c) => c.cortar()); await a.cerrar(); }
});
for (const id of ['saco-de-palabras', 'quien-lo-dijo', 'duelo-generaciones']) test(`${id} entrega sus méritos`, async () => {
  const a = await servidor({ aceleracion: 60 }); const l = await salaDe(a.url, 6, { juego: id, corta: true, ...(id === 'quien-lo-dijo' && { opciones: { rondas: 8, historia: 20 } }) });
  try {
    l.forEach((c) => automatizar(c)); assert.ok((await l[0].mandar('empezar')).ok); await hasta(() => l[0].estado.sala.estado === 'resultados', 'fin', 60000); const s = a.gestor.salas.get(l[0].codigo); const { premios } = a.gestor.juegos.get(id).manifiesto;
    assert.ok(premios.some((p) => Object.values(s.meritos[id][p.id]).some((v) => v > 0)), JSON.stringify(s.meritos)); assert.ok(Object.keys(s.meritos[id]).every((k) => premios.some((p) => p.id === k)));
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
});
