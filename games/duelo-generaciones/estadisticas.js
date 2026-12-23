/** Premios y una frase divertida por persona (cariñosa, nunca hiriente). */
export function premios(est, jugadores) {
  const l = jugadores.filter((p) => est[p.id]).map((p) => ({ ...p, e: est[p.id] }));
  const mejor = (lista, f) => lista.filter((x) => f(x) > -Infinity).sort((a, b) => f(b) - f(a))[0];
  const J = mejor(l, (x) => (x.e.puntos > 0 ? x.e.puntos : -Infinity));
  const minimo = l.some((x) => x.e.aciertos >= 3) ? 3 : 1;
  const R = mejor(l, (x) => (x.e.aciertos >= minimo ? -x.e.ms / x.e.aciertos : -Infinity));
  const M = mejor(l, (x) => (x.e.trolas > 0 ? x.e.trolas : -Infinity));
  const f = (x, dato) => x && { id: x.id, nombre: x.nombre, equipo: x.equipo, dato };
  return {
    jugador: f(J, `${Math.round(J?.e.puntos ?? 0)} puntos`) || null,
    rapido: f(R, `${((R?.e.ms ?? 0) / 1000 / (R?.e.aciertos || 1)).toLocaleString('es-ES', { maximumFractionDigits: 1 })} s de media al acertar`) || null,
    mentiroso: f(M, M?.e.enganados === 1 ? 'coló una trola' : `coló sus trolas ${M?.e.enganados} veces`) || null,
  };
}

const veces = (n) => (n === 1 ? 'una vez' : `${n} veces`);
export function frases(est, jugadores) {
  const usadas = new Map(); const salida = {};
  for (const p of jugadores) {
    const e = est[p.id]; if (!e) continue;
    const pct = e.respuestas ? e.aciertos / e.respuestas : 0;
    const c = [];
    const si = (cond, peso, k, t) => { if (cond) c.push({ peso, k, t }); };
    si(e.enganados > 0, 80 + e.enganados, 'trola', `Sus definiciones inventadas engañaron ${veces(e.enganados)}. Ojo con sus excusas.`);
    si(e.duelosGanados > 0, 78, 'duelo', `Ganó ${e.duelosGanados === 1 ? 'un duelo' : `${e.duelosGanados} duelos`} sin despeinarse.`);
    si(e.pistasOk > 0, 76, 'pistas', `Resolvió ${e.pistasOk === 1 ? 'un misterio' : `${e.pistasOk} misterios`} con las pistas. Sherlock con pandereta.`);
    si(e.prediccionesOk >= 2, 74, 'adivino', `Acertó ${e.prediccionesOk} predicciones: que elija el décimo del año que viene.`);
    si(e.respuestas >= 4 && pct >= 0.8, 82, 'sabio', `Acertó el ${Math.round(pct * 100)} % de sus respuestas. Enciclopedia con patas.`);
    si(e.posiciones >= 4, 70, 'historia', `Colocó ${e.posiciones} hechos en su sitio exacto. Memoria de elefante.`);
    si(e.aciertos >= 2 && e.ms / e.aciertos < 5000, 72, 'rayo', `Contestó en ${(e.ms / e.aciertos / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} s de media: dedos más rápidos que el camarero.`);
    si(e.picadas > 0, 60, 'picada', `Se creyó ${e.picadas === 1 ? 'una trola' : `${e.picadas} trolas`} con toda su buena fe.`);
    si(e.cambios >= 3, 66, 'cambios', `Cambió su voto ${veces(e.cambios)}. Como al elegir turrón.`);
    si(e.escritas > 0, 50, 'autor', `Inventó ${e.escritas === 1 ? 'una definición' : `${e.escritas} definiciones`} que la RAE no piensa aceptar.`);
    si(e.respuestas >= 3 && pct < 0.4, 55, 'valiente', `Respondió ${veces(e.respuestas)} sin miedo al ridículo. Lo importante es participar.`);
    si(e.duelos > 0, 48, 'duelista', 'Se batió en duelo delante de toda la familia. Eso ya es ganar.');
    si(e.votos > 0, 40, 'voto', `Votó ${veces(e.votos)}: la democracia del salón está en deuda.`);
    si(e.aciertos > 0, 38, 'aciertos', `Aportó ${e.aciertos === 1 ? 'un acierto' : `${e.aciertos} aciertos`} al equipo.`);
    c.push({ peso: 0, k: 'nada', t: 'Puso el buen ambiente, que también puntúa.' });
    // Se penaliza repetir el mismo tipo de frase para que haya variedad.
    c.sort((a, b) => (b.peso - (usadas.get(b.k) || 0) * 15) - (a.peso - (usadas.get(a.k) || 0) * 15));
    usadas.set(c[0].k, (usadas.get(c[0].k) || 0) + 1);
    salida[p.id] = c[0].t;
  }
  return salida;
}
