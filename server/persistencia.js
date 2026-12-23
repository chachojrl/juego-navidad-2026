import fs from 'node:fs';
import path from 'node:path';

/** Una copia JSON por sala. Se escribe en un temporal y se renombra para no dejar archivos a medias. */
export class Almacen {
  constructor(dir) { this.dir = path.join(dir, 'salas'); this.pendientes = new Map(); fs.mkdirSync(this.dir, { recursive: true }); }
  ruta(codigo) { return path.join(this.dir, `${codigo}.json`); }
  programar(codigo, obtener) {
    if (this.pendientes.has(codigo)) return;
    const t = setTimeout(() => { this.pendientes.delete(codigo); this.guardar(codigo, obtener()); }, 1000);
    this.pendientes.set(codigo, t);
  }
  guardar(codigo, datos) {
    if (!datos) return;
    try {
      const tmp = this.ruta(codigo) + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(datos), { mode: 0o600 });
      try { fs.renameSync(tmp, this.ruta(codigo)); }
      catch { fs.copyFileSync(tmp, this.ruta(codigo)); fs.rmSync(tmp, { force: true }); } // antivirus de Windows
    } catch (e) { console.error(`No se pudo guardar la sala ${codigo}: ${e.message}`); }
  }
  borrar(codigo) {
    clearTimeout(this.pendientes.get(codigo)); this.pendientes.delete(codigo);
    fs.rmSync(this.ruta(codigo), { force: true });
  }
  cancelar() { for (const t of this.pendientes.values()) clearTimeout(t); this.pendientes.clear(); }
  leerTodas() {
    const salida = [];
    for (const f of fs.readdirSync(this.dir).filter((x) => x.endsWith('.json'))) {
      try { salida.push(JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8'))); }
      catch (e) { console.error(`Copia ilegible, se ignora: ${f} (${e.message})`); }
    }
    return salida;
  }
}
