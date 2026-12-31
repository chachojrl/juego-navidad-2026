import test from 'node:test';
import assert from 'node:assert/strict';
import { AVATARES, avatarLibre } from '../server/avatares.js';
import { AVATARES as DIBUJOS } from '../public/js/avatares.js';
import { servidor, Cliente, hasta, carpeta } from './bots.js';

test('hay un dibujo para cada identificador y se reparten sin repetir mientras se pueda', () => {
  assert.deepEqual(Object.keys(DIBUJOS), AVATARES); const l = []; for (let i = 0; i < AVATARES.length * 2; i++) { l.push({ avatar: avatarLibre(l) }); if (i === AVATARES.length - 1) assert.equal(new Set(l.map((j) => j.avatar)).size, AVATARES.length); }
  for (const a of AVATARES) assert.equal(l.filter((j) => j.avatar === a).length, 2);
});
test('cada persona cambia solo su dibujo, se valida y se conserva tras un reinicio', async () => {
  const dirDatos = carpeta(); let a = await servidor({ dirDatos }); const x = new Cliente(a.url), y = new Cliente(a.url);
  try {
    await x.crear('Ana'); await y.unirse(x.codigo, 'Leo'); await hasta(() => x.estado?.sala.jugadores.length === 2); const de = (c) => x.estado.sala.jugadores.find((j) => j.id === c.id).avatar; assert.ok(AVATARES.includes(de(x))); assert.notEqual(de(x), de(y)); const suyo = de(y);
    assert.ok((await x.pedir('sala:avatar', { avatar: 'turron' })).ok); await hasta(() => de(x) === 'turron'); assert.equal(de(y), suyo); for (const m of ['nada', '__proto__', null, 3, {}]) assert.equal((await x.pedir('sala:avatar', { avatar: m })).ok, false);
    await a.cerrar(); a = await servidor({ dirDatos }); x.url = a.url; x.estado = null; x.cortar(); assert.ok((await x.volver()).ok); await hasta(() => x.estado); assert.equal(de(x), 'turron');
  } finally { [x, y].forEach((c) => c.cortar()); await a.cerrar(); }
});
test('el nombre se cambia antes del primer juego, se valida y después queda fijo', async () => {
  const dirDatos = carpeta(); let a = await servidor({ dirDatos }); const l = [new Cliente(a.url), new Cliente(a.url), new Cliente(a.url)]; const [x, y, z] = l;
  try {
    await x.crear('Ana'); await y.unirse(x.codigo, 'Leo'); await z.unirse(x.codigo, 'Eva'); await hasta(() => x.estado?.sala.jugadores.length === 3); const de = (c) => x.estado.sala.jugadores.find((j) => j.id === c.id).nombre;
    const r = await y.pedir('sala:nombre', { nombre: '  Leonardo ' }); assert.equal(r.nombre, 'Leonardo'); await hasta(() => de(y) === 'Leonardo'); assert.equal(de(x), 'Ana');
    for (const m of ['', '  ', 'ANA', 'eva', null, {}, 3]) assert.equal((await y.pedir('sala:nombre', { nombre: m })).ok, false, String(m));
    assert.ok((await y.pedir('sala:nombre', { nombre: 'LEONARDO' })).ok, 'se puede retocar el propio'); assert.ok((await z.pedir('sala:nombre', { nombre: 'Leo' })).ok, 'el nombre antiguo queda libre');
    assert.ok((await z.pedir('sala:nombre', { nombre: 'x'.repeat(60) })).nombre.length <= 16);
    await a.cerrar(); a = await servidor({ dirDatos }); for (const c of l) { c.url = a.url; c.estado = null; c.cortar(); assert.ok((await c.volver()).ok); } await hasta(() => x.estado); assert.equal(de(y), 'LEONARDO');
    assert.ok((await x.pedir('anfitrion', { orden: 'juego', id: 'ultimo-en-pie' })).ok); assert.ok((await x.pedir('anfitrion', { orden: 'empezar' })).ok); assert.equal((await y.pedir('sala:nombre', { nombre: 'Otro' })).ok, false);
    const sala = a.gestor.salas.get(x.codigo); sala.partida.destruir(); sala.partida = null; sala.jugadas = 1; assert.match((await y.pedir('sala:nombre', { nombre: 'Otro' })).error, /primer juego/); assert.equal(sala.jugadores.get(y.id).nombre, 'LEONARDO');
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
