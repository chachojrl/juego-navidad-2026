// Prueba 5: Pista a pista. Cinco pistas, de difícil a fácil; un intento por pista y persona.
import { EQUIPOS } from '../tablero.js';
import { FACTOR_PISTAS, aciertaTexto, porcentaje } from '../reglas.js';

function nuevaSerie(j) {
  const x = j.mazo.pista({ nivel: j.S.ataque.nivel, categoria: j.S.tablero[j.S.ataque.casilla].categoria });
  j.S.pista = { x, n: 1, intentos: {} };
}

export default {
  tipo: 'pistas', nombre: 'Pista a pista', conRobo: false,
  explicacion: 'Cinco pistas, de difícil a fácil. Un intento por pista. Cuantas menos hagan falta, más puntos.',
  iniciar(j) {
    nuevaSerie(j);
    j.ir('pista');
  },
  fases: {
    pista: {
      otra: nuevaSerie,
      participan: (j) => j.activos().map((p) => p.id), hecho: (j, id) => id in j.S.pista.intentos,
      acciones: {
        intentar(j, p, d) {
          const s = j.S.pista;
          if (p.id in s.intentos) return 'Solo hay un intento por pista. Espera a la siguiente.';
          if (d.paso === true) { s.intentos[p.id] = { ok: false, paso: true }; return undefined; }
          const t = j.ctx.limpiarTexto(d.texto, 50);
          if (!j.ctx.clave(t)) return 'Escribe tu respuesta o pulsa «Paso».';
          s.intentos[p.id] = { ok: aciertaTexto(t, [s.x.respuesta, ...s.x.aceptadas], j.ctx.clave), ms: j.ctx.transcurrido(), texto: t };
          return undefined;
        },
      },
      fin(j) {
        const s = j.S.pista; const f = FACTOR_PISTAS[s.n - 1]; const r = {};
        for (const e of EQUIPOS) {
          const buenos = j.deEquipo(s.intentos, e).filter(([, i]) => i.ok);
          const total = new Set([...j.conectados(e), ...buenos.map(([id]) => id)]).size;
          r[e] = { pct: porcentaje(buenos.length, total), ms: Math.min(Infinity, ...buenos.map(([, i]) => i.ms)) };
          for (const [id, i] of buenos) { const x = j.est(id); x.puntos += 70 * f; x.pistasOk++; x.aciertos++; x.respuestas++; x.ms += i.ms; }
        }
        const [a, b] = EQUIPOS;
        if (!r[a].pct && !r[b].pct) {
          if (s.n < 5) { s.n++; s.intentos = {}; j.ir('pista'); return; }
          j.revelar({ tipo: 'pistas', respuesta: s.x.respuesta, clase: s.x.tipo, usadas: 5, explicacion: s.x.explicacion });
          j.cerrarCompeticion(null, 0); return;
        }
        const g = r[a].pct !== r[b].pct ? (r[a].pct > r[b].pct ? a : b) : r[a].ms !== r[b].ms ? (r[a].ms < r[b].ms ? a : b) : EQUIPOS[Math.floor(j.ctx.azar() * 2)];
        j.revelar({ tipo: 'pistas', respuesta: s.x.respuesta, clase: s.x.tipo, usadas: s.n, explicacion: s.x.explicacion, empate: r[a].pct === r[b].pct });
        j.cerrarCompeticion(g, f);
      },
      instruccion: (j) => `Pista ${j.S.pista.n} de 5: escribe qué es o pulsa «Paso». Un intento por pista.`,
    },
  },
};
