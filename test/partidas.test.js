import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { servidor, Cliente, espera, hasta, carpeta, salaDe, automatizar } from './bots.js';

async function arrancar(l) { const r = await l[0].mandar('empezar'); assert.ok(r.ok, r.error); }
async function terminar(l, ms = 150000) { await hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), `podio (va por ${l[0].estado?.juego?.fase}, turno ${l[0].estado?.juego?.turno})`, ms); for (const c of l) assert.deepEqual(c.errores, []); }
function comprobarFinal(l, turnos) {
  const e = l[0].estado; assert.equal(e.juego.turno, turnos); assert.equal(e.sala.estado, 'resultados'); assert.ok(['jovenes', 'mayores'].includes(e.juego.ganador)); assert.equal(e.juego.podio.personas.length, l.length); assert.ok(e.juego.podio.personas.every((p) => p.frase));
  for (const c of l) assert.deepEqual(c.estado.juego, e.juego, 'todos ven lo mismo'); assert.ok(e.sala.jugadores.some((j) => j.puntos > 0)); assert.equal(e.sala.jugadas, 1);
}
// Cada partida usa su propio servidor, así que pueden correr a la vez.
describe('partidas con bots', { concurrency: 4 }, () => {
for (const n of [2, 10, 30]) {
  test(`partida completa de 12 turnos con ${n} jugadores`, async () => {
    const a = await servidor({ aceleracion: 50 }); const l = await salaDe(a.url, n, { corta: false });
    try { l.forEach((c) => automatizar(c, { retraso: 60 })); await arrancar(l); await terminar(l); comprobarFinal(l, 12); } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
  });
}
test('dos salas a la vez, y el ranking se conserva en la segunda partida', async () => {
  const a = await servidor({ aceleracion: 60 }); const [x, y] = await Promise.all([salaDe(a.url, 6), salaDe(a.url, 5)]);
  try {
    [...x, ...y].forEach((c) => automatizar(c)); await Promise.all([arrancar(x), arrancar(y)]); await Promise.all([terminar(x), terminar(y)]); comprobarFinal(x, 6); comprobarFinal(y, 6);
    const ids = new Set(x.map((c) => c.id)); assert.ok(y[0].estado.sala.jugadores.every((j) => !ids.has(j.id)));
    const antes = Object.fromEntries(x[0].estado.sala.jugadores.map((j) => [j.id, j.puntos])); await x[0].mandar('vestibulo'); await hasta(() => x[0].estado.sala.estado === 'vestibulo'); await arrancar(x); await hasta(() => x.every((c) => c.estado.juego && c.estado.juego.fase !== 'podio')); await terminar(x);
    assert.ok(x[0].estado.sala.jugadores.every((j) => j.puntos >= antes[j.id])); assert.equal(x[0].estado.sala.jugadas, 2); assert.equal(y[0].estado.sala.jugadas, 1);
  } finally { [...x, ...y].forEach((c) => c.cortar()); await a.cerrar(); }
});
test('partida con cortes, entrada tardía y relevo de anfitrión', async () => {
  const a = await servidor({ aceleracion: 25 }); const l = await salaDe(a.url, 6);
  try {
    l.forEach((c) => automatizar(c)); await arrancar(l); await hasta(() => l[1].estado?.juego?.turno >= 1);
    const t = new Cliente(a.url); automatizar(t); await t.unirse(l[0].codigo, 'Tardona'); await hasta(() => t.estado?.juego); assert.equal(t.estado.yo.juego.puede, false); await t.equipo('mayores'); assert.equal((await t.equipo('jovenes')).ok, false, 'con la partida en marcha no se cambia solo'); l.push(t);
    l[0].cortar(); await hasta(() => l[1].estado.sala.anfitrionId !== l[0].id, 'relevo en partida'); await l[0].volver(); await hasta(() => l[1].estado.sala.anfitrionId === l[0].id);
    for (let i = 0; i < 12 && l[1].estado.juego.fase !== 'podio'; i++) { const c = l[1 + (i % 5)]; c.cortar(); await espera(60 + (i % 3) * 120); assert.equal((await c.volver()).ok, true); }
    await terminar(l); assert.ok(l[1].estado.juego.podio.personas.some((p) => p.nombre === 'Tardona'));
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
test('reinicio del servidor a mitad de partida: vuelve en pausa y se termina', async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 25, dirDatos }); const l = await salaDe(a.url, 4);
  try {
    l.forEach((c) => automatizar(c)); await arrancar(l); await hasta(() => l[0].estado?.juego?.turno >= 3); l.forEach((c) => { c.quieto = true; }); await espera(120); const s0 = a.gestor.salas.get(l[0].codigo).serializar(); await a.cerrar();
    a = await servidor({ aceleracion: 25, dirDatos }); assert.equal(a.recuperadas, 1); l.forEach((c) => { c.quieto = false; c.url = a.url; c.estado = null; c.cortar(); });
    for (const c of l) assert.equal((await c.volver()).ok, true); await hasta(() => l.every((c) => c.estado?.sala.pausa === 'reinicio')); const e = l[0].estado; assert.ok(e.juego.turno >= s0.partida.estado.turno); assert.deepEqual(e.sala.jugadores.map((j) => [j.nombre, j.equipo]), s0.jugadores.map((j) => [j.nombre, j.equipo]));
    assert.equal((await l[0].mandar('reanudar')).ok, true); await terminar(l);
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
test('durante toda una partida nunca sale una respuesta antes de tiempo', async () => {
  const a = await servidor({ aceleracion: 40 }); const l = await salaDe(a.url, 4); const tele = new Cliente(a.url); const fugas = [];
  try {
    await tele.pedir('tele:conectar', { codigo: l[0].codigo }); const sala = a.gestor.salas.get(l[0].codigo);
    const mirar = (e, yo) => {
      const f = e.juego?.fase; const txt = JSON.stringify(e.juego); if (!f) return;
      if (e.juego.q && !e.juego.q.revelada && /"(correcta|explicacion|autores|respuestas)":/.test(txt.replace(/"ataque":\{.*?\},"q"/, '"q"'))) fugas.push(`${f}: respuesta`);
      if (/"(bueno|anios|bolsa|vista|definicion)":/.test(txt)) fugas.push(`${f}: interno`); const s = sala.partida?.logica.S;
      if (f === 'pista' && s?.fase === 'pista' && s.nFase === e.juego.nFase && txt.includes(`"${s.pista.x.respuesta}"`)) fugas.push('pista');
      if (f === 'diccEscribir' && yo?.equipo !== e.juego.dicc.escritores && yo?.escribe) fugas.push('definición');
    };
    l.forEach((c) => { automatizar(c); const f = c.alEstado; c.alEstado = (e) => { mirar(e, e.yo?.juego); f(e); }; }); tele.alEstado = (e) => mirar(e, null); await arrancar(l); await terminar(l); assert.deepEqual([...new Set(fugas)], []);
  } finally { [...l, tele].forEach((c) => c.cortar()); await a.cerrar(); }
});
});
