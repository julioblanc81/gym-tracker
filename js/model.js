import { createDefaults, SCHEMA_VERSION } from './defaults.js';
export const clone = value => JSON.parse(JSON.stringify(value));
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function localDate(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function numeric(value, max = 10000) {
  if (value === '' || value === null) return null;
  const n = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > max) throw new Error(`Ingresá un número entre 0 y ${max}.`);
  return n;
}
export function startSession(state, routineId, now = new Date()) {
  if (state.activeSession) throw new Error('Ya hay una sesión pendiente.');
  const routine = state.routines.find(r => r.id === routineId);
  if (!routine) throw new Error('No se encontró la rutina.');
  state.settings.lastRoutineId = routineId;
  state.activeSession = {
    id: uid(), routineId, name: routine.name, subtitle: routine.subtitle, rounds: routine.rounds,
    startedAt: now.toISOString(), date: localDate(now), finishedAt: null,
    cardio: { ...clone(routine.cardio), plannedMinutes: routine.cardio.minutes, minutes: routine.cardio.minutes, done: false },
    exercises: routine.entries.map(entry => {
      const definition = state.exercises[entry.exerciseId];
      const last = state.lastValues[entry.exerciseId];
      return { ...clone(definition), plannedTarget: entry.target, targetNote: entry.targetNote,
        sets: Array.from({ length: entry.sets }, (_, i) => ({
          weight: last?.measurement === definition.measurement ? (last.sets[i]?.weight ?? last.sets.at(-1)?.weight ?? null) : null,
          value: last?.measurement === definition.measurement ? (last.sets[i]?.value ?? last.sets.at(-1)?.value ?? entry.target) : entry.target,
          done: false
        })), suggested: Boolean(last?.measurement === definition.measurement)
      };
    }), effort: null, notes: ''
  };
  return state.activeSession;
}
export function progress(session) {
  const completed = session.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, session.cardio.done ? 1 : 0);
  const total = session.exercises.reduce((n, e) => n + e.sets.length, 1);
  return { completed, total, percent: Math.round(completed / total * 100) };
}
export function setCompleted(set, done) {
  if (done && (set.value === null || set.value <= 0)) throw new Error('Registrá repeticiones o segundos antes de completar la serie.');
  set.done = done;
}
export function completeRound(session, index) {
  const sets = session.exercises.map(e => e.sets[index]).filter(Boolean);
  if (sets.some(s => s.value === null || s.value <= 0)) throw new Error('Completá los valores de esta vuelta antes de marcarla.');
  const done = !sets.every(s => s.done);
  sets.forEach(s => { s.done = done; });
}
export function finishSession(state, now = new Date()) {
  if (!state.activeSession) throw new Error('No hay una sesión en curso.');
  const session = clone(state.activeSession);
  if (!session.cardio.done && !session.exercises.some(e => e.sets.some(s => s.done))) throw new Error('Marcá al menos una actividad realizada antes de guardar.');
  session.finishedAt = now.toISOString();
  state.sessions.unshift(session);
  // Only actually completed sets become editable suggestions for future sessions.
  for (const exercise of session.exercises) {
    const sets = exercise.sets.filter(s => s.done).map(({ weight, value }) => ({ weight, value }));
    if (sets.length) state.lastValues[exercise.id] = { measurement: exercise.measurement, sets, date: session.date };
  }
  state.activeSession = null;
  return session;
}
export function saveRoutine(state, routine, definitions) {
  if (!routine.name.trim()) throw new Error('La rutina necesita un nombre.');
  if (!routine.entries.length) throw new Error('Agregá al menos un ejercicio.');
  const candidate = clone(state);
  for (const definition of definitions) candidate.exercises[definition.id] = clone(definition);
  const index = candidate.routines.findIndex(r => r.id === routine.id);
  if (index < 0) candidate.routines.push(clone(routine));
  else candidate.routines[index] = clone(routine);
  validateState(candidate);
  state.exercises = candidate.exercises;
  state.routines = candidate.routines;
}

