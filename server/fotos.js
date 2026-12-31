import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const MAX_FOTO = 40_000, MAX_LADO = 640; // el móvil ya la manda recortada y reducida
const ID = /^[0-9a-f]{32}$/;

/** Devuelve la foto sin datos añadidos (lugar, fecha, modelo de móvil…) o null si no es un JPEG normal y pequeño. */
export function limpiarJpeg(b) {
  if (!Buffer.isBuffer(b) || b.length < 100 || b.length > MAX_FOTO || b[0] !== 0xff || b[1] !== 0xd8 || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) return null;
  const trozos = [b.subarray(0, 2)]; let i = 2, medidas = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1], largo = b.readUInt16BE(i + 2), fin = i + 2 + largo; if (largo < 2 || fin > b.length) return null;
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
      if (largo < 8) return null; const alto = b.readUInt16BE(i + 5), ancho = b.readUInt16BE(i + 7);
      if (!alto || !ancho || alto > MAX_LADO || ancho > MAX_LADO) return null; medidas = true;
    }
    if (m === 0xda) return medidas ? Buffer.concat([...trozos, b.subarray(i)]) : null;
    const sobra = m === 0xfe || (m >= 0xe1 && m <= 0xef && m !== 0xe2 && m !== 0xee); // se quedan el perfil de color y poco más
    if (!sobra) trozos.push(b.subarray(i, fin));
    i = fin;
  }
  return null;
}

/** Las fotos, en memoria y con copia en data/fotos. El identificador no se puede adivinar. */
export class Fotos {
  constructor(dirDatos) { this.mapa = new Map(); this.dir = dirDatos ? path.join(dirDatos, 'fotos') : null; if (this.dir) fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); }
  #ruta(id) { return path.join(this.dir, `${id}.jpg`); }
  leer(id) { return this.mapa.get(id) || null; }
  poner(foto) {
    const id = randomBytes(16).toString('hex'); this.mapa.set(id, foto);
    if (this.dir) try { fs.writeFileSync(this.#ruta(id), foto, { mode: 0o600 }); } catch (e) { console.error(`No se pudo guardar una foto: ${e.message}`); }
    return id;
  }
  quitar(id) { if (!ID.test(id || '')) return; this.mapa.delete(id); if (this.dir) try { fs.rmSync(this.#ruta(id), { force: true }); } catch (e) { console.error(`No se pudo borrar una foto: ${e.message}`); } }
  /** Al arrancar: vuelve a cargar una foto en uso. */
  recuperar(id) { if (!this.dir || !ID.test(id || '')) return false; try { const f = limpiarJpeg(fs.readFileSync(this.#ruta(id))); if (f) this.mapa.set(id, f); return !!f; } catch { return false; } }
  /** Al arrancar, después de recuperar las salas: borra las que ya no son de nadie. */
  limpiar() { if (this.dir) for (const f of fs.readdirSync(this.dir)) { const id = f.replace(/\.jpg$/, ''); if (ID.test(id) && !this.mapa.has(id)) this.quitar(id); } }
}
