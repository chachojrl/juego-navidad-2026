import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io } from 'socket.io-client';
import { crearApp } from '../server/app.js';

export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function hasta(cond, que = 'condición', ms = 8000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { let v; try { v = cond(); } catch { v = null; } if (v) return v; await espera(10); }
  throw new Error(`No se cumplió a tiempo: ${que}`);
}
export const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nochebuena-'));
export async function servidor(extra = {}) {
  const a = await crearApp({ puerto: 0, host: '127.0.0.1', dirDatos: carpeta(), msGraciaDesconexion: 150, msRelevoAnfitrion: 400, msAvisoSalto: 100, accionesPorSegundo: 1000, rafagaAcciones: 1000, maxSalasPorIp: 100, forzarHttps: false, urlPublica: '', ...extra });
  const puerto = await a.escuchar();
  return Object.assign(a, { url: `http://127.0.0.1:${puerto}`, puertoReal: puerto });
}
export class Cliente {
  constructor(url) {
    this.url = url; this.estado = null; this.fuera = null; this.vistos = []; this.abrir();
  }
  abrir() {
    this.s = io(this.url, { transports: ['websocket'], forceNew: true, reconnection: false });
    this.s.on('estado', (e) => { this.estado = e; this.alEstado?.(e); });
    this.s.on('fuera', (m) => { this.fuera = m; });
  }
  pedir(ev, d = {}) { return new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error(`sin respuesta a ${ev}`)), 5000); this.s.emit(ev, d, (r) => { clearTimeout(t); ok(r); }); }); }
  async crear(nombre, juego = 'duelo-generaciones') { const r = this.#ficha(await this.pedir('sala:crear', { nombre })); if (r.ok && juego) await this.mandar('juego', { id: juego }); return r; }
  async unirse(codigo, nombre) { return this.#ficha(await this.pedir('sala:unirse', { codigo, nombre })); }
  #ficha(r) { if (r.ok) Object.assign(this, { id: r.id, token: r.token, codigo: r.codigo }); return r; }
  async volver() { if (!this.s.connected) this.abrir(); return this.pedir('sala:reconectar', { codigo: this.codigo, token: this.token }); }
  equipo(e) { return this.pedir('sala:equipo', { equipo: e }); }
  mandar(orden, d = {}) { return this.pedir('anfitrion', { orden, ...d }); }
  jugar(tipo, datos = {}) { return this.pedir('juego:accion', { tipo, datos }); }
  cortar() { this.cortes = (this.cortes || 0) + 1; this.s.disconnect(); }
}

const uno = (l) => l[Math.floor(Math.random() * l.length)];
/** Bot que juega como una persona: vota, responde, inventa, ordena y a veces usa comodines. */
export function automatizar(c, { retraso = 25 } = {}) {
  let ultima = null, cortes = 0; c.errores = [];
  // En «El saco de palabras» quien explica va cantando aciertos hasta que se le acaba el turno.
  const explicar = async (clave) => {
    for (;;) {
      await espera(retraso * (0.5 + Math.random())); const p = c.estado.juego, y = c.estado.yo.juego;
      if (c.quieto || `${p?.fase}:${p?.nFase}` !== clave || !y?.carta || !y.puede) return;
      if (c.estado.sala.pausa) continue;
      const r = await c.jugar(!y.ultima && Math.random() < 0.25 ? 'pasar' : 'acertada', { n: y.carta.n });
      if (!r.ok && !/ya ha pasado|fase ha cambiado|última|pausa|otra persona|quien explica/.test(r.error)) c.errores.push(`turno: ${r.error}`);
    }
  };
  const actuar = async (e) => {
    if (cortes !== (c.cortes || 0)) { cortes = c.cortes; ultima = null; } // tras volver, repite lo que quedó a medias
    const p = e.juego, y = e.yo?.juego;
    if (p?.continuar && !['revelar', 'lapices'].includes(p.fase) && e.sala.anfitrionId === c.id && !e.sala.pausa && ultima !== p.nFase) { ultima = p.nFase; await espera(retraso); if (!c.quieto) await c.mandar('saltar'); return; } // el anfitrión da paso
    // «El último en pie»: quien ha caído apuesta y tira nieve.
    if (p?.fase === 'frase' && y && !y.vive && !e.sala.pausa && ultima !== p.nFase) { ultima = p.nFase; await espera(retraso * Math.random()); const v = Object.keys(p.vidas); if (c.quieto || !v.length) return; const r = [!y.apuesta && await c.jugar('apostar', { valor: uno(v) }), await c.jugar('bola', { valor: uno(v) })]; for (const x of r) if (x && !x.ok && !/ya|Ya|fase ha cambiado|pausa|sigues en pie|son para/.test(x.error)) c.errores.push(`frase: ${x.error}`); return; }
    // «Bingo»: la mitad deja que se marque solo; todos cantan en cuanto pueden.
    if (['bola', 'cantado'].includes(p?.fase) && y?.carton && !e.sala.pausa) {
      const k = `${p.nFase}:${y.marcas.length}:${y.solo}`; if (ultima === k) return; ultima = k; await espera(retraso * Math.random()); if (c.quieto) return; const r = p.ronda; const tiene = (l) => l.every((n) => y.marcas.includes(n)); const falta = y.carton.flat().find((n) => p.salidas.includes(n) && !y.marcas.includes(n));
      const que = tiene(y.carton.flat()) ? 'bingo' : !p.hayLinea && y.carton.some(tiene) ? 'linea' : null; c.manual ??= Math.random() < 0.5;
      const x = !y.solo && !c.manual ? await c.jugar('solo', { r, si: true }) : falta ? await c.jugar('marcar', { r, numero: falta, si: true }) : que && !y.hasCantado && (!p.canto || p.canto.tipo === que) ? await c.jugar('cantar', { r, que }) : { ok: true };
      if (!x.ok && !/fase ha cambiado|ya ha pasado|pausa|ya está cantada|Espera un momento|Ya la has/.test(x.error)) c.errores.push(`bingo: ${x.error}`); return;
    }
    if (!p || !y?.puede || y.hecho || e.sala.pausa) return;
    const clave = p.casillas ? `${p.nFase}:${p.n}` : `${p.fase}:${p.nFase}`; if (ultima === clave) return;
    if (p.casillas) { // «Código Nochebuena»: cada paso tiene su número y todo el equipo vota lo mismo
      ultima = `${p.nFase}:${p.n}`; const libres = p.casillas.map((_, i) => i).filter((i) => !p.casillas[i].vista);
      const [t, d] = p.fase === 'capitanes' ? ['capitan', {}] : p.fase === 'pista' ? ['pista', { texto: `Zeta${p.n}`, numero: 1 + (p.n % 3) }] : ['votar', { n: p.n, valor: libres[(p.n * 7) % libres.length] }];
      const r = await c.jugar(t, d); if (!r.ok && !/fase ha cambiado|adelantado|otro equipo|otra persona|ya no se puede|pausa|visto la clave/.test(r.error)) c.errores.push(`${p.fase}: ${r.error}`);
      return;
    }
    if (p.fase === 'pintar') { // «Pinta y adivina»: uno hace garabatos y los demás prueban palabras hasta que cambia la fase
      ultima = clave; const n = p.nFase, sigue = () => !c.quieto && c.estado.juego?.nFase === n && !c.estado.sala.pausa && c.s.connected;
      for (let t = p.trazos[y.equipo].length, k = 0; sigue(); k++) {
        await espera(retraso * (1 + Math.random())); if (!sigue()) return;
        const r = y.dibuja ? (k < 40 ? await c.jugar('trazo', { n, t: t++, d: 0, c: k % 8, g: k % 3, p: Array.from({ length: 24 }, () => Math.floor(Math.random() * 750)) }) : { ok: true }) : await c.jugar('intentar', { n, texto: c.chivatazo?.(k) || `Zeta${k}` });
        if (!r.ok && !/fase ha cambiado|ya ha pasado|pausa|No te toca|Tú dibujas/.test(r.error)) c.errores.push(`pintar: ${r.error}`);
      }
      return;
    }
    if (p.fase === 'secretos') { ultima = clave; for (let q; (q = c.estado.juego.fase === 'secretos' && c.estado.yo.juego.hoja?.pregunta) && !c.quieto;) { const r = await c.jugar(Math.random() < 0.15 ? 'cambiar' : 'escribir', { pregunta: q.id, texto: `Secreto ${Math.floor(Math.random() * 1e9)}` }); if (!r.ok && !/ya ha pasado|Ya has contestado|fase ha cambiado|pausa/.test(r.error)) { c.errores.push(`secretos: ${r.error}`); return; } await espera(retraso / 2); } return; }
    if (p.fase === 'turno') { ultima = clave; await explicar(clave); return; } ultima = clave;
    await espera(Math.random() * retraso); if (c.quieto) return;
    const libre = () => uno(p.q.opciones.map((_, i) => i).filter((i) => !c.estado.juego.q?.ocultas?.includes(i)));
    const com = c.estado.yo.juego?.comodines?.find((x) => !x.bloqueo && x.tipo !== 'escudo');
    if (com && Math.random() < 0.3) await c.jugar('comodin', { tipo: com.tipo });
    const d = { tutorial: () => ['listo'], elegir: () => ['votar', { valor: uno(p.atacables) }], apuesta: () => ['votar', { valor: 0 }], dueloPrediccion: () => ['votar', { valor: uno(['jovenes', 'mayores']) }],
      escribir: () => ['escribir', { palabras: Array.from({ length: y.escribe.cuantas }, () => `Cosa ${Math.floor(Math.random() * 1e6)}`) }], preparar: () => ['listo'], lapices: () => ['listo', { n: p.nFase }], frase: () => ['responder', { n: p.nFase, valor: Math.random() < 0.5 }],
      inventar: () => (y.autor || Math.random() < 0.3 ? ['escribir', { n: p.nFase, texto: `Trola ${Math.floor(Math.random() * 1e9)}` }] : ['nose', { n: p.nFase }]), picar: () => ['votar', { n: p.nFase, valor: uno(p.opciones.map((_, i) => i).filter((i) => i !== y.mia)) }],
      reparto: () => ['listo', { r: p.ronda }],
      elige: () => ['elegir', { n: p.nFase, valor: uno(p.caras).id }],
      votar: () => ['votar', { n: p.nFase, valor: uno(p.carta.opciones.filter((o) => o.id !== c.id)).id }],
      diccEscribir: () => ['escribir', { texto: `Cosa inventada número ${Math.random()}` }], linea: () => ['ordenar', { orden: [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5) }], pista: () => ['intentar', Math.random() < 0.5 ? { paso: true } : { texto: 'Turrón' }] };
    d.roboLinea = d.linea;
    const [t, x] = d[p.fase]?.() || ['responder', { opcion: libre() }];
    let r = await c.jugar(t, x);
    // Un compañero acaba de usar el 50/50: espera al estado nuevo, como haría una persona, y elige otra.
    if (!r.ok && t === 'responder' && /opción/.test(r.error)) { await espera(80); r = await c.jugar(t, { opcion: libre() }); }
    if (!r.ok && !/fase ha cambiado|ya ha pasado|no es para ti|No te toca|sigues en pie|pausa|Ninguna|ninguna|otro equipo|Ya has/.test(r.error)) c.errores.push(`${p.fase}: ${r.error}`);
  };
  c.alEstado = (e) => { c.vistos.push(e.juego?.fase); const n = c.cortes; actuar(e).catch((x) => { if (n === c.cortes) c.errores.push(x.message); }); }; // un corte a propósito deja acciones sin respuesta
}
/** Sala con n bots repartidos en dos equipos. */
export async function salaDe(url, n, { corta = true, tutorial = true, juego = 'duelo-generaciones', opciones = {} } = {}) {
  const l = []; const a = new Cliente(url); const r = await a.crear('Bot 1', juego); if (!r.ok) throw new Error(r.error); l.push(a);
  for (let i = 2; i <= n; i++) { const c = new Cliente(url); const x = await c.unirse(r.codigo, `Bot ${i}`); if (!x.ok) throw new Error(x.error); l.push(c); }
  const eq = juego === 'duelo-generaciones' ? ['jovenes', 'mayores'] : ['estrellas', 'abetos'];
  await Promise.all(l.map((c, i) => c.equipo(eq[i % 2])));
  for (const [id, valor] of Object.entries(opciones)) await a.mandar('opcion', { id, valor });
  if (juego !== 'duelo-generaciones') return l;
  await a.mandar('opcion', { id: 'turnos', valor: corta ? 6 : 12 }); await a.mandar('opcion', { id: 'tutorial', valor: tutorial });
  return l;
}
