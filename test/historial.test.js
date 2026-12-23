import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { servidor, hasta, salaDe, automatizar, carpeta } from './bots.js';
import { Mazo } from '../games/duelo-generaciones/mazo.js';
import { contenido, semilla } from '../games/duelo-generaciones/tests/ayuda.js';

const jugar = async (a) => {
  const l = await salaDe(a.url, 2, { tutorial: false }); l.forEach((c) => automatizar(c));
  try { await l[0].mandar('empezar'); await hasta(() => l.every((c) => c.estado?.juego?.fase === 'podio'), 'podio', 60000); return [...a.gestor.salas.get(l[0].codigo).memoria['duelo-generaciones'].usados]; }
  finally { l.forEach((c) => c.cortar()); }
};
const repetidas = (x, y) => x.filter((id) => y.includes(id));

test('no se repite nada entre salas distintas, a la vez, tras reiniciar ni al cerrar la sala', async () => {
  const dirDatos = carpeta(); let a = await servidor({ aceleracion: 60, dirDatos });
  try {
    const [x, y] = await Promise.all([jugar(a), jugar(a)]); assert.ok(x.length > 5); assert.deepEqual(repetidas(x, y), []);
    for (const s of [...a.gestor.salas.values()]) a.gestor.cerrar(s, 'anfitrion');
    await a.cerrar(); a = await servidor({ aceleracion: 60, dirDatos }); const z = await jugar(a); assert.deepEqual(repetidas(z, [...x, ...y]), []);
    assert.doesNotMatch(fs.readFileSync(path.join(dirDatos, 'historial.json'), 'utf8'), /Bot/);
  } finally { await a.cerrar(); }
});
test('al estrenar el historial se aprovechan las salas guardadas, aunque hayan caducado; si está roto, arranca', async () => {
  const dirDatos = carpeta(); fs.mkdirSync(path.join(dirDatos, 'salas'));
  fs.writeFileSync(path.join(dirDatos, 'salas', 'ABCDE.json'), JSON.stringify({ codigo: 'ABCDE', actividad: 0, jugadores: [], memoria: { 'duelo-generaciones': { usados: ['pj1', 'pj2'] } } }));
  let a = await servidor({ dirDatos }); assert.deepEqual(a.gestor.historialDe('duelo-generaciones').vistos, ['pj1', 'pj2']); assert.equal(a.gestor.salas.size, 0); await a.cerrar();
  a = await servidor({ dirDatos }); assert.equal(a.gestor.historialDe('duelo-generaciones').vistos.length, 2); await a.cerrar();
  fs.writeFileSync(path.join(dirDatos, 'historial.json'), '{roto'); const e = console.error; console.error = () => {}; a = await servidor({ dirDatos }); console.error = e; await a.cerrar();
});
test('cuando ya ha salido todo, vuelve primero lo más antiguo', () => {
  const historial = {}; const saca = (n, memoria) => Array.from({ length: n }, (_, i) => new Mazo(contenido, memoria, semilla(i + 1), historial).linea({ nivel: 2 }).id);
  const total = contenido.lineas.length; const uno = saca(total, {}); assert.equal(new Set(uno).size, total);
  const dos = saca(5, {}); assert.ok(dos.every((id) => uno.indexOf(id) < total * 0.6)); assert.equal(historial.vistos.length, total);
});
