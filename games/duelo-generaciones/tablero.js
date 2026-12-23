// Funciones puras del tablero de 5x5. Las casillas se numeran por filas: 0..24.
export const LADO = 5;
export const EQUIPOS = ['jovenes', 'mayores'];
export const rival = (e) => (e === 'jovenes' ? 'mayores' : 'jovenes');
export const BASES = { jovenes: 20, mayores: 4 };          // esquinas opuestas
export const CATEGORIAS = ['musica', 'pantalla', 'vida', 'tecnologia', 'actualidad'];
export const TURNOS_ESCUDO = 2;

export function barajar(lista, azar) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

export function crearTablero(ajustes, azar) {
  const libres = [...Array(LADO * LADO).keys()].filter((i) => !Object.values(BASES).includes(i));
  const lugares = barajar(ajustes.lugares.map((n, k) => [n, k]), azar);
  const niveles = barajar([...Array(9).fill(1), ...Array(8).fill(2), ...Array(6).fill(3)], azar);
  const cats = barajar(libres.map((_, i) => CATEGORIAS[i % 5]), azar);
  const sorpresas = barajar(libres, azar).slice(0, 3);
  const tipos = barajar(['comodin', 'dobles', 'relampago'], azar);
  return [...Array(LADO * LADO).keys()].map((i) => {
    const equipoBase = EQUIPOS.find((e) => BASES[e] === i);
    if (equipoBase) return { i, base: true, lugar: ajustes.bases[equipoBase], dibujo: equipoBase, categoria: null, nivel: 0, dueno: equipoBase, sorpresa: null, vista: false, escudo: 0 };
    const k = libres.indexOf(i); const [lugar, dibujo] = lugares[k % lugares.length];
    return { i, base: false, lugar, dibujo, categoria: cats[k], nivel: niveles[k], dueno: null,
      sorpresa: tipos[sorpresas.indexOf(i)] ?? null, vista: false, escudo: 0 };
  });
}

export function vecinas(i) {
  const f = Math.floor(i / LADO), c = i % LADO; const v = [];
  if (f > 0) v.push(i - LADO); if (f < LADO - 1) v.push(i + LADO);
  if (c > 0) v.push(i - 1); if (c < LADO - 1) v.push(i + 1);
  return v;
}

/** Casillas libres o rivales pegadas al territorio. Las bases y las protegidas no se atacan. */
export function atacables(tablero, equipo) {
  const vale = (c) => !c.base && c.dueno !== equipo;
  const pegadas = tablero.filter((c) => vale(c) && !c.escudo && vecinas(c.i).some((v) => tablero[v].dueno === equipo));
  if (pegadas.length) return pegadas.map((c) => c.i);
  // Rodeado de escudos: se permite saltar a cualquier otra para no perder el turno.
  const resto = tablero.filter((c) => vale(c) && !c.escudo);
  return (resto.length ? resto : tablero.filter(vale)).map((c) => c.i);
}

/** Atacar una casilla rival sube un nivel, con tope de 300. */
export const nivelAtaque = (casilla, equipo) => (casilla.dueno && casilla.dueno !== equipo ? Math.min(3, casilla.nivel + 1) : casilla.nivel);
export const valor = (nivel) => nivel * 100;

export function mayorZona(tablero, equipo) {
  const vistas = new Set(); let mejor = [];
  for (const c of tablero) {
    if (c.dueno !== equipo || vistas.has(c.i)) continue;
    const zona = [], cola = [c.i]; vistas.add(c.i);
    while (cola.length) {
      const i = cola.pop(); zona.push(i);
      for (const v of vecinas(i)) if (tablero[v].dueno === equipo && !vistas.has(v)) { vistas.add(v); cola.push(v); }
    }
    if (zona.length > mejor.length) mejor = zona;
  }
  return mejor;
}

export function bonusTablero(tablero, equipo) {
  let lineas = 0;
  for (let k = 0; k < LADO; k++) {
    const idx = [...Array(LADO).keys()];
    if (idx.every((c) => tablero[k * LADO + c].dueno === equipo)) lineas++;
    if (idx.every((f) => tablero[f * LADO + k].dueno === equipo)) lineas++;
  }
  const zona = mayorZona(tablero, equipo);
  return { lineas, zona: zona.length, casillas: zona, puntos: lineas * 150 + zona.length * 50 };
}
