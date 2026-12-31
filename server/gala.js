// Gala final: premios y podio de la noche, que el anfitrión descubre paso a paso.
// El núcleo no sabe de juegos: cada uno declara "premios" en su manifiesto y entrega los méritos al terminar.
const PUESTOS = { 1: 'Primer puesto', 2: 'Segundo puesto', 3: 'Tercer puesto' };
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const persona = ({ id, nombre, avatar }) => ({ id, nombre, avatar });
const numero = (x) => (Number.isFinite(x) && x > 0 ? x : 0);

/** Suma a la sala los méritos de una partida. Con «mejor», se guarda el máximo en vez de la suma. */
export function sumarMeritos(sala, juego, meritos) {
  for (const pr of juego.manifiesto.premios) {
    const m = ((sala.meritos[juego.id] ??= {})[pr.id] ??= {});
    for (const id of sala.jugadores.keys()) { const v = numero(meritos?.[pr.id]?.[id]); if (v) m[id] = pr.mejor ? Math.max(m[id] || 0, v) : (m[id] || 0) + v; }
  }
}

/** Prepara todos los pasos de una vez: si alguien se va a media gala, su premio sigue en pie. */
export function montarGala(sala) {
  const l = [...sala.jugadores.values()].map((j) => ({ ...j, avatar: sala.cara?.(j) ?? j.avatar })); const pasos = [];
  const premio = (titulo, juego, valor, uno, varios) => {
    const max = Math.max(0, ...l.map(valor)); const gente = l.filter((j) => valor(j) === max);
    if (max > 0 && (gente.length < l.length || l.length === 1)) pasos.push({ tipo: 'premio', titulo, juego, gente: gente.map(persona), detalle: cuantos(max, uno, varios) }); // si ganan todos, no es un premio
  };
  for (const { id, manifiesto: m } of sala.gestor.juegos.values()) for (const pr of m.premios) premio(pr.titulo, m.nombre, (j) => sala.meritos[id]?.[pr.id]?.[j.id] || 0, pr.uno, pr.varios);
  if (sala.jugadas > 1) premio('Quien más veces ha ganado', 'Toda la noche', (j) => j.victorias, 'partida ganada', 'partidas ganadas');
  const puntos = [...new Set(l.map((j) => j.puntos).filter((x) => x > 0))].sort((a, b) => b - a);
  const puesto = (j) => (j.puntos > 0 ? puntos.indexOf(j.puntos) + 1 : null);
  for (let n = Math.min(3, puntos.length); n >= 1; n--) pasos.push({ tipo: 'puesto', puesto: n, titulo: PUESTOS[n], juego: 'Ranking de la noche', gente: l.filter((j) => puesto(j) === n).map(persona), detalle: cuantos(puntos[n - 1], 'punto', 'puntos') });
  pasos.push({ tipo: 'final', titulo: 'El podio de la noche', lista: l.map((j) => ({ ...persona(j), puntos: j.puntos, puesto: puesto(j) })).sort((a, b) => b.puntos - a.puntos) });
  return { n: 0, abierto: pasos.length === 1, pasos };
}

/** Avanza un paso y devuelve el efecto que toca. */
export function seguirGala(g) {
  if (!g.abierto) g.abierto = true; else { g.n++; g.abierto = g.pasos[g.n].tipo === 'final'; }
  const p = g.pasos[g.n]; return { tipo: 'gala', momento: p.tipo === 'final' ? 'final' : !g.abierto ? 'nuevo' : p.puesto === 1 ? 'ganador' : 'abre' };
}

/** Lo que se puede enseñar ahora: el nombre no viaja hasta que se abre el regalo. */
export function verGala(g) {
  const p = g.pasos[g.n], sig = g.pasos[g.n + 1]; const fin = p.tipo === 'final';
  return {
    paso: g.n * 2 + (g.abierto ? 1 : 0), n: g.n + 1, total: g.pasos.length - 1, tipo: p.tipo, titulo: p.titulo, juego: p.juego || null, puesto: p.puesto || null, abierto: g.abierto,
    gente: g.abierto && !fin ? p.gente : null, detalle: g.abierto && !fin ? p.detalle : null, lista: fin ? p.lista : null,
    boton: fin ? null : !g.abierto ? 'Abrir el regalo' : sig.tipo === 'final' ? 'Ver el podio' : sig.tipo === 'puesto' ? `Ir al ${sig.titulo.toLowerCase()}` : 'Siguiente premio',
  };
}
export const galaValida = (g) => !!g && Array.isArray(g.pasos) && !!g.pasos[g.n];
