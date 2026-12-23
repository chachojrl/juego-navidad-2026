import { barajar } from './tablero.js';

/** Reparte contenido sin repetir en la sala hasta agotarlo. `usados` vive en la memoria de la sala. */
export class Mazo {
  constructor(contenido, memoria, azar) { this.c = contenido; this.usados = (memoria.usados ??= []); this.azar = azar; }
  /** Busca por nivel y categoría; si no queda, relaja la categoría, luego el nivel y, agotado todo, vuelve a empezar. */
  sacar(lista, { nivel, categoria } = {}) {
    let quedan = lista.filter((x) => !this.usados.includes(x.id));
    if (!quedan.length) {
      const ids = new Set(lista.map((x) => x.id));
      for (let i = this.usados.length - 1; i >= 0; i--) if (ids.has(this.usados[i])) this.usados.splice(i, 1);
      quedan = lista;
    }
    const coste = (x) => (nivel ? Math.abs(x.dificultad - nivel) * 10 : 0) + (categoria && x.categoria !== categoria ? 1 : 0);
    const min = Math.min(...quedan.map(coste));
    const [x] = barajar(quedan.filter((q) => coste(q) === min), this.azar);
    this.usados.push(x.id);
    return x;
  }
  pregunta(generacion, filtro) { return this.sacar(this.c[`preguntas-${generacion}`], filtro); }
  palabra(generacion, filtro) { return this.sacar(this.c.palabras.filter((p) => p.generacion === generacion), filtro); }
  linea(filtro) { return this.sacar(this.c.lineas, filtro); }
  pista(filtro) { return this.sacar(this.c.pistas, filtro); }
}

const exigir = (c, m) => { if (!c) throw new Error(m); };
export function validarContenido(c) {
  const ids = new Set();
  const comun = (x, donde) => {
    exigir(x.id && !ids.has(x.id), `${donde}: id vacío o repetido (${x.id})`); ids.add(x.id);
    exigir([1, 2, 3].includes(x.dificultad), `${donde} ${x.id}: "dificultad" debe ser 1, 2 o 3`);
    exigir(c.ajustes.nombresCategorias[x.categoria], `${donde} ${x.id}: categoría desconocida (${x.categoria})`);
    exigir(typeof x.explicacion === 'string', `${donde} ${x.id}: falta "explicacion"`);
  };
  exigir(c.ajustes?.tiempos && c.ajustes.lugares?.length >= 23, 'ajustes.json incompleto');
  for (const [k, v] of Object.entries(c.ajustes.tiempos)) exigir(v > 0 && v < 1000, `ajustes.json: tiempo "${k}" no válido`);
  for (const g of ['jovenes', 'mayores']) {
    const l = c[`preguntas-${g}`]; exigir(Array.isArray(l) && l.length >= 10, `faltan preguntas de ${g}`);
    for (const p of l) {
      comun(p, `preguntas-${g}`);
      exigir(p.pregunta && p.correcta && p.incorrectas?.length === 3, `${p.id}: hace falta pregunta, correcta y 3 incorrectas`);
      exigir(new Set([p.correcta, ...p.incorrectas]).size === 4, `${p.id}: hay opciones repetidas`);
    }
    exigir(c.palabras?.filter((p) => p.generacion === g).length >= 3, `faltan palabras de ${g}`);
  }
  for (const p of c.palabras) { comun(p, 'palabras'); exigir(p.palabra && p.definicion && p.falsas?.length >= 3, `${p.id}: hacen falta definición y 3 falsas`); }
  for (const l of c.lineas) { comun(l, 'lineas'); exigir(l.hechos?.length === 5 && new Set(l.hechos.map((h) => h.anio)).size === 5, `${l.id}: hacen falta 5 hechos con años distintos`); }
  for (const p of c.pistas) { comun(p, 'pistas'); exigir(p.respuesta && p.aceptadas?.length && p.pistas?.length === 5, `${p.id}: hacen falta respuesta, aceptadas y 5 pistas`); }
  exigir(c.lineas.length && c.pistas.length, 'faltan líneas o pistas');
}
