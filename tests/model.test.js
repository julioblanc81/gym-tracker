import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, startSession, finishSession, progress, completeRound, setCompleted, saveRoutine, clone, validateState, numeric, localDate } from '../js/model.js';
import { Store, STORAGE_KEY } from '../js/storage.js';
import { exportBackup, parseBackup } from '../js/backup.js';

const memory = () => {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
};
function trained() {
  const state = initialState();
  startSession(state, 'day-1');
  state.activeSession.exercises[0].sets[0].weight = 12.5;
  completeRound(state.activeSession, 0);
  finishSession(state);
  return state;
}
test('both initial routines have five complete exercise descriptions and validate', () => {
  const state = initialState();
  validateState(state);
  assert.equal(state.routines.length, 2);
  assert.equal(state.routines.flatMap(r=>r.entries).length, 10);
  assert.equal(Object.keys(state.exercises).length, 19);
  for (const e of Object.values(state.exercises)) for (const field of ['name','muscles','equipment','start','movement','tips','mistakes']) assert.ok(e[field]);
});
test('date uses local calendar components rather than UTC truncation', () => {
  const fake = { getFullYear: () => 2026, getMonth: () => 11, getDate: () => 7 };
  assert.equal(localDate(fake), '2026-12-07');
});
test('new session snapshots survive editing and removing the source exercise', () => {
  const state = initialState(); startSession(state, 'day-1');
  state.routines[0].name = 'Cambiada'; state.routines[0].entries.shift();
  delete state.exercises['chest-press'];
  assert.equal(state.activeSession.name, 'Día 1');
  assert.equal(state.activeSession.exercises[0].name, 'Press de pecho en máquina');
  validateState(state);
});
test('completed history is independent of definitions, routine deletion and new sessions', () => {
  const state = trained(), original = clone(state.sessions[0]);
  state.exercises['chest-press'].name = 'Modificado';
  state.routines = state.routines.filter(r => r.id !== 'day-1');
  startSession(state, 'day-2'); state.activeSession.exercises[0].sets[0].value = 99;
  assert.deepEqual(state.sessions[0], original); validateState(state);
});
test('resume persists all draft data including per-set completion and notes', () => {
  const storage = memory(), store = new Store(storage), state = store.load();
  startSession(state, 'day-1'); state.activeSession.notes = 'Prueba sintética'; state.activeSession.effort = 4;
  state.activeSession.cardio.minutes = 24; state.activeSession.cardio.done = true;
  state.activeSession.exercises[0].sets[1] = { weight: 9.5, value: 14, done: true };
  store.save(state);
  assert.deepEqual(new Store(storage).load(), state);
});
test('finishing stores a separate snapshot and clears only the draft', () => {
  const state = initialState(), active = startSession(state, 'day-1');
  completeRound(active, 0); finishSession(state);
  active.exercises[0].name = 'Mutación posterior';
  assert.equal(state.activeSession, null);
  assert.notEqual(state.sessions[0].exercises[0].name, active.exercises[0].name);
});
test('suggestions use completed sets only, preserve zero load, and never auto-increment', () => {
  const state = initialState(); startSession(state, 'day-1');
  const exercise = state.activeSession.exercises[0];
  exercise.sets[0] = { weight: 0, value: 14, done: true };
  exercise.sets[1] = { weight: 999, value: 999, done: false };
  finishSession(state); startSession(state, 'day-1');
  assert.deepEqual(state.activeSession.exercises[0].sets, [{ weight: 0, value: 14, done: false }, { weight: 0, value: 14, done: false }]);
});
test('changing measurement does not reinterpret earlier reps as seconds', () => {
  const state = trained(); state.exercises['chest-press'].measurement = 'seconds'; state.routines[0].entries[0].target = 25;
  startSession(state, 'day-1');
  assert.equal(state.activeSession.exercises[0].sets[0].value, 25);
  assert.equal(state.activeSession.exercises[0].suggested, false);
});
test('progress counts individual sets and cardio; round toggles are atomic', () => {
  const state = initialState(), s = startSession(state, 'day-1');
  assert.deepEqual(progress(s), { completed: 0, total: 11, percent: 0 });
  completeRound(s, 0); assert.equal(progress(s).completed, 5);
  completeRound(s, 0); assert.equal(progress(s).completed, 0);
  s.exercises[4].sets[0].value = null;
  assert.throws(() => completeRound(s, 0));
  assert.ok(s.exercises.every(e => !e.sets[0].done));
});
test('empty sessions and completed sets with missing values cannot be saved', () => {
  const state = initialState(); startSession(state, 'day-1');
  assert.throws(() => finishSession(state));
  assert.throws(() => setCompleted({ value: null, done: false }, true));
  assert.throws(() => setCompleted({ value: 0, done: false }, true));
});
test('routine changes and custom exercises survive backup without changing history', () => {
  const state = trained(), historical = clone(state.sessions[0]);
  const routine = clone(state.routines[0]), e = clone(state.exercises['chest-press']);
  e.id = 'custom-1'; e.name = 'Ejercicio personalizado'; e.measurement = 'seconds';
  routine.name = 'Mi circuito'; routine.entries = [{ exerciseId: e.id, sets: 3, target: 20, targetNote: 'Segundos' }];
  saveRoutine(state, routine, [e]);
  const restored = parseBackup(exportBackup(state));
  assert.equal(restored.routines[0].entries[0].sets, 3);
  assert.deepEqual(restored.sessions[0], historical);
});
test('invalid routine editing is transactional', () => {
  const state = initialState(), before = clone(state), routine = clone(state.routines[0]);
  routine.entries = [];
  assert.throws(() => saveRoutine(state, routine, []));
  assert.deepEqual(state, before);
});
test('malformed, foreign and incompatible backups are rejected', () => {
  assert.throws(() => parseBackup('{bad'));
  assert.throws(() => parseBackup('{}'));
  const state = initialState(); state.schemaVersion = 99;
  assert.throws(() => parseBackup(exportBackup(state)), /versión/);
});
test('backups reject missing exercise references, duplicate IDs and invalid dates', () => {
  for (const corrupt of [
    s => s.routines[0].entries[0].exerciseId = 'missing',
    s => s.routines.push(clone(s.routines[0])),
    s => { startSession(s, 'day-1'); s.activeSession.date = '2026-02-31'; },
    s => s.routines[0].entries[0].sets = -1,
    s => { startSession(s, 'day-1'); s.activeSession.exercises[0].sets[0].done = true; s.activeSession.exercises[0].sets[0].value = null; }
  ]) {
    const state = initialState(); corrupt(state);
    assert.throws(() => parseBackup(exportBackup(state)));
  }
});
test('prototype pollution payloads and oversized inputs never enter the state', () => {
  const backup = exportBackup(initialState()).replace('"settings": {', '"settings": {"__proto__": {"polluted": true},');
  assert.throws(() => parseBackup(backup)); assert.equal({}.polluted, undefined);
  assert.throws(() => parseBackup(' '.repeat(10 * 1024 * 1024 + 1)), /10 MB/);
});
test('corrupted persisted data is retained without silent reset', () => {
  const storage = memory(); storage.setItem(STORAGE_KEY, '{corrupt');
  assert.throws(() => new Store(storage).load(), /conservaron/);
  assert.equal(storage.getItem(STORAGE_KEY), '{corrupt');
});
test('quota failure leaves the previous persisted state intact', () => {
  const storage = memory(), store = new Store(storage), state = store.load(); store.save(state);
  const raw = storage.getItem(STORAGE_KEY);
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  state.routines[0].name = 'Cambio';
  assert.throws(() => store.save(state), /espacio/);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
});
test('stale tabs cannot overwrite newer stored data', () => {
  const storage = memory(), first = new Store(storage), second = new Store(storage);
  const a = first.load(), b = second.load();
  a.routines[0].name = 'Primer cambio'; first.save(a);
  b.routines[0].name = 'Cambio viejo';
  assert.throws(() => second.save(b), /otra pestaña/);
  assert.equal(new Store(storage).load().routines[0].name, 'Primer cambio');
});
test('app updates reload the same local data and preserve pending sessions', () => {
  const storage = memory(), oldApp = new Store(storage), state = oldApp.load();
  startSession(state, 'day-2'); oldApp.save(state);
  assert.deepEqual(new Store(storage).load(), state);
});
test('numeric inputs accept decimal comma and reject negative/non-finite values', () => {
  assert.equal(numeric('2,5'), 2.5); assert.equal(numeric(''), null); assert.equal(numeric('0'), 0);
  for (const value of ['-2', 'NaN', 'Infinity', '10001', '2,5,6']) assert.throws(() => numeric(value));
});
test('backup reminder appears only when finished sessions are unexported for 14 days', async () => {
  const { backupStatus } = await import('../js/model.js');
  const state = initialState();
  assert.equal(backupStatus(state).due, false, 'no sessions, no reminder');
  startSession(state, 'day-1', new Date('2026-12-01T10:00:00Z'));
  completeRound(state.activeSession, 0);
  finishSession(state, new Date('2026-12-01T11:00:00Z'));
  assert.deepEqual(backupStatus(state, new Date('2026-12-01T12:00:00Z')), { days: null, pending: 1, due: true });
  state.settings.lastBackupAt = '2026-12-02T09:00:00.000Z';
  assert.equal(backupStatus(state, new Date('2026-12-20T09:00:00Z')).due, false, 'nothing new since backup');
  startSession(state, 'day-2', new Date('2026-12-05T10:00:00Z'));
  completeRound(state.activeSession, 0);
  finishSession(state, new Date('2026-12-05T11:00:00Z'));
  assert.equal(backupStatus(state, new Date('2026-12-10T09:00:00Z')).due, false, 'recent backup');
  assert.deepEqual(backupStatus(state, new Date('2026-12-16T09:00:00Z')), { days: 14, pending: 1, due: true });
});
