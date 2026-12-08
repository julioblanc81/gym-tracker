import { numeric } from './model.js';
export function cardioSeconds(cardio) {
  return cardio.durationSeconds !== undefined ? cardio.durationSeconds : cardio.minutes === null ? null : Math.round(cardio.minutes * 60);
}
export function durationParts(total) {
  if (total === null) return { hours: '', minutes: '', seconds: '' };
  return { hours: Math.floor(total / 3600), minutes: Math.floor(total % 3600 / 60), seconds: total % 60 };
}
export function durationFromParts({ hours, minutes, seconds }) {
  if ([hours, minutes, seconds].every(x => x === '' || x === null)) return null;
  const h = numeric(hours, 24) ?? 0, m = numeric(minutes, 59) ?? 0, s = numeric(seconds, 59) ?? 0;
  if (![h, m, s].every(Number.isInteger)) throw new Error('Ingresá horas, minutos y segundos enteros.');
  const total = h * 3600 + m * 60 + s;
  if (total > 86400) throw new Error('Revisá la duración ingresada.');
  return total;
}
export function setCardioDuration(cardio, total) {
  if (total !== null && (!Number.isInteger(total) || total < 0 || total > 86400)) throw new Error('La duración no es válida.');
  cardio.durationSeconds = total;
  cardio.minutes = total === null ? null : total / 60;
  if (!(total > 0)) cardio.done = false;
}
export function formatDuration(cardio) {
  const total = cardioSeconds(cardio);
  if (total === null) return 'Sin duración registrada';
  const parts = durationParts(total);
  return [parts.hours, parts.minutes, parts.seconds].map(x => String(x).padStart(2, '0')).join(':');
}
