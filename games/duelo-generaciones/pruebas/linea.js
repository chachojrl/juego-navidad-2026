// Prueba 3: Línea temporal. Cada persona ordena cinco hechos y se combinan los órdenes.
import { rival, barajar } from '../tablero.js';
import { combinarOrdenes, posicionesCorrectas } from '../reglas.js';

const participan = (j) => j.conectados(j.S.linea.equipo);
const hecho = (j, id) => id in j.S.linea.ordenes;
const acciones = {
  ordenar(j, p, d) {
    const l = j.S.linea;
    if (p.equipo !== l.equipo) return 'Ahora ordena el otro equipo.';
    if (p.id in l.ordenes) return 'Ya has enviado tu orden.';
    if (!Array.isArray(d.orden) || d.orden.length !== 5 || new Set(d.orden).size !== 5 || !d.orden.every((x) => Number.isInteger(x) && x >= 0 && x < 5)) return 'Ordena los cinco hechos.';
    l.ordenes[p.id] = [...d.orden];
  },
  comodin: true,
};

function resolver(j) {
  const l = j.S.linea; const propios = j.deEquipo(l.ordenes, l.equipo);
  for (const [id, o] of propios) { const n = posicionesCorrectas(o, l.bueno); const e = j.est(id); e.puntos += n * 20; e.posiciones += n; e.lineas++; }
  const orden = combinarOrdenes(propios.map(([, o]) => o), l.hechos.map((h) => h.id));
  const ok = posicionesCorrectas(orden, l.bueno);
  l.intentos.push({ equipo: l.equipo, orden, ok });
  return { ok: ok >= (Number(j.ctx.opciones.linea) || 4), detalle: { ok, total: 5 } };
}
const ficha = (j) => {
  const l = j.S.linea;
  return { tipo: 'linea', titulo: l.titulo, solucion: l.bueno.map((id) => ({ id, texto: l.hechos.find((h) => h.id === id).texto, anio: l.anios[id] })), intentos: l.intentos };
};

function repartirHechos(j, equipo) {
  const { nivel, casilla } = j.S.ataque;
  const l = j.mazo.linea({ nivel, categoria: j.S.tablero[casilla].categoria });
  // Los identificadores se asignan después de barajar para que no delaten el orden.
  const hechos = barajar(l.hechos, j.ctx.azar).map((h, id) => ({ id, ...h }));
  j.S.linea = {
    titulo: l.titulo, categoria: l.categoria, hechos: hechos.map(({ id, texto }) => ({ id, texto })), anios: hechos.map((h) => h.anio),
    bueno: [...hechos].sort((a, b) => a.anio - b.anio).map((h) => h.id), equipo, ordenes: {}, intentos: [],
  };
}
const otra = (j) => repartirHechos(j, j.S.linea.equipo);

export default {
  tipo: 'linea', nombre: 'Línea temporal', conRobo: true, ficha,
  explicacion: 'Ordenad cinco hechos del más antiguo al más reciente. Se combina el orden de todo el equipo.',
  iniciar(j) {
    repartirHechos(j, j.S.ataque.equipo);
    j.ir('linea');
  },
  robar(j) { Object.assign(j.S.linea, { equipo: rival(j.S.ataque.equipo), ordenes: {} }); j.ir('roboLinea'); },
  fases: {
    linea: {
      participan, hecho, acciones, otra,
      fin(j) { const r = resolver(j); j.finAtaque(r.ok, r.detalle); },
      instruccion: (j, p) => (p?.equipo === j.S.linea.equipo ? 'Toca los hechos en orden, del más antiguo al más reciente.' : `${j.los(j.S.linea.equipo)} están ordenando la historia. Si fallan, os toca.`),
    },
    roboLinea: {
      participan, hecho, acciones, otra,
      fin(j) { const r = resolver(j); j.revelar(ficha(j)); j.finRobo(r.ok, r.detalle); },
      instruccion: (j, p) => (p?.equipo === j.S.linea.equipo ? '¡Podéis robar! Ordena los mismos hechos, del más antiguo al más reciente.' : `${j.los(j.S.linea.equipo)} intentan robar la casilla.`),
    },
  },
};
