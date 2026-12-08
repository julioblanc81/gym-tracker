import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initialState, clone, migrateState, validateState, startSession, finishSession, completeRound, substituteExercise, performedExercise, saveRoutine, restartSessionSnapshot, progress, catalogChoices, setLabel, routinesUsing } from '../js/model.js';
import { cardioSeconds, durationParts, durationFromParts, setCardioDuration, formatDuration } from '../js/cardio.js';
import { imageSource, validImageData, validImageRef, MAX_IMAGE_CHARS } from '../js/media.js';
import { ILLUSTRATIONS } from '../js/catalog.js';
import { exportBackup, parseBackup } from '../js/backup.js';
import { Store, STORAGE_KEY } from '../js/storage.js';

const legacy = JSON.parse(await readFile(new URL('./fixtures/schema1.json',import.meta.url),'utf8'));
const png = `data:image/png;base64,${(await readFile(new URL('../icons/icon-192.png',import.meta.url))).toString('base64')}`;
const memory = () => { const map=new Map(); return { getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,v) }; };
const active = () => { const s=initialState(); startSession(s,'day-1'); return s; };

test('v1 migration preserves personalized routines, history, draft and last loads exactly',()=>{
  const before=clone(legacy), migrated=migrateState(legacy);
  assert.equal(migrated.schemaVersion,2);
  for(const key of ['routines','sessions','activeSession','lastValues','settings']) assert.deepEqual(migrated[key],before[key]);
  for(const [key,e] of Object.entries(before.exercises)) {
    const {image,...upgraded}=migrated.exercises[key]; assert.deepEqual(upgraded,e); assert.ok(image.startsWith('builtin:'));
  }
  assert.deepEqual(legacy,before,'migration must not mutate the source backup');
  assert.deepEqual(migrateState(migrated),migrated,'migration is idempotent');
});
test('v1 backups are importable and migration is persisted on the same storage key',()=>{
  const storage=memory(); storage.setItem(STORAGE_KEY,JSON.stringify(legacy));
  const store=new Store(storage), s=store.load(); store.save(s);
  assert.deepEqual(new Store(storage).load(),s);
  assert.deepEqual(parseBackup(exportBackup(legacy)).sessions,legacy.sessions);
  assert.equal(parseBackup(exportBackup(legacy)).schemaVersion,2);
});
test('failed migration save retains every byte of the v1 data',()=>{
  const storage=memory(), raw=JSON.stringify(legacy); storage.setItem(STORAGE_KEY,raw);
  const store=new Store(storage), s=store.load(); storage.setItem=()=>{throw Error('Quota');};
  assert.throws(()=>store.save(s)); assert.equal(storage.getItem(STORAGE_KEY),raw);
});
test('legacy durations keep fractional minutes and optional values are not estimated',()=>{
  const c=migrateState(legacy).sessions[0].cardio;
  assert.equal(c.durationSeconds,undefined); assert.equal(cardioSeconds(c),1470); assert.equal(formatDuration(c),'00:24:30');
  assert.equal(c.calories,undefined); assert.equal(c.distanceKm,undefined);
});
test('HMS input supports hours, exact seconds and null separately from zero',()=>{
  assert.equal(durationFromParts({hours:'1',minutes:'2',seconds:'3'}),3723);
  assert.deepEqual(durationParts(3723),{hours:1,minutes:2,seconds:3});
  assert.equal(durationFromParts({hours:'',minutes:'',seconds:''}),null);
  assert.equal(durationFromParts({hours:'0',minutes:'',seconds:'0'}),0);
  for(const p of [{hours:0,minutes:60,seconds:0},{hours:0,minutes:0,seconds:-1},{hours:24,minutes:1,seconds:0},{hours:0,minutes:1.5,seconds:0}]) assert.throws(()=>durationFromParts(p));
});
test('new cardio readings survive completion, local reload and JSON round trip including zero',()=>{
  const s=active(); setCardioDuration(s.activeSession.cardio,3723);
  Object.assign(s.activeSession.cardio,{calories:0,distanceKm:12.75,done:true});
  finishSession(s);
  assert.equal(s.sessions[0].cardio.minutes,3723/60);
  const storage=memory(),store=new Store(storage); store.load();store.save(s);
  const restored=parseBackup(exportBackup(new Store(storage).load()));
  assert.equal(restored.sessions[0].cardio.calories,0);assert.equal(restored.sessions[0].cardio.distanceKm,12.75);
  assert.equal(formatDuration(restored.sessions[0].cardio),'01:02:03');
  assert.equal(restored.sessions[0].cardio.durationSeconds,3723);
});
test('missing and zero optional cardio readings remain distinct',()=>{
  const s=active(); Object.assign(s.activeSession.cardio,{calories:null,distanceKm:0});
  const restored=parseBackup(exportBackup(s));
  assert.equal(restored.activeSession.cardio.calories,null);assert.equal(restored.activeSession.cardio.distanceKm,0);
  setCardioDuration(s.activeSession.cardio,null); assert.equal(s.activeSession.cardio.done,false);
  assert.equal(s.activeSession.cardio.minutes,null);validateState(s);
});
test('inconsistent durations, negative metrics and invalid completed cardio are rejected',()=>{
  for(const change of [c=>c.calories=-1,c=>c.distanceKm=-.1,c=>c.durationSeconds=1,c=>{c.minutes=0;c.done=true;}]) {
    const s=active();change(s.activeSession.cardio);assert.throws(()=>parseBackup(exportBackup(s)));
  }
});
test('whole-exercise substitution uses independent configured values without copying machine loads',()=>{
  const s=initialState();
  Object.assign(s.routines[0].entries[0].alternatives[0],{sets:3,target:9,weight:4});
  s.lastValues['chest-press']={measurement:'reps',sets:[{weight:60,value:15}],date:'2026-12-01'};
  startSession(s,'day-1'); const routine=clone(s.routines[0]);
  assert.equal(s.activeSession.exercises[0].sets[0].weight,60);
  substituteExercise(s,0,'db-chest');
  assert.equal(s.activeSession.exercises[0].sets.length,3);
  assert.equal(s.activeSession.exercises[0].sets[0].weight,4);
  assert.equal(s.activeSession.exercises[0].sets[0].value,9);
  assert.equal(s.activeSession.exercises[0].sets[0].performed.id,'db-chest');
  assert.deepEqual(s.routines[0],routine);validateState(s);
});
test('alternatives without own load history start blank even when the machine has history',()=>{
  const s=active();s.activeSession.exercises[0].sets[0].weight=80;
  substituteExercise(s,0,'db-chest',0);
  assert.equal(s.activeSession.exercises[0].sets[0].weight,null);
});
test('per-set substitution preserves completed original series and records mixed actual exercises',()=>{
  const s=active(), e=s.activeSession.exercises[0];
  Object.assign(e.sets[0],{done:true,weight:18,value:14});const completed=clone(e.sets[0]);
  substituteExercise(s,0,'db-chest');
  assert.deepEqual(e.sets[0],completed);assert.equal(e.sets[1].performed.id,'db-chest');
  Object.assign(e.sets[1],{done:true,weight:5,value:11});finishSession(s);
  assert.equal(s.sessions[0].exercises[0].id,'chest-press');
  assert.equal(performedExercise(s.sessions[0].exercises[0],s.sessions[0].exercises[0].sets[0]).id,'chest-press');
  assert.equal(s.lastValues['chest-press'].sets[0].weight,18);
  assert.equal(s.lastValues['db-chest'].sets[0].weight,5);
  startSession(s,'day-1');substituteExercise(s,0,'db-chest',0);
  assert.equal(s.activeSession.exercises[0].sets[0].weight,5);
  assert.equal(s.activeSession.exercises[0].sets[0].value,11);
});
test('completed substitutions need explicit confirmation and invalid alternatives are transactional',()=>{
  const s=active();s.activeSession.exercises[0].sets[0].done=true;
  const before=clone(s);
  assert.throws(()=>substituteExercise(s,0,'db-chest',0));assert.deepEqual(s,before);
  assert.throws(()=>substituteExercise(s,0,'does-not-exist'));assert.deepEqual(s,before);
  substituteExercise(s,0,'db-chest',0,true);assert.equal(s.activeSession.exercises[0].sets[0].done,false);
});
test('returning to the original exercise uses its values and unit',()=>{
  const s=active();s.lastValues['chest-press']={measurement:'reps',sets:[{weight:12,value:13}],date:'2026-12-01'};
  substituteExercise(s,0,'db-chest',0);substituteExercise(s,0,'chest-press',0);
  const set=s.activeSession.exercises[0].sets[0];assert.equal(set.performed,undefined);assert.equal(set.weight,12);assert.equal(set.value,13);
});
test('alternatives can use a different measurement with their own targets',()=>{
  const s=initialState();s.routines[0].entries[0].alternatives=[{exerciseId:'knee-plank',sets:1,target:25,targetNote:'Segundos',weight:null}];
  startSession(s,'day-1');substituteExercise(s,0,'knee-plank');
  const e=s.activeSession.exercises[0],set=e.sets[0];
  assert.equal(performedExercise(e,set).measurement,'seconds');assert.equal(set.value,25);assert.equal(set.weight,null);validateState(s);
});
test('editing/deleting alternatives never changes pending or historical snapshots',()=>{
  const s=active();substituteExercise(s,0,'db-chest',1);
  const pending=clone(s.activeSession);
  const routine=clone(s.routines[0]);routine.entries[0].alternatives=[];
  const changed=clone(s.exercises['db-chest']);changed.name='Otra ficha';changed.image='builtin:generic';
  saveRoutine(s,routine,[changed]);assert.deepEqual(s.activeSession,pending);
  completeRound(s.activeSession,1);finishSession(s);const history=clone(s.sessions);
  delete s.exercises['db-chest'];assert.deepEqual(s.sessions,history);validateState(s);
  assert.equal(s.sessions[0].exercises[0].sets[1].performed.name,'Press con mancuernas en banco');
});
test('mixed substitutions survive autosave and export/import with their image snapshots',()=>{
  const s=active();substituteExercise(s,0,'db-chest',1);
  s.activeSession.exercises[0].sets[1].weight=6;
  const storage=memory(),store=new Store(storage);store.load();store.save(s);
  assert.deepEqual(parseBackup(exportBackup(new Store(storage).load())),s);
});
test('restart resets readings, completions and substitutions using the original captured plan',()=>{
  const s=initialState();s.routines[0].entries[0].alternatives[0].sets=3;startSession(s,'day-1');
  substituteExercise(s,0,'db-chest');s.activeSession.cardio.calories=100;s.activeSession.cardio.distanceKm=2;
  assert.equal(s.activeSession.exercises[0].sets.length,3);
  const fresh=restartSessionSnapshot(s.activeSession);
  assert.equal(fresh.exercises[0].sets.length,2);assert.ok(fresh.exercises.every(e=>e.sets.every(s=>!s.done&&!s.performed&&s.weight===null)));
  assert.equal(fresh.cardio.calories,null);assert.equal(fresh.cardio.distanceKm,null);assert.equal(progress(fresh).completed,0);
});
test('restart normalizes legacy fractional planned minutes without invalid duration projections',()=>{
  const s=migrateState(legacy);s.activeSession.cardio.plannedMinutes=.333;
  s.activeSession=restartSessionSnapshot(s.activeSession);
  assert.equal(s.activeSession.cardio.durationSeconds,20);validateState(s);
});
test('malformed alternative references, duplicate alternatives and forged performed exercises are rejected',()=>{
  for(const change of [
    s=>s.routines[0].entries[0].alternatives[0].exerciseId='missing',
    s=>s.routines[0].entries[0].alternatives.push(clone(s.routines[0].entries[0].alternatives[0])),
    s=>{const e=s.activeSession.exercises[0];e.sets[0].performed={...clone(e.alternatives[0]),id:'other'};},
    s=>s.routines[0].entries[0].alternatives[0].weight=-3
  ]) { const s=active();change(s);assert.throws(()=>parseBackup(exportBackup(s))); }
});
test('uploaded images are stored once and cannot be overwritten after history references them',()=>{
  const s=initialState(), e=clone(s.exercises['chest-press']);e.image='asset:image-old';
  saveRoutine(s,s.routines[0],[e],{'image-old':png});
  startSession(s,'day-1');completeRound(s.activeSession,0);finishSession(s);
  const history=clone(s.sessions);
  e.image='builtin:chest-press';saveRoutine(s,s.routines[0],[e]);
  assert.deepEqual(s.sessions,history);
  const restored=parseBackup(exportBackup(s));assert.equal(Object.keys(restored.images).length,1);
  assert.equal(imageSource(restored.sessions[0].exercises[0],restored.images),png);
  assert.throws(()=>saveRoutine(s,s.routines[0],[e],{'image-old':'different'}));
});
test('media validation excludes external URLs, uploaded SVG, missing references and oversized images',()=>{
  assert.equal(validImageData(png),true);
  assert.equal(validImageData('data:image/svg+xml;base64,PHN2Zz4='),false);
  assert.equal(validImageData('data:image/png;base64,'+'a'.repeat(MAX_IMAGE_CHARS)),false);
  assert.equal(validImageRef('https://example.test/image.jpg'),false);
  assert.equal(validImageRef('builtin:../private'),false);
  const s=initialState();s.exercises['chest-press'].image='asset:missing';assert.throws(()=>validateState(s));
});
test('all built-in illustration references resolve to local, small SVG files',async()=>{
  for(const id of Object.keys(ILLUSTRATIONS)) {
    const svg=await readFile(new URL(`../illustrations/${id}.svg`,import.meta.url),'utf8');
    assert.ok(svg.length<12000);assert.ok(svg.includes('<title'));assert.ok(!/<script|<foreignObject|https?:/i.test(svg.replace('http://www.w3.org/2000/svg','')));
  }
  const s=initialState();for(const e of Object.values(s.exercises)) assert.match(imageSource(e),/^\.\/illustrations\/[-a-z]+\.svg$/);
});

