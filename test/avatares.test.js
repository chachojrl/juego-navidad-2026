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
