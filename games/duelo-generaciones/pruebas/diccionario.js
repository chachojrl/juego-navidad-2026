// Prueba 2: Diccionario trampa. Los rivales inventan definiciones y el atacante busca la verdadera.
import { rival, barajar } from '../tablero.js';
import { masVotada, vestirDefinicion } from '../reglas.js';

const MAX_TROLAS = 4, MIN_TROLAS = 3;

export function montarOpciones(real, trolas, reserva, azar, clave) {
  const grupos = new Map();
  for (const { autor, texto } of trolas) {
    const k = clave(texto);
    if (!k || k === clave(real)) continue;
    if (grupos.has(k)) grupos.get(k).autores.push(autor); else grupos.set(k, { texto: vestirDefinicion(texto), autores: [autor] });
  }
  const falsas = barajar([...grupos.values()], azar).slice(0, MAX_TROLAS);
  for (const r of barajar(reserva, azar)) {
    if (falsas.length >= MIN_TROLAS) break;
    if (!falsas.some((f) => clave(f.texto) === clave(r))) falsas.push({ texto: vestirDefinicion(r), autores: [] });
  }
  return barajar([{ texto: vestirDefinicion(real), autores: [], real: true }, ...falsas], azar);
}

function preguntar(j, palabra, equipo, trolas) {
  const ops = montarOpciones(palabra.definicion, trolas, palabra.falsas, j.ctx.azar, j.ctx.clave);
  j.S.q = {
    id: palabra.id, texto: `¿Qué significa «${palabra.palabra}»?`, palabra: palabra.palabra, opciones: ops.map((o) => o.texto),
    correcta: ops.findIndex((o) => o.real), autores: ops.map((o) => o.autores), explicacion: palabra.explicacion,
    categoria: palabra.categoria, generacion: palabra.generacion, nivel: palabra.dificultad, equipo, ids: null, respuestas: {}, ocultas: [], revelada: false,
  };
}

function nuevaPalabraRobo(j) {
  const a = j.S.ataque;
  preguntar(j, j.mazo.palabra(a.equipo, { nivel: a.nivel }), rival(a.equipo), []);
}

/** El equipo responde con su opción más votada. También reparte los puntos de mentirosos. */
function resolver(j) {
  const q = j.S.q; const votos = j.deEquipo(q.respuestas, q.equipo);
  const elegida = masVotada(votos.map(([, r]) => r.op), (l) => l[Math.floor(j.ctx.azar() * l.length)]);
  for (const [id, r] of votos) {
    const e = j.est(id); e.respuestas++;
    if (r.op === q.correcta) { e.aciertos++; e.ms += r.ms; e.puntos += 75; continue; }
    e.picadas++;
    for (const autor of q.autores[r.op]) { const a = j.est(autor); a.enganados++; a.trolas += 100 / votos.length; a.puntos += 100 / votos.length; }
  }
  j.revelar({ ...j.fichaPregunta(), elegida, autores: q.autores.map((l) => l.map((id) => j.ctx.jugador(id)?.nombre).filter(Boolean)) });
  return { ok: elegida === q.correcta, detalle: { elegida } };
}

export default {
  tipo: 'diccionario', nombre: 'Diccionario trampa', conRobo: true,
  explicacion: 'Los rivales inventan definiciones falsas de una palabra suya. Encontrad la verdadera.',
  iniciar(j) {
    const r = rival(j.S.ataque.equipo);
    j.S.dicc = { palabra: j.mazo.palabra(r, { nivel: j.S.ataque.nivel, categoria: j.S.tablero[j.S.ataque.casilla].categoria }), escritores: r, textos: {} };
    j.ir('diccEscribir');
  },
  robar(j) {
    // Los rivales ya conocían la palabra, así que roban con una nueva de la otra generación.
    nuevaPalabraRobo(j);
    j.ir('roboDiccionario');
  },
  fases: {
    diccEscribir: {
      otra(j) {
        const d = j.S.dicc; for (const id of Object.keys(d.textos)) j.est(id).escritas--;
        Object.assign(d, { palabra: j.mazo.palabra(d.escritores, { nivel: d.palabra.dificultad, categoria: d.palabra.categoria }), textos: {} });
      },
      participan: (j) => j.conectados(j.S.dicc.escritores), hecho: (j, id) => id in j.S.dicc.textos,
      acciones: {
        escribir(j, p, d) {
          if (p.equipo !== j.S.dicc.escritores) return 'Ahora escribe el otro equipo.';
          if (p.id in j.S.dicc.textos) return 'Ya has enviado tu definición.';
          const t = j.ctx.limpiarTexto(d.texto, 110); const k = j.ctx.clave(t);
          if (k.length < 4) return 'Escribe una definición un poco más larga.';
          if (k === j.ctx.clave(j.S.dicc.palabra.definicion)) return '¡Esa es la verdadera! Invéntate otra.';
          j.S.dicc.textos[p.id] = t; j.est(p.id).escritas++;
        },
      },
      fin(j) {
        const d = j.S.dicc; const trolas = j.deEquipo(d.textos, d.escritores).map(([autor, texto]) => ({ autor, texto }));
        preguntar(j, d.palabra, rival(d.escritores), trolas);
        j.ir('diccAdivinar');
      },
      instruccion: (j, p) => (p?.equipo === j.S.dicc.escritores ? 'Inventa una definición falsa pero creíble para engañar al otro equipo.' : `${j.los(j.S.dicc.escritores)} están inventando definiciones falsas. Id pensando qué puede significar.`),
    },
    diccAdivinar: {
      participan: (j) => j.conectados(j.S.q.equipo), acciones: ['responder', 'comodin'],
      fin(j) { const r = resolver(j); j.finAtaque(r.ok, null); },
      instruccion: (j, p) => (p?.equipo === j.S.q.equipo ? 'Busca la definición verdadera. Cuenta la opción más votada del equipo.' : 'Poned cara de póker: están buscando la definición verdadera.'),
    },
    roboDiccionario: {
      otra: nuevaPalabraRobo,
      participan: (j) => j.conectados(j.S.q.equipo), acciones: ['responder', 'comodin'],
      fin(j) { const r = resolver(j); j.finRobo(r.ok, null); },
      instruccion: (j, p) => (p?.equipo === j.S.q.equipo ? '¡Podéis robar! Encontrad el significado de esta otra palabra.' : `${j.los(j.S.q.equipo)} intentan robar con otra palabra.`),
    },
  },
};