function assert(ok, message = 'El respaldo contiene datos no válidos.') { if (!ok) throw new Error(message); }
function plain(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function text(value, max = 2000) { return typeof value === 'string' && value.length <= max; }
function id(value) { return text(value, 100) && /^[a-zA-Z0-9_-]+$/.test(value) && !['__proto__', 'prototype', 'constructor'].includes(value); }
function num(value, max = 10000) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max; }
function count(value, max = 20) { return Number.isInteger(value) && value >= 1 && value <= max; }
function date(value) { return text(value, 10) && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value; }
function timestamp(value) { return text(value, 40) && Number.isFinite(Date.parse(value)); }
function unique(values) { return new Set(values).size === values.length; }
function definition(e) {
  assert(plain(e) && id(e.id) && text(e.name, 120) && e.name.trim().length > 0 && ['reps', 'seconds'].includes(e.measurement));
  for (const key of ['muscles', 'equipment', 'start', 'movement', 'tips', 'mistakes']) assert(text(e[key]));
}
function cardio(c, session = false) {
  assert(plain(c) && text(c.name, 120) && c.name.trim() && text(c.note) && (session ? c.minutes === null || num(c.minutes, 1440) : num(c.minutes, 1440)));
  if (session) assert(num(c.plannedMinutes, 1440) && typeof c.done === 'boolean' && (!c.done || c.minutes > 0));
}
function session(s, finished) {
  assert(plain(s) && id(s.id) && id(s.routineId) && text(s.name, 120) && s.name.trim() && text(s.subtitle, 200));
  assert(count(s.rounds) && date(s.date) && timestamp(s.startedAt) && (finished ? timestamp(s.finishedAt) : s.finishedAt === null));
  assert(s.effort === null || count(s.effort, 10));
  assert(text(s.notes, 5000) && Array.isArray(s.exercises) && count(s.exercises.length, 100));
  assert(unique(s.exercises.map(e => e.id)));
  cardio(s.cardio, true);
  for (const e of s.exercises) {
    definition(e);
    assert(num(e.plannedTarget) && text(e.targetNote, 200) && typeof e.suggested === 'boolean' && Array.isArray(e.sets) && count(e.sets.length));
    for (const set of e.sets) assert(plain(set) && (set.weight === null || num(set.weight)) && (set.value === null || num(set.value)) && typeof set.done === 'boolean' && (!set.done || set.value > 0));
  }
}
export function validateState(state) {
  assert(plain(state));
  assert(state.schemaVersion === SCHEMA_VERSION, 'La versión del respaldo no es compatible con esta aplicación.');
  // Reject dangerous keys at any depth before merging any imported objects.
  assert(!/"(?:__proto__|prototype|constructor)"\s*:/.test(JSON.stringify(state)));
  assert(plain(state.settings) && (state.settings.lastRoutineId === null || id(state.settings.lastRoutineId)) && (state.settings.lastBackupAt === null || timestamp(state.settings.lastBackupAt)));
  assert(plain(state.exercises) && Object.keys(state.exercises).length <= 1000);
  for (const [key, e] of Object.entries(state.exercises)) { definition(e); assert(id(key) && key === e.id); }
  assert(Array.isArray(state.routines) && count(state.routines.length, 100) && unique(state.routines.map(r => r.id)));
  for (const r of state.routines) {
    assert(plain(r) && id(r.id) && text(r.name, 120) && r.name.trim() && text(r.subtitle, 200) && count(r.rounds));
    cardio(r.cardio);
    assert(Array.isArray(r.entries) && count(r.entries.length, 100) && unique(r.entries.map(e => e.exerciseId)));
    for (const e of r.entries) assert(plain(e) && id(e.exerciseId) && Object.hasOwn(state.exercises, e.exerciseId) && count(e.sets) && num(e.target) && e.target > 0 && text(e.targetNote, 200));
  }
  assert(Array.isArray(state.sessions) && state.sessions.length <= 20000 && unique(state.sessions.map(s => s.id)));
  state.sessions.forEach(s => session(s, true));
  assert(state.activeSession === null || plain(state.activeSession));
  if (state.activeSession) { session(state.activeSession, false); assert(!state.sessions.some(s => s.id === state.activeSession.id)); }
  assert(plain(state.lastValues) && Object.keys(state.lastValues).length <= 1000);
  for (const [key, value] of Object.entries(state.lastValues)) {
    assert(id(key) && plain(value) && ['reps', 'seconds'].includes(value.measurement) && date(value.date) && Array.isArray(value.sets) && count(value.sets.length));
    value.sets.forEach(s => assert(plain(s) && (s.weight === null || num(s.weight)) && num(s.value) && s.value > 0));
  }
  return state;
}
export function migrateState(raw) {
  // v1 is the first schema. Future migrations go here; never reset unknown versions.
  return validateState(clone(raw));
}
export const BACKUP_REMINDER_DAYS = 14;
// Reminder is a pure function so it can be tested; it only reads state.
export function backupStatus(state, now = new Date()) {
  const last = state.settings.lastBackupAt ? Date.parse(state.settings.lastBackupAt) : null;
  const pending = state.sessions.filter(s => last === null || Date.parse(s.finishedAt) > last).length;
  const days = last === null ? null : Math.floor((now.getTime() - last) / 86400000);
  return { days, pending, due: pending > 0 && (last === null || days >= BACKUP_REMINDER_DAYS) };
}
export function initialState() { return createDefaults(); }