test('a busy machine can be replaced by any catalog exercise for a single round, kept separately in history',()=>{
  const s=clone(initialState());startSession(s,'day-1');
  const e=s.activeSession.exercises[0];
  const other=catalogChoices(s,0).find(x=>!s.activeSession.exercises.some(y=>y.id===x.id));
  completeRound(s.activeSession,0);
  substituteExercise(s,0,other.id,1);
  const ex=s.activeSession.exercises[0];
  assert.equal(ex.sets[0].performed,undefined);
  assert.equal(ex.sets[1].performed.id,other.id);
  assert.equal(ex.alternatives.at(-1).addedDuringSession,true);
  validateState(s);
  ex.sets[1].value=10;ex.sets[1].done=true;
  const saved=finishSession(s);
  assert.equal(performedExercise(saved.exercises[0],saved.exercises[0].sets[0]).id,e.id);
  assert.equal(performedExercise(saved.exercises[0],saved.exercises[0].sets[1]).id,other.id);
  assert.equal(s.lastValues[other.id].sets.length,1);
  assert.ok(s.lastValues[e.id].sets.length>=1);
});
test('catalog substitutions are transactional and dropped on restart',()=>{
  const s=clone(initialState());startSession(s,'day-1');
  const before=clone(s);
  assert.throws(()=>substituteExercise(s,0,'no-existe'));assert.deepEqual(s,before);
  const e=s.activeSession.exercises[0];
  const other=catalogChoices(s,0)[0];
  assert.ok(other&&other.id!==e.id&&!(e.alternatives??[]).some(a=>a.id===other.id));
  substituteExercise(s,0,other.id);
  assert.ok(!catalogChoices(s,0).some(c=>c.id===other.id));
  const fresh=restartSessionSnapshot(s.activeSession);
  assert.ok(!fresh.exercises[0].alternatives.some(a=>a.addedDuringSession));
});
test('rounds are labelled as such and shared catalog exercises are reported per routine',()=>{
  const s=clone(initialState());startSession(s,'day-1');
  const e=s.activeSession.exercises[0];
  assert.equal(setLabel(s.activeSession,e,1),e.sets.length===s.activeSession.rounds?'Vuelta 2':'Serie 2');
  const id=s.routines[0].entries[0].exerciseId;
  s.routines[1].entries[0].alternatives=[{exerciseId:id,sets:2,target:10,targetNote:'',weight:null}];
  if(s.routines[1].entries[0].exerciseId!==id) assert.deepEqual(routinesUsing(s,id,s.routines[0].id).map(r=>r.id),[s.routines[1].id]);
});
