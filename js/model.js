import { createDefaults, SCHEMA_VERSION } from './defaults.js';
import { alternativeDefinitions, ILLUSTRATIONS } from './catalog.js';
import { validImageRef, validImageData } from './media.js';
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
      const snapshot = snapshotVariant(state, entry);
      return { ...snapshot, sets: Array.from({ length: entry.sets }, (_, i) => suggestedSet(state, snapshot, i)),
        alternatives: (entry.alternatives ?? []).map(alt => snapshotVariant(state, alt)) };
    }), effort: null, notes: ''
  };
  return state.activeSession;
}
function snapshotVariant(state, entry) {
  const definition = state.exercises[entry.exerciseId];
  return { ...clone(definition), plannedTarget: entry.target, targetNote: entry.targetNote,
    plannedSets: entry.sets, plannedWeight: entry.weight ?? null,
    suggested: state.lastValues[definition.id]?.measurement === definition.measurement };
}
function suggestedSet(state, variant, index, performed = false) {
  const last = state.lastValues[variant.id];
  const lastSet = last?.measurement === variant.measurement ? last.sets[index] ?? last.sets.at(-1) : null;
  const set = { weight: lastSet ? lastSet.weight : variant.plannedWeight ?? null,
    value: lastSet?.value ?? variant.plannedTarget, done: false };
  if (performed) { set.performed = clone(variant); set.suggested = Boolean(lastSet); }
  return set;
}
export function performedExercise(planned, set) { return set.performed ?? planned; }
export function substituteExercise(state, exerciseIndex, alternativeId, setIndex = null, allowCompleted = false) {
  const exercise = state.activeSession?.exercises[exerciseIndex];
  if (!exercise) throw new Error('No se encontró el ejercicio de esta sesión.');
  const primary = alternativeId === exercise.id;
  let variant = primary ? exercise : (exercise.alternatives ?? []).find(e => e.id === alternativeId);
  // Any catalog exercise can stand in when none of the planned alternatives is available (busy machine).
  const adHoc = !variant && Object.hasOwn(state.exercises, alternativeId);
  if (adHoc) {
    if ((exercise.alternatives ?? []).length >= 20) throw new Error('Este ejercicio ya tiene 20 alternativas en la sesión.');
    variant = catalogVariant(state, exercise, alternativeId);
  }
  if (!variant) throw new Error('El ejercicio elegido no está en el catálogo.');
  const makeSet = i => suggestedSet(state, variant, i, !primary);
  if (setIndex !== null) {
    const set = exercise.sets[setIndex];
    if (!set) throw new Error('No se encontró la serie.');
    if (set.done && !allowCompleted) throw new Error('Confirmá el cambio de una serie ya completada.');
    exercise.sets[setIndex] = makeSet(setIndex);
  } else if (exercise.sets.every(s => !s.done)) {
    exercise.sets = Array.from({ length: variant.plannedSets ?? exercise.sets.length }, (_, i) => makeSet(i));
  } else {
    // Keep every completed set, including its original values and exercise snapshot.
    if (exercise.sets.every(s => s.done)) throw new Error('Todas las series están completas. Elegí una serie para corregirla.');
    exercise.sets = exercise.sets.map((set, i) => set.done ? set : makeSet(i));
  }
  if (adHoc) (exercise.alternatives ??= []).push(variant);
  return exercise;
}
function catalogVariant(state, exercise, exerciseId) {
  const definition = state.exercises[exerciseId];
  const sameUnit = definition.measurement === exercise.measurement;
  const variant = snapshotVariant(state, { exerciseId, sets: exercise.sets.length,
    target: sameUnit ? exercise.plannedTarget : definition.measurement === 'seconds' ? 30 : 12,
    targetNote: 'Elegido durante la sesión · ajustable', weight: null });
  variant.addedDuringSession = true;
  return variant;
}
/** Exercises of the catalog that can replace a session exercise but were not planned as its alternatives. */
export function catalogChoices(state, exerciseIndex) {
  const exercise = state.activeSession?.exercises[exerciseIndex];
  if (!exercise) return [];
  const taken = new Set([exercise.id, ...(exercise.alternatives ?? []).map(a => a.id)]);
  return Object.values(state.exercises).filter(e => !taken.has(e.id)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
/** In a circuit each set of an exercise is one round, so label it as such. */
export function setLabel(session, exercise, index) {
  return exercise.sets.length === session.rounds ? `Vuelta ${index + 1}` : `Serie ${index + 1}`;
}
/** Routines (other than the one being edited) that use an exercise as main exercise or alternative. */
export function routinesUsing(state, exerciseId, exceptRoutineId = null) {
  return state.routines.filter(r => r.id !== exceptRoutineId && r.entries.some(e => e.exerciseId === exerciseId || (e.alternatives ?? []).some(a => a.exerciseId === exerciseId)));
}
export function restartSessionSnapshot(session, now = new Date()) {
  const fresh = clone(session);
  Object.assign(fresh, { id: uid(), startedAt: now.toISOString(), finishedAt: null, date: localDate(now), notes: '', effort: null });
  const seconds = Math.round(fresh.cardio.plannedMinutes * 60);
  Object.assign(fresh.cardio, { minutes: seconds / 60, durationSeconds: seconds, calories: null, distanceKm: null, done: false });
  fresh.exercises.forEach(e => { if (e.alternatives) e.alternatives = e.alternatives.filter(a => !a.addedDuringSession); e.sets = Array.from({ length: e.plannedSets ?? e.sets.length }, () => ({ done: false, weight: null, value: e.plannedTarget })); });
  return fresh;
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
  const groups = new Map();
  for (const exercise of session.exercises) for (const set of exercise.sets.filter(s => s.done)) {
    const actual = performedExercise(exercise, set), key = `${actual.id}/${actual.measurement}`;
    if (!groups.has(key)) groups.set(key, { id: actual.id, measurement: actual.measurement, sets: [], date: session.date });
    groups.get(key).sets.push({ weight: set.weight, value: set.value });
  }
  for (const { id, ...values } of groups.values()) state.lastValues[id] = values;
  state.activeSession = null;
  return session;
}
export function saveRoutine(state, routine, definitions, images = {}) {
  if (!routine.name.trim()) throw new Error('La rutina necesita un nombre.');
  if (!routine.entries.length) throw new Error('Agregá al menos un ejercicio.');
  const candidate = clone(state);
  for (const [key, data] of Object.entries(images)) {
    if (Object.hasOwn(candidate.images, key) && candidate.images[key] !== data) throw new Error('Las imágenes guardadas no se pueden sobrescribir: agregá una nueva.');
    candidate.images[key] = data;
  }
  for (const definition of definitions) candidate.exercises[definition.id] = clone(definition);
  const index = candidate.routines.findIndex(r => r.id === routine.id);
  if (index < 0) candidate.routines.push(clone(routine));
  else candidate.routines[index] = clone(routine);
  validateState(candidate);
  state.exercises = candidate.exercises;
  state.routines = candidate.routines;
  state.images = candidate.images;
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
function definition(e, images) {
  assert(plain(e) && id(e.id) && text(e.name, 120) && e.name.trim().length > 0 && ['reps', 'seconds'].includes(e.measurement));
  for (const key of ['muscles', 'equipment', 'start', 'movement', 'tips', 'mistakes']) assert(text(e[key]));
  assert(validImageRef(e.image, images));
}
function cardio(c, session = false) {
  assert(plain(c) && text(c.name, 120) && c.name.trim() && text(c.note) && (session ? c.minutes === null || num(c.minutes, 1440) : num(c.minutes, 1440)));
  if (session) assert(num(c.plannedMinutes, 1440) && typeof c.done === 'boolean' && (!c.done || c.minutes > 0));
  if (c.durationSeconds !== undefined) assert(c.durationSeconds === null ? c.minutes === null : Number.isInteger(c.durationSeconds) && num(c.durationSeconds, 86400) && Math.abs(c.minutes * 60 - c.durationSeconds) < .00001);
  for (const key of ['calories', 'distanceKm']) if (c[key] !== undefined) assert(c[key] === null || num(c[key], key === 'calories' ? 100000 : 10000));
}
function variant(e, images) {
  definition(e, images);
  assert(num(e.plannedTarget) && e.plannedTarget > 0 && text(e.targetNote, 200) && typeof e.suggested === 'boolean');
  if (e.plannedSets !== undefined) assert(count(e.plannedSets));
  if (e.plannedWeight !== undefined) assert(e.plannedWeight === null || num(e.plannedWeight));
  if (e.addedDuringSession !== undefined) assert(e.addedDuringSession === true);
}
function session(s, finished, images) {
  assert(plain(s) && id(s.id) && id(s.routineId) && text(s.name, 120) && s.name.trim() && text(s.subtitle, 200));
  assert(count(s.rounds) && date(s.date) && timestamp(s.startedAt) && (finished ? timestamp(s.finishedAt) : s.finishedAt === null));
  assert(s.effort === null || count(s.effort, 10));
  assert(text(s.notes, 5000) && Array.isArray(s.exercises) && count(s.exercises.length, 100));
  assert(unique(s.exercises.map(e => e.id)));
  cardio(s.cardio, true);
  for (const e of s.exercises) {
    definition(e, images);
    assert(num(e.plannedTarget) && text(e.targetNote, 200) && typeof e.suggested === 'boolean' && Array.isArray(e.sets) && count(e.sets.length));
    if (e.plannedSets !== undefined) assert(count(e.plannedSets));
    if (e.plannedWeight !== undefined) assert(e.plannedWeight === null || num(e.plannedWeight));
    if (e.alternatives !== undefined) {
      assert(Array.isArray(e.alternatives) && e.alternatives.length <= 20 && unique(e.alternatives.map(a => a.id)));
      e.alternatives.forEach(a => { variant(a, images); assert(a.id !== e.id); });
    }
    for (const set of e.sets) {
      assert(plain(set) && (set.weight === null || num(set.weight)) && (set.value === null || num(set.value)) && typeof set.done === 'boolean' && (!set.done || set.value > 0));
      if (set.performed !== undefined) { variant(set.performed, images); assert((e.alternatives ?? []).some(a => a.id === set.performed.id)); }
      if (set.suggested !== undefined) assert(typeof set.suggested === 'boolean');
    }
  }
}
function parameters(entry, exercises) {
  assert(plain(entry) && id(entry.exerciseId) && Object.hasOwn(exercises, entry.exerciseId) && count(entry.sets) && num(entry.target) && entry.target > 0 && text(entry.targetNote, 200));
  if (entry.weight !== undefined) assert(entry.weight === null || num(entry.weight));
}
export function validateState(state, expectedVersion = SCHEMA_VERSION) {
  assert(plain(state));
  assert(state.schemaVersion === expectedVersion, 'La versión del respaldo no es compatible con esta aplicación.');
  // Reject dangerous keys at any depth before merging any imported objects.
  assert(!/"(?:__proto__|prototype|constructor)"\s*:/.test(JSON.stringify(state)));
  assert(plain(state.settings) && (state.settings.lastRoutineId === null || id(state.settings.lastRoutineId)) && (state.settings.lastBackupAt === null || timestamp(state.settings.lastBackupAt)));
  const images = state.images ?? {};
  assert((expectedVersion === 1 || state.images !== undefined) && plain(images) && Object.keys(images).length <= 1000);
  for (const [key, data] of Object.entries(images)) assert(id(key) && validImageData(data));
  assert(plain(state.exercises) && Object.keys(state.exercises).length <= 1000);
  for (const [key, e] of Object.entries(state.exercises)) { definition(e, images); assert(id(key) && key === e.id); }
  assert(Array.isArray(state.routines) && count(state.routines.length, 100) && unique(state.routines.map(r => r.id)));
  for (const r of state.routines) {
    assert(plain(r) && id(r.id) && text(r.name, 120) && r.name.trim() && text(r.subtitle, 200) && count(r.rounds));
    cardio(r.cardio);
    assert(Array.isArray(r.entries) && count(r.entries.length, 100) && unique(r.entries.map(e => e.exerciseId)));
    for (const e of r.entries) {
      parameters(e, state.exercises);
      if (e.alternatives !== undefined) {
        assert(Array.isArray(e.alternatives) && e.alternatives.length <= 20 && unique(e.alternatives.map(a => a.exerciseId)));
        e.alternatives.forEach(a => { parameters(a, state.exercises); assert(a.exerciseId !== e.exerciseId); });
      }
    }
  }
  assert(Array.isArray(state.sessions) && state.sessions.length <= 20000 && unique(state.sessions.map(s => s.id)));
  state.sessions.forEach(s => session(s, true, images));
  assert(state.activeSession === null || plain(state.activeSession));
  if (state.activeSession) { session(state.activeSession, false, images); assert(!state.sessions.some(s => s.id === state.activeSession.id)); }
  assert(plain(state.lastValues) && Object.keys(state.lastValues).length <= 1000);
  for (const [key, value] of Object.entries(state.lastValues)) {
    assert(id(key) && plain(value) && ['reps', 'seconds'].includes(value.measurement) && date(value.date) && Array.isArray(value.sets) && count(value.sets.length));
    value.sets.forEach(s => assert(plain(s) && (s.weight === null || num(s.weight)) && num(s.value) && s.value > 0));
  }
  return state;
}
export function migrateState(raw) {
  const state = clone(raw);
  if (state.schemaVersion === 1) {
    validateState(state, 1); // Validate before transforming; never reconstruct historical sessions.
    state.schemaVersion = SCHEMA_VERSION;
    state.images ??= {};
    for (const e of Object.values(state.exercises)) e.image ??= `builtin:${Object.hasOwn(ILLUSTRATIONS, e.id) ? e.id : 'generic'}`;
    for (const [key, e] of Object.entries(alternativeDefinitions())) if (!Object.hasOwn(state.exercises, key) && Object.keys(state.exercises).length < 1000) state.exercises[key] = e;
    // Existing custom routines, historical snapshots and pending sessions are kept byte-for-byte.
  }
  return validateState(state);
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
