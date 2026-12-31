import { avatar } from '/js/avatares.js';
const COLORES = ['#d02c3c', '#2f8f62', '#2f6fd0', '#e08a1e', '#8a4fd0', '#1f9aa8', '#d0478f', '#7a8f1f', '#a8562f'];
export const colorDe = (n) => COLORES[Math.min(8, Math.floor(n / 10))];
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const juntar = (l) => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
export const caraDe = (e, id) => avatar((e.sala.jugadores.find((j) => j.id === id) || {}).avatar);
/** Lo que falta para que la bola termine de caer en la tele. El móvil espera lo mismo para no adelantarse. */
export const CAIDA = 2300;
export const cronica = (h) => `${h.linea.length ? `Línea: ${juntar(h.linea)}. ` : ''}${h.bingo.length ? `Bingo: ${juntar(h.bingo)}, con ${h.bolas} bolas.` : 'Nadie cantó bingo.'}`;
