// Reglas de la ruleta de regalos, sin nada de pantalla.
export const MAX_NOMBRES = 40, MAX_LETRAS = 20;
const igual = (t) => t.toLocaleLowerCase('es');
const limpio = (t) => Array.from(String(t).replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, MAX_LETRAS).join('').trim();
/** Lo que haya guardado, revisado: sin repetidos y con los que ya han salido dentro de la lista. */
export function sanear(d) {
  const nombres = [], salidos = []; const lista = (x) => (Array.isArray(x) ? x.filter((n) => typeof n === 'string').map(limpio) : []);
  for (const n of lista(d && d.nombres)) if (n && nombres.length < MAX_NOMBRES && !nombres.some((x) => igual(x) === igual(n))) nombres.push(n);
  for (const n of lista(d && d.salidos)) if (nombres.includes(n) && !salidos.includes(n)) salidos.push(n);
  return { nombres, salidos };
}
/** Añade nombres separados por líneas o comas. Dice cuáles estaban repetidos y cuántos no caben. */
export function anadir({ nombres, salidos }, texto) {
  const l = [...nombres], repetidos = []; let sobran = 0, nuevos = 0;
  for (const n of String(texto).split(/[\n\r,;]+/).map(limpio)) {
    if (!n) continue; if (l.some((x) => igual(x) === igual(n))) repetidos.push(n); else if (l.length >= MAX_NOMBRES) sobran++; else { l.push(n); nuevos++; }
  }
  return { bombo: { nombres: l, salidos }, nuevos, repetidos, sobran };
}
export const quitar = ({ nombres, salidos }, n) => ({ nombres: nombres.filter((x) => x !== n), salidos: salidos.filter((x) => x !== n) });
export const sacar = ({ nombres, salidos }, n) => (nombres.includes(n) && !salidos.includes(n) ? { nombres, salidos: [...salidos, n] } : { nombres, salidos });
export const devolver = ({ nombres, salidos }, n) => ({ nombres, salidos: salidos.filter((x) => x !== n) });
export const quedan = ({ nombres, salidos }) => nombres.filter((n) => !salidos.includes(n));
/** Número al azar de 0 a n-1, todos con la misma probabilidad. */
export function azar(n) {
  const c = new Uint32Array(1), tope = Math.floor(2 ** 32 / n) * n; do globalThis.crypto.getRandomValues(c); while (c[0] >= tope); return c[0] % n;
}
const vuelta = (g) => ((g % 360) + 360) % 360;
/** Giro final para que la flecha, a la derecha, señale el sector i de n. `dentro` va de 0 a 1 y evita las rayas. */
export function destino(giro, i, n, dentro = 0.5, vueltas = 6) {
  const meta = -(i + 0.15 + dentro * 0.7) * (360 / n); return giro + vueltas * 360 + vuelta(meta - giro);
}
export const senalado = (giro, n) => Math.floor(vuelta(-giro) / (360 / n)) % n;
