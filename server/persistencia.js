import fs from 'node:fs';
import path from 'node:path';

/** Una copia JSON por sala. Se escribe en un temporal y se renombra para no dejar archivos a medias. */
export class Almacen {
  constructor(dir) { this.dir = path.join(dir, 'salas'); this.archivoHistorial = path.join(dir, 'historial.json'); this.pendientes = new Map(); fs.mkdirSync(this.dir, { recursive: true }); }
  ruta(codigo) { return path.join(this.dir, `${codigo}.json`); }
  programar(codigo, obtener) {
    if (this.pendientes.has(codigo)) return;
    const t = setTimeout(() => { this.pendientes.delete(codigo); this.guardar(codigo, obtener()); }, 1000);
    this.pendientes.set(codigo, t);
  }
  guardar(codigo, datos) {
    if (!datos) return;
    try {
      this.#escribir(this.ruta(codigo), datos);
    } catch (e) { console.error(`No se pudo guardar la sala ${codigo}: ${e.message}`); }
  }
  #escribir(ruta, datos) {
    const tmp = ruta + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(datos), { mode: 0o600 });
    try { fs.renameSync(tmp, ruta); }
    catch { fs.copyFileSync(tmp, ruta); fs.rmSync(tmp, { force: true }); } // antivirus de Windows
  }
  /** Lo que cada juego recuerda entre salas. Devuelve null si aún no existe o no se entiende. */
  leerHistorial() {
    try { const d = JSON.parse(fs.readFileSync(this.archivoHistorial, 'utf8')); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; }
    catch (e) { if (e.code !== 'ENOENT') console.error(`Historial ilegible, se empieza otro (${e.message})`); return null; }
  }
  guardarHistorial(datos) { try { this.#escribir(this.archivoHistorial, datos); } catch (e) { console.error(`No se pudo guardar el historial: ${e.message}`); } }
  programarHistorial(obtener) {
    this.relojHistorial ??= setTimeout(() => { this.relojHistorial = null; this.guardarHistorial(obtener()); }, 1000);
  }
  borrar(codigo) {
    clearTimeout(this.pendientes.get(codigo)); this.pendientes.delete(codigo);
    fs.rmSync(this.ruta(codigo), { force: true });
  }
  cancelar() { for (const t of this.pendientes.values()) clearTimeout(t); this.pendientes.clear(); clearTimeout(this.relojHistorial); this.relojHistorial = null; }
  leerTodas() {
    const salida = [];
    for (const f of fs.readdirSync(this.dir).filter((x) => x.endsWith('.json'))) {
      try { salida.push(JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8'))); }
      catch (e) { console.error(`Copia ilegible, se ignora: ${f} (${e.message})`); }
    }
    return salida;
  }
}
