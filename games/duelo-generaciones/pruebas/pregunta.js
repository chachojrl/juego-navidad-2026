// Prueba 1: Pregunta cruzada. Cada equipo responde sobre la generación contraria.
import { supera } from '../reglas.js';
import { rival } from '../tablero.js';

export default {
  tipo: 'pregunta', nombre: 'Pregunta cruzada', conRobo: true, ficha: (j) => j.fichaPregunta(),
  explicacion: 'Responded cada uno en vuestro móvil sobre el mundo de la otra generación. Basta con que acierte la mitad.',
  iniciar(j) {
    const { equipo, nivel, casilla } = j.S.ataque;
    j.S.q = j.nuevaPregunta(j.mazo.pregunta(rival(equipo), { nivel, categoria: j.S.tablero[casilla].categoria }), { equipo });
    j.ir('pregunta');
  },
  robar(j) {
    // Misma pregunta y sin revelar nada: los rivales sí vivieron esa época.
    j.S.q = { ...j.S.q, equipo: rival(j.S.ataque.equipo), respuestas: {}, ocultas: [] };
    j.ir('roboPregunta');
  },
  fases: {
    pregunta: {
      participan: (j) => j.conectados(j.S.q.equipo), acciones: ['responder', 'comodin'],
      fin(j) { const r = j.recuento(j.S.q.equipo); j.puntuarPregunta(); j.finAtaque(supera(r.ok, r.total), r); },
      instruccion: (j, p) => (p?.equipo === j.S.q.equipo ? 'Elige una respuesta. Tiene que acertar al menos la mitad del equipo.' : `Responde el equipo ${j.nombre(j.S.q.equipo)}. ¡No soples!`),
    },
    roboPregunta: {
      participan: (j) => j.conectados(j.S.q.equipo), acciones: ['responder', 'comodin'],
      fin(j) { const r = j.recuento(j.S.q.equipo); j.puntuarPregunta(); j.finRobo(supera(r.ok, r.total), r); },
      instruccion: (j, p) => (p?.equipo === j.S.q.equipo ? '¡Podéis robar! Responde a la misma pregunta.' : `${j.nombre(j.S.q.equipo)} intentan robar la casilla. Silencio…`),
    },
  },
};
