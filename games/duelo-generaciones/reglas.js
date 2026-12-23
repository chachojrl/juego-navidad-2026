// Reglas puras: votos, porcentajes, línea temporal, textos. Sin estado ni temporizadores.

/** Opción más votada. En empate decide `desempatar(lista)`; sin votos devuelve null. */
export function masVotada(votos, desempatar) {
  const n = new Map();
  for (const v of votos) n.set(v, (n.get(v) || 0) + 1);
  if (!n.size) return null;
  const max = Math.max(...n.values());
  const top = [...n].filter(([, k]) => k === max).map(([v]) => v);
  return top.length === 1 ? top[0] : desempatar(top);
}

export const porcentaje = (aciertos, total) => (total > 0 ? aciertos / total : 0);
export const supera = (aciertos, total) => total > 0 && aciertos / total >= 0.5;

/** Reparto de 200 puntos en proporción al porcentaje de acierto de cada equipo. */
export function repartir(pa, pb, total = 200) {
  if (pa + pb === 0) return [0, 0];
  const a = Math.round((total * pa) / (pa + pb));
  return [a, total - a];
}

/** Combina órdenes por posición media. A igual media, manda la posición mediana y luego el orden mostrado. */
export function combinarOrdenes(ordenes, mostrado) {
  if (!ordenes.length) return null;
  const datos = mostrado.map((id, k) => {
    const pos = ordenes.map((o) => o.indexOf(id)).sort((a, b) => a - b);
    return { id, k, media: pos.reduce((a, b) => a + b, 0) / pos.length, mediana: pos[pos.length >> 1] };
  });
  return datos.sort((a, b) => a.media - b.media || a.mediana - b.mediana || a.k - b.k).map((d) => d.id);
}
export const posicionesCorrectas = (orden, bueno) => (orden ? orden.filter((id, i) => id === bueno[i]).length : 0);

export const FACTOR_PISTAS = [1.5, 1.25, 1, 0.75, 0.5];

function distancia(a, b) {
  let fila = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}
const ARTICULOS = /^(el|la|los|las|un|una|unos|unas|the) /;
/** Compara sin tildes, mayúsculas ni artículos y perdona una errata (dos en respuestas largas). */
export function aciertaTexto(intento, aceptadas, clave) {
  const pelar = (t) => clave(t).replace(ARTICULOS, '').replace(/ /g, '');
  const a = pelar(intento);
  if (a.length < 2) return false;
  return aceptadas.some((x) => {
    const b = pelar(x); const margen = b.length >= 10 ? 2 : b.length >= 5 ? 1 : 0;
    return a === b || (Math.abs(a.length - b.length) <= margen && distancia(a, b) <= margen);
  });
}

/** Mismo aspecto para la definición real y las inventadas, para que el estilo no delate. */
export function vestirDefinicion(t) {
  const x = t.trim().replace(/[.…\s]+$/u, '');
  return x.charAt(0).toLocaleUpperCase('es') + x.slice(1);
}

/** Remontada: por más de 500 puntos de desventaja y una sola vez. */
export const mereceRemontada = (puntos, rivales, yaUsada) => !yaUsada && rivales - puntos > 500;
