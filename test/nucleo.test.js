import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { servidor, Cliente, espera, hasta, carpeta, salaDe } from './bots.js';
import { ALFABETO, normalizarCodigo } from '../server/salas.js';
import { cargarJuegos } from '../server/registro.js';
import { limpiarTexto } from '../server/texto.js';
import { direcciones, urlBase } from '../server/red.js';
import { Temporizador } from '../server/temporizador.js';

const con = (extra, f) => async () => { const a = await servidor(extra); const cs = []; const nuevo = () => { const c = new Cliente(a.url); cs.push(c); return c; }; try { await f(a, nuevo, cs); } finally { cs.forEach((c) => c.cortar()); await a.cerrar(); } };

test('códigos: 5 caracteres sin 0/O ni 1/I/L', con({}, async (a, nuevo) => {
  assert.ok(![...'0O1IL'].some((l) => ALFABETO.includes(l)));
  const r = await nuevo().crear('Ana'); assert.match(r.codigo, new RegExp(`^[${ALFABETO}]{5}$`));
  assert.equal(normalizarCodigo(` ${r.codigo.toLowerCase()} `), r.codigo); assert.equal(normalizarCodigo('AB0DE'), null); assert.equal(normalizarCodigo({}), null);
}));
test('nombres: ni vacíos ni duplicados; se limpian', con({}, async (a, nuevo) => {
  const h = nuevo(); assert.equal((await h.crear('   ')).ok, false); assert.equal(a.gestor.salas.size, 0);
  const r = await h.crear('José'); const c = nuevo();
  for (const n of ['', '!!!', 'jose', ' JOSÉ ', '\u200bJosé', null, 7, {}]) assert.equal((await c.unirse(r.codigo, n)).ok, false, String(n));
  assert.equal((await c.unirse(r.codigo, '<img src=x onerror=1> muy largo')).ok, true);
  await hasta(() => h.estado?.sala.jugadores.length === 2); assert.ok(h.estado.sala.jugadores[1].nombre.length <= 16);
  assert.equal(limpiarTexto('a\u202Eb\n\nc', 10), 'ab c');
}));
test('límite de intentos de código', con({ maxCodigosFallidos: 5 }, async (a, nuevo) => {
  const h = nuevo(); const { codigo } = await h.crear('Ana'); const c = nuevo();
  for (let i = 0; i < 5; i++) await c.unirse('ZZZZZ', 'X');
  assert.match((await c.unirse(codigo, 'X')).error, /Demasiados/);
}));
test('límite de frecuencia de acciones', con({ accionesPorSegundo: 1, rafagaAcciones: 5 }, async (a, nuevo) => {
  const h = nuevo(); await h.crear('Ana'); const r = await Promise.all([...Array(20)].map(() => h.equipo('jovenes'))); assert.ok(r.some((x) => /deprisa/.test(x.error || '')));
}));
test('permisos del anfitrión: los demás no mandan', con({}, async (a, nuevo) => {
  const h = nuevo(); const { codigo } = await h.crear('Ana'); const c = nuevo(); await c.unirse(codigo, 'Leo'); const d = nuevo(); await d.unirse(codigo, 'Eva');
  for (const o of ['juego', 'opcion', 'empezar', 'pausar', 'saltar', 'mover', 'expulsar', 'cerrar', 'vestibulo', 'tiempo', 'control', 'ceder', 'loquesea']) assert.equal((await c.mandar(o, { jugador: d.id, equipo: 'mayores' })).ok, false, o);
  assert.equal((await h.mandar('empezar')).ok, false);
  assert.equal((await h.mandar('mover', { jugador: c.id, equipo: 'mayores' })).ok, true); assert.equal((await h.mandar('mover', { jugador: c.id, equipo: 'x' })).ok, false);
  await hasta(() => c.estado.sala.jugadores.find((j) => j.id === c.id).equipo === 'mayores');
  assert.equal((await h.mandar('expulsar', { jugador: d.id })).ok, true); await hasta(() => d.fuera === 'expulsado'); assert.equal((await d.volver()).ok, false);
  assert.equal((await h.mandar('expulsar', { jugador: h.id })).ok, false);
  assert.equal((await h.mandar('opcion', { id: 'turnos', valor: 999 })).ok, false); assert.equal((await h.mandar('opcion', { id: '__proto__', valor: 1 })).ok, false);
  await h.mandar('cerrar'); await hasta(() => c.fuera === 'anfitrion'); assert.equal(a.gestor.salas.size, 0);
}));
test('reconexión: conserva sala, nombre, equipo y puntos', con({}, async (a, nuevo) => {
  const h = nuevo(); const { codigo } = await h.crear('Ana'); const c = nuevo(); await c.unirse(codigo, 'Leo'); await c.equipo('mayores');
  a.gestor.salas.get(codigo).jugadores.get(c.id).puntos = 321; c.cortar();
  await hasta(() => h.estado.sala.jugadores.some((j) => !j.conectado)); await espera(250);
  assert.equal((await c.volver()).ok, true); await hasta(() => c.estado?.sala.jugadores.every((j) => j.conectado));
  const j = c.estado.sala.jugadores.find((x) => x.id === c.id); assert.deepEqual([j.nombre, j.equipo, j.puntos], ['Leo', 'mayores', 321]);
  const falso = nuevo(); assert.equal((await falso.pedir('sala:reconectar', { codigo, token: 'f'.repeat(48) })).ok, false);
  assert.ok(!JSON.stringify(c.estado).includes(h.token) && !JSON.stringify(c.estado).includes('tokenHash'));
}));
test('misma sesión en otra pestaña: la vieja se suelta y el jugador sigue conectado', con({}, async (a, nuevo) => {
  const h = nuevo(); await h.crear('Ana'); const b = nuevo(); Object.assign(b, { codigo: h.codigo, token: h.token, id: h.id }); assert.equal((await b.volver()).ok, true);
  await hasta(() => h.fuera === 'otra-pestana'); h.cortar(); await espera(300); assert.ok(b.estado.sala.jugadores[0].conectado); assert.equal((await b.mandar('juego', { id: 'duelo-generaciones' })).ok, true);
}));
test('el control pasa a otro si el anfitrión no vuelve, y lo recupera al volver', con({}, async (a, nuevo) => {
  const h = nuevo(); const { codigo } = await h.crear('Ana'); const c = nuevo(); await c.unirse(codigo, 'Leo'); h.cortar(); await espera(200);
  assert.equal(c.estado.sala.anfitrionId, h.id, 'todavía no'); await hasta(() => c.estado.sala.anfitrionId === c.id, 'relevo'); assert.equal((await c.equipo('jovenes')).ok, true);
  assert.equal((await c.mandar('expulsar', { jugador: h.id })).ok, false, 'no se expulsa a quien creó la sala');
  await h.volver(); await hasta(() => c.estado.sala.anfitrionId === h.id, 'recuperación'); assert.equal((await c.mandar('cerrar')).ok, false);
}));
test('relevo por defecto a los 60 s y salas borradas a las 6 h', con({}, async (a, nuevo) => {
  const { crearConfig } = await import('../server/config.js'); const c = crearConfig(); assert.equal(c.msRelevoAnfitrion, 60000); assert.equal(c.msInactividad, 6 * 3600 * 1000);
  const h = nuevo(); await h.crear('Ana'); const s = [...a.gestor.salas.values()][0];
  a.gestor.limpiar(s.actividad + c.msInactividad - 1000); assert.equal(a.gestor.salas.size, 1); a.gestor.limpiar(s.actividad + c.msInactividad + 1000); assert.equal(a.gestor.salas.size, 0);
  await hasta(() => h.fuera === 'inactividad');
}));
test('salir de la sala: el control pasa a otro y la sala vacía se borra', con({}, async (a, nuevo) => {
  const h = nuevo(); const { codigo } = await h.crear('Ana'); const c = nuevo(); await c.unirse(codigo, 'Leo'); await h.pedir('sala:salir'); await hasta(() => c.estado.sala.anfitrionId === c.id); await c.pedir('sala:salir'); assert.equal(a.gestor.salas.size, 0);
}));
test('dos salas no se ven entre sí', con({}, async (a, nuevo) => {
  const x = nuevo(), y = nuevo(); await x.crear('Ana'); await y.crear('Ana'); assert.notEqual(x.codigo, y.codigo); await y.equipo('mayores'); await espera(80);
  assert.equal(x.estado.sala.jugadores[0].equipo, null); assert.equal((await x.mandar('expulsar', { jugador: y.id })).ok, false);
}));
test('pantalla de tele: sin datos privados y sin poder actuar', con({ aceleracion: 1 }, async (a, nuevo, cs) => {
  const l = await salaDe(a.url, 2, { tutorial: false }); cs.push(...l); const t = nuevo(); assert.equal((await t.pedir('tele:conectar', { codigo: l[0].codigo })).ok, true); await l[0].mandar('empezar');
  await hasta(() => t.estado?.juego?.fase === 'elegir'); assert.equal(t.estado.yo, undefined); assert.equal((await t.jugar('votar', { valor: 1 })).ok, false); assert.equal((await t.mandar('cerrar')).ok, false);
}));
test('pausa, reanudación y saltar fase', con({}, async (a, nuevo, cs) => {
  const l = await salaDe(a.url, 2, { tutorial: false }); cs.push(...l); const [h] = l; await h.mandar('empezar'); await hasta(() => h.estado.juego); await h.mandar('pausar'); await hasta(() => h.estado.sala.pausa === 'anfitrion');
  const r1 = h.estado.sala.tiempo.restante; const at = l.find((c) => c.estado.yo.juego.puede); assert.match((await at.jugar('votar', { valor: at.estado.juego.atacables[0] })).error, /pausa/); await espera(150);
  assert.equal((await h.mandar('saltar')).ok, false); await h.mandar('reanudar'); await hasta(() => !h.estado.sala.pausa); assert.ok(Math.abs(h.estado.sala.tiempo.restante - r1) < 100, 'la pausa no gasta tiempo');
  await h.mandar('saltar'); await hasta(() => h.estado.juego.fase === 'anuncio');
}));
test('si se van todos, la partida espera; al volver alguien, sigue', con({}, async (a, nuevo, cs) => {
  const l = await salaDe(a.url, 2, { tutorial: false }); cs.push(...l); await l[0].mandar('empezar'); l.forEach((c) => c.cortar()); const s = a.gestor.salas.get(l[0].codigo);
  await hasta(() => s.partida.motivoPausa === 'vacia'); await l[1].volver(); assert.equal(s.partida.motivoPausa, null);
}));
test('juegos rotos: se desactivan sin tumbar el resto', async () => {
  const d = carpeta(); const real = path.resolve('games/duelo-generaciones'); fs.cpSync(real, path.join(d, 'bueno'), { recursive: true });
  const m = JSON.parse(fs.readFileSync(path.join(real, 'manifest.json'))); 
  for (const n of ['sin-manifiesto', 'json-roto', 'incompleto', 'explota', '_oculto']) fs.mkdirSync(path.join(d, n));
  fs.writeFileSync(path.join(d, 'json-roto/manifest.json'), '{');
  for (const n of ['incompleto', 'explota']) { fs.cpSync(path.join(real, 'cliente'), path.join(d, n, 'cliente'), { recursive: true }); fs.writeFileSync(path.join(d, n, 'manifest.json'), JSON.stringify({ ...m, id: n })); }
  fs.writeFileSync(path.join(d, 'incompleto/servidor.mjs'), ''); fs.writeFileSync(path.join(d, 'package.json'), '{"type":"module"}');
  fs.writeFileSync(path.join(d, 'incompleto/servidor.js'), 'export const crear = () => ({ init() {} });'); fs.writeFileSync(path.join(d, 'explota/servidor.js'), 'throw new Error("boom")');
  fs.writeFileSync(path.join(d, 'bueno/manifest.json'), JSON.stringify({ ...m, id: 'bueno' })); fs.writeFileSync(path.join(d, 'bueno/servidor.js'), `export { crear } from ${JSON.stringify(new URL('../games/duelo-generaciones/servidor.js', import.meta.url).href)};`);
  const r = await cargarJuegos(d, { error() {} }); assert.deepEqual([...r.juegos.keys()], ['bueno']); assert.deepEqual(r.fallidos.map((f) => f.id), ['explota', 'incompleto', 'json-roto', 'sin-manifiesto']);
});
test('la plantilla cumple el contrato', async () => {
  const d = carpeta(); fs.cpSync('games/_plantilla', path.join(d, 'mi-juego'), { recursive: true }); fs.writeFileSync(path.join(d, 'package.json'), '{"type":"module"}');
  const f = path.join(d, 'mi-juego/manifest.json'); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), id: 'mi-juego' }));
  const r = await cargarJuegos(d); assert.equal(r.fallidos.length, 0); assert.equal(r.juegos.size, 1);
});
test('un juego que falla en marcha devuelve a la sala', con({}, async (a, nuevo, cs) => {
  const l = await salaDe(a.url, 2, { tutorial: false }); cs.push(...l); await l[0].mandar('empezar'); const s = a.gestor.salas.get(l[0].codigo); s.partida.logica.onTimeout = () => { throw new Error('fallo a propósito'); };
  const e = console.error; console.error = () => {}; await l[0].mandar('saltar'); await hasta(() => l[0].estado.sala.estado === 'vestibulo'); console.error = e;
}));
test('páginas, cabeceras, 404 y archivos privados', con({}, async (a, nuevo) => {
  const h = nuevo(); const { codigo } = await h.crear('Ana'); const ver = (u, o) => fetch(a.url + u, o); const titulos = new Set();
  for (const u of ['/', `/sala/${codigo}`, `/pantalla/${codigo}`, '/ruleta', '/campanadas', '/privacidad', '/terminos', '/cookies']) {
    const r = await ver(u); const t = await r.text(); assert.equal(r.status, 200, u); assert.match(t, /<html lang="es"/); assert.match(t, /<meta name="description" content="[^"]{30,}/, u); titulos.add(t.match(/<title>(.+?)<\/title>/)[1]);
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(t.replace(/<a [^>]*>/g, '')), `${u}: sin recursos externos`); const c = r.headers.get('content-security-policy'); assert.match(c, /default-src 'self'/); assert.ok(!/upgrade-insecure/.test(c)); assert.equal(r.headers.get('strict-transport-security'), null);
  }
  assert.equal(titulos.size, 8); assert.match(await (await ver(`/qr/${codigo}.svg`)).text(), /<svg/);
  for (const u of ['/no-existe', '/sala/00000', '/juegos/duelo-generaciones/servidor.js', '/juegos/duelo-generaciones/contenido/pistas.json', '/juegos/duelo-generaciones/..%2fmanifest.json', '/games/duelo-generaciones/contenido/pistas.json', '/.env', '/%2e%2e/package.json', '/%E0%A4%A']) { const r = await ver(u); assert.equal(r.status, 404, u); assert.match(await r.text(), /<html lang="es"/); }
  assert.equal((await ver('/juegos/duelo-generaciones/jugador.js')).status, 200); assert.equal((await ver('/css/base.css')).headers.get('content-encoding') !== undefined, true);
}));
test('IP: prefiere la wifi y descarta adaptadores virtuales', () => {
  const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }]; const d = direcciones({ lo: v4('127.0.0.1', true), 'vEthernet (WSL)': v4('172.20.0.1'), 'VirtualBox Host-Only': v4('192.168.56.1'), 'Wi-Fi': v4('192.168.1.37') }); assert.equal(d[0].ip, '192.168.1.37');
  const cfg = { urlPublica: '', forzarHttps: false }; assert.equal(urlBase({ host: '192.168.1.37:3000', cfg, puerto: 3000 }), 'http://192.168.1.37:3000'); assert.ok(!/evil/.test(urlBase({ host: 'evil"><x', cfg, puerto: 1 })));
});
test('temporizador: pausa, amplía y mide', async () => {
  let n = 0; const t = new Temporizador(() => n++); t.iniciar(120); await espera(40); t.pausar(); const r = t.restante(); await espera(120); assert.equal(n, 0); assert.equal(t.restante(), r); t.ampliar(60); t.reanudar(); await espera(90); assert.equal(n, 0); await espera(120); assert.equal(n, 1);
});
