import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { limpiarJpeg, MAX_FOTO } from '../server/fotos.js';
import { servidor, Cliente, hasta, carpeta } from './bots.js';

// Un cuadrado naranja de 16 × 16 con la marca de la cámara dentro.
const FOTO = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/4QAwRXhpZgAATU0AKgAAAAgAAQEPAAIAAAAOAAAAGgAAAABNQVJDQS1TRUNSRVRBAP/bAEMAGxIUFxQRGxcWFx4cGyAoQisoJSUoUTo9MEJgVWVkX1VdW2p4mYFqcZBzW12FtYaQnqOrratngLzJuqbHmairpP/bAEMBHB4eKCMoTisrTqRuXW6kpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpP/AABEIABAAEAMBIgACEQEDEQH/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/xAAfAQADAQEBAQEBAQEBAAAAAAAAAQIDBAUGBwgJCgv/xAC1EQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2gAMAwEAAhEDEQA/AHUUUVwHaf/Z', 'base64');
const orden = (c, o, d) => c.pedir('anfitrion', { orden: o, ...d });

test('solo pasa un JPEG pequeño y sale sin los datos de la cámara', () => {
  assert.ok(FOTO.includes('MARCA-SECRETA')); const l = limpiarJpeg(FOTO); assert.ok(l && !l.includes('MARCA-SECRETA')); assert.ok(limpiarJpeg(l).equals(l));
  const enorme = Buffer.from(l); const i = enorme.indexOf(Buffer.from([0xff, 0xc0])); enorme.writeUInt16BE(9000, i + 5); assert.equal(limpiarJpeg(enorme), null);
  for (const m of [null, 'hola', {}, Buffer.alloc(0), Buffer.from('<svg onload=alert(1)>'.repeat(20)), FOTO.subarray(0, 200), Buffer.concat([FOTO.subarray(0, 2), Buffer.alloc(MAX_FOTO), FOTO.subarray(2)])]) assert.equal(limpiarJpeg(m), null);
  for (let n = 0; n < 400; n++) { const x = Buffer.from(FOTO); for (let k = 0; k < 4; k++) x[2 + Math.floor(Math.random() * (x.length - 4))] = Math.floor(Math.random() * 256); limpiarJpeg(x); }
});
test('las fotos las activa el anfitrión, las ve la sala, sobreviven a un reinicio y se borran', async () => {
  const dirDatos = carpeta(); let a = await servidor({ dirDatos }); const l = [new Cliente(a.url), new Cliente(a.url), new Cliente(a.url)]; const [x, y, z] = l;
  const archivos = () => fs.readdirSync(path.join(dirDatos, 'fotos')); const de = (c) => x.estado.sala.jugadores.find((j) => j.id === c.id)?.avatar; const ver = (c) => fetch(`${a.url}/fotos/${de(c).slice(5)}.jpg`);
  try {
    await x.crear('Ana'); await y.unirse(x.codigo, 'Leo'); await z.unirse(x.codigo, 'Eva'); await hasta(() => x.estado?.sala.jugadores.length === 3); const dibujo = de(y);
    assert.equal((await y.pedir('sala:foto', { foto: FOTO })).ok, false, 'con dibujos no se admiten'); assert.equal((await orden(y, 'caras', { tipo: 'fotos' })).ok, false); assert.equal((await orden(x, 'caras', { tipo: 'otra' })).ok, false);
    assert.ok((await orden(x, 'caras', { tipo: 'fotos' })).ok); assert.ok((await y.pedir('sala:foto', { foto: FOTO })).ok); assert.ok((await z.pedir('sala:foto', { foto: FOTO })).ok); await hasta(() => de(y).startsWith('foto:') && de(z).startsWith('foto:'));
    for (const foto of ['hola', 7, {}, Buffer.from('nada')]) assert.equal((await y.pedir('sala:foto', { foto })).ok, false);
    const r = await ver(y); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.ok(!Buffer.from(await r.arrayBuffer()).includes('MARCA-SECRETA')); assert.ok(!de(x).startsWith('foto:'), 'sin foto, dibujo');
    await hasta(() => y.estado?.yo.foto === true); assert.equal(y.estado.yo.dibujo, dibujo);
    const primera = de(y); await y.pedir('sala:foto', { foto: FOTO }); await hasta(() => de(y) !== primera); assert.equal((await fetch(`${a.url}/fotos/${primera.slice(5)}.jpg`)).status, 404); assert.equal(archivos().length, 2);
    assert.ok((await orden(x, 'caras', { tipo: 'dibujos' })).ok); await hasta(() => de(y) === dibujo); assert.ok((await orden(x, 'caras', { tipo: 'fotos' })).ok); await hasta(() => de(y).startsWith('foto:'));
    fs.writeFileSync(path.join(dirDatos, 'fotos', `${'a'.repeat(32)}.jpg`), FOTO);
    await a.cerrar(); a = await servidor({ dirDatos }); for (const c of l) { c.url = a.url; c.estado = null; c.cortar(); assert.ok((await c.volver()).ok); } await hasta(() => x.estado); assert.equal((await ver(y)).status, 200); assert.equal(archivos().length, 2, 'las huérfanas se borran');
    const sala = a.gestor.salas.get(x.codigo); sala.jugadas = 1; assert.ok((await orden(x, 'gala')).ok); assert.equal((await y.pedir('sala:foto', { foto: null })).ok, false); assert.ok(sala.gala.pasos.at(-1).lista.find((j) => j.id === y.id).avatar.startsWith('foto:')); assert.ok((await orden(x, 'vestibulo')).ok);
    assert.equal((await orden(y, 'quitarFoto', { jugador: z.id })).ok, false); assert.ok((await orden(x, 'quitarFoto', { jugador: z.id })).ok); await hasta(() => !de(z).startsWith('foto:')); assert.equal(archivos().length, 1);
    assert.ok((await orden(x, 'cerrar')).ok); assert.equal(archivos().length, 0);
  } finally { l.forEach((c) => c.cortar()); await a.cerrar(); }
});
