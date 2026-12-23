// Prueba 4: Duelo 1 contra 1, al mejor de tres preguntas. Los demás apuestan por un ganador.
import { EQUIPOS, barajar } from '../tablero.js';
import { masVotada } from '../reglas.js';

/** Le toca a quien menos veces haya representado a su equipo. */
export function elegirRepresentante(candidatos, veces, azar) {
  if (!candidatos.length) return null;
  const min = Math.min(...candidatos.map((c) => veces[c.id] || 0));
  return barajar(candidatos.filter((c) => (veces[c.id] || 0) === min), azar)[0].id;
}
/** Más aciertos; si empatan, menos tiempo. Sin aciertos no gana nadie. */
export function ganadorDuelo(aciertos, tiempos, azar) {
  const [a, b] = EQUIPOS;
  if (aciertos[a] !== aciertos[b]) return aciertos[a] > aciertos[b] ? a : b;
  if (!aciertos[a]) return null;
  if (tiempos[a] !== tiempos[b]) return tiempos[a] < tiempos[b] ? a : b;
  return azar() < 0.5 ? a : b;
}

function siguiente(j) {
  const d = j.S.duelo;
  const p = j.mazo.pregunta(d.orden[d.ronda], { nivel: j.S.ataque.nivel });
  j.S.q = j.nuevaPregunta(p, { ids: EQUIPOS.map((e) => d.reps[e]).filter(Boolean) });
  j.ir('dueloPregunta');
}
const publico = (j) => { const r = Object.values(j.S.duelo.reps); return j.activos().filter((p) => !r.includes(p.id)); };

export default {
  tipo: 'duelo', nombre: 'Duelo 1 contra 1', conRobo: false,
  explicacion: 'Un representante por equipo, tres preguntas. Quien gana se lleva la casilla. El resto predice.',
  iniciar(j) {
    const S = j.S; const reps = {};
    for (const e of EQUIPOS) {
      const c = j.conectados(e);
      reps[e] = elegirRepresentante(c.length ? c : j.miembros(e), S.representantes, j.ctx.azar);
      if (reps[e]) { S.representantes[reps[e]] = (S.representantes[reps[e]] || 0) + 1; j.est(reps[e]).duelos++; }
    }
    const extra = EQUIPOS[Math.floor(j.ctx.azar() * 2)];
    S.duelo = { reps, ronda: 0, aciertos: { jovenes: 0, mayores: 0 }, tiempos: { jovenes: 0, mayores: 0 }, orden: [...barajar(EQUIPOS, j.ctx.azar), extra], predicciones: {} };
    if (publico(j).length) j.ir('dueloPrediccion'); else siguiente(j);
  },
  fases: {
    dueloPrediccion: {
      participan: (j) => publico(j).map((p) => p.id), hecho: (j, id) => id in j.S.votos,
      acciones: {
        votar(j, p, d) {
          if (Object.values(j.S.duelo.reps).includes(p.id)) return 'Tú estás en el duelo: concéntrate.';
          if (!EQUIPOS.includes(d.valor)) return 'Elige a uno de los dos.';
          j.S.votos[p.id] = d.valor;
        },
      },
      fin(j) { j.S.duelo.predicciones = { ...j.S.votos }; siguiente(j); },
      instruccion: (j, p) => (p && Object.values(j.S.duelo.reps).includes(p.id) ? 'Te toca representar a tu equipo. Prepárate: tres preguntas.' : '¿Quién ganará el duelo? Acertar te da 50 puntos personales.'),
    },
    dueloPregunta: {
      participan: (j) => j.S.q.ids.filter((id) => j.ctx.jugador(id)?.conectado), acciones: ['responder'],
      fin(j) {
        const d = j.S.duelo; const total = j.duracion('dueloPregunta');
        for (const e of EQUIPOS) {
          const r = j.S.q.respuestas[d.reps[e]]; const ok = r?.op === j.S.q.correcta;
          if (ok) d.aciertos[e]++;
          d.tiempos[e] += ok ? r.ms : total;
        }
        j.puntuarPregunta(); j.S.q.revelada = true; d.ronda++;
        j.ir('dueloFin');
      },
      instruccion: (j, p) => (p && j.S.q.ids.includes(p.id) ? '¡Responde! Si empatáis, gana el más rápido.' : `Pregunta ${j.S.duelo.ronda + 1} de 3. ${p && j.S.duelo.reps[p.equipo] ? `Juega ${j.nombresDuelo()[p.equipo]} por vuestro equipo.` : 'Solo responden los duelistas.'}`),
    },
    dueloFin: {
      fin(j) {
        const d = j.S.duelo; const { jovenes: a, mayores: b } = d.aciertos;
        if (d.ronda < 3 && Math.abs(a - b) <= 3 - d.ronda) return siguiente(j);
        const g = ganadorDuelo(d.aciertos, d.tiempos, j.ctx.azar);
        for (const [id, v] of Object.entries(d.predicciones)) { const e = j.est(id); e.predicciones++; if (v === g) { e.prediccionesOk++; e.puntos += 50; } }
        if (g) { const e = j.est(d.reps[g]); e.duelosGanados++; e.puntos += 100; }
        d.ganador = g;
        j.revelar({ tipo: 'duelo', aciertos: d.aciertos, nombres: j.nombresDuelo(), porTiempo: !!g && a === b, prediccion: masVotada(Object.values(d.predicciones), () => null) });
        j.cerrarCompeticion(g, 1);
      },
      instruccion: () => 'Mirad la respuesta correcta. Sigue el duelo.',
    },
  },
};
