import { APP_VERSION } from './defaults.js';
import { clone, uid, localDate, numeric, startSession, finishSession, progress, setCompleted, completeRound, saveRoutine, backupStatus, performedExercise, substituteExercise, restartSessionSnapshot, catalogChoices, setLabel, routinesUsing } from './model.js';
import { Store, STORAGE_KEY } from './storage.js';
import { exportBackup, parseBackup, MAX_BACKUP_BYTES } from './backup.js';
import { ILLUSTRATIONS, ALTERNATIVE_IDS, alternativeDefinitions, alternativeParameters } from './catalog.js';
import { imageSource, prepareImage } from './media.js';
import { cardioSeconds, durationParts, durationFromParts, setCardioDuration, formatDuration } from './cardio.js';

const $ = selector => document.querySelector(selector);
const app = $('#app');
const modal = $('#modal');
const imageModal = document.createElement('dialog');
imageModal.id = 'image-modal'; imageModal.setAttribute('aria-labelledby', 'image-title');
document.body.append(imageModal);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = {
  train: '<path d="m6 8 10 10m-8-12 10 10M4 10l6-6m4 16 6-6M2 8l6-6m8 20 6-6"/>',
  history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m2-4v5l3 2"/>',
  routines: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 9h6m-6 4h6m-6 4h3"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bike: '<circle cx="5" cy="16" r="4"/><circle cx="19" cy="16" r="4"/><path d="m5 16 5-9 5 9m-5-9h5l4 9M8 4h4m2 12H5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  shield: '<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  edit: '<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15l-1 5Z"/>'
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] ?? icons.train}</svg>`;
$('#settings-button').innerHTML = icon('settings');
let store;
let state;
let fatal = false;
let resumed = false;
let selectedId;
let editor = null;
let editorReturnFocus = null;
let toastTimer;
let lastFocus;
let backupURL = null;
try {
  store = new Store(window.localStorage);
  state = store.load();
  store.save(state); // Detect unavailable/private storage before accepting any training input.
  selectedId = state.settings.lastRoutineId ?? state.routines[0].id;
} catch (error) {
  fatal = true;
  app.innerHTML = `<section class="empty recovery"><h1>No pudimos abrir tus datos</h1><p>${esc(error.message)}</p><button class="primary" data-action="raw-backup">Descargar datos conservados</button><button class="secondary" data-action="import">Importar un respaldo</button><p>Si el almacenamiento está restringido, probá abrir la app en Safari fuera de la navegación privada.</p></section>`;
}
function notify(message) {
  const toast = $('#toast');
  (modal.open ? modal : document.body).append(toast);
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4200);
}
function persist() {
  try {
    store.save(state);
    $('#save-error').hidden = true;
    return true;
  } catch (error) {
    $('#save-error').hidden = false;
    $('#save-error').innerHTML = `${esc(error.message)} <button data-action="export">Exportar ahora</button>`;
    return false;
  }
}
const dateLabel = date => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
function closeModal() { modal.close(); }
function showModal(content) {
  lastFocus = document.activeElement;
  $('#modal-content').innerHTML = content;
  if (!modal.open) modal.showModal();
}
function modalHeader(title, eyebrow = '') {
  return `<div class="modal-heading"><div>${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h2 id="modal-title">${title}</h2></div><button class="icon-button" data-action="close" aria-label="Cerrar">${icon('close')}</button></div>`;
}
function confirmAction(title, message, label = 'Confirmar') {
  return new Promise(resolve => {
    showModal(`${modalHeader(esc(title))}<p>${esc(message)}</p><div class="modal-actions"><button class="secondary" id="confirm-no">Volver</button><button class="primary" id="confirm-yes">${esc(label)}</button></div>`);
    const finish = result => { modal.removeEventListener('close', cancel); closeModal(); resolve(result); };
    const cancel = () => { modal.removeEventListener('close', cancel); resolve(false); };
    modal.addEventListener('close', cancel, { once: true });
    $('#confirm-no').onclick = () => finish(false);
    $('#confirm-yes').onclick = () => finish(true);
  });
}
modal.addEventListener('close', () => { document.body.append($('#toast')); lastFocus?.focus(); });
function section() { return ['historial', 'rutinas'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'entrenar'; }
function render() {
  if (fatal) return;
  const current = section();
  $('.bottom-nav').innerHTML = [['entrenar', 'train', 'Entrenar'], ['historial', 'history', 'Historial'], ['rutinas', 'routines', 'Rutinas']].map(([href, symbol, label]) => `<a href="#${href}" ${href === current ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span></a>`).join('');
  if (current === 'entrenar') state.activeSession && resumed ? renderSession() : renderHome();
  if (current === 'historial') renderHistory();
  if (current === 'rutinas') renderRoutines();
}
const heading = (small, title, text = '') => `<div class="page-heading"><span class="eyebrow">${small}</span><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>`;
function imageButton(e, large = false) {
  const source = imageSource(e, { ...state?.images, ...editor?.images });
  if (!source) return '';
  const ref = e.image ?? `builtin:${Object.hasOwn(ILLUSTRATIONS, e.id) ? e.id : 'generic'}`;
  return `<button type="button" class="exercise-thumbnail ${large ? 'large' : ''}" data-action="zoom-image" data-image-ref="${esc(ref)}" data-image-name="${esc(e.name)}" aria-label="Ampliar imagen de ${esc(e.name)}"><img src="${esc(source)}" alt="Ilustración de ${esc(e.name)}" width="640" height="340" loading="lazy"></button>`;
}
function zoomImage(button) {
  const name = button.dataset.imageName;
  const src = imageSource({ image: button.dataset.imageRef }, { ...state?.images, ...editor?.images });
  if (!src) return;
  imageModal.innerHTML = `<div class="modal-heading"><h2 id="image-title">${esc(name)}</h2><button type="button" class="icon-button" data-action="close-image" aria-label="Cerrar imagen">${icon('close')}</button></div><img class="expanded-exercise-image" src="${esc(src)}" alt="Ilustración ampliada de ${esc(name)}"><p class="microcopy">Esquema orientativo. Consultá la ficha para los apoyos, el recorrido y la alternancia de lados.</p>`;
  imageModal.showModal();
}
function cardioFields(c) {
  const parts = durationParts(cardioSeconds(c));
  return `<fieldset class="duration-fields"><legend>Duración realizada · obligatoria para completar</legend>${[['hours','Horas'],['minutes','Minutos'],['seconds','Segundos']].map(([key,label]) => `<label class="field">${label}<input type="text" inputmode="numeric" autocomplete="off" id="cardio-${key}" data-duration="${key}" value="${parts[key]}" aria-label="${label} de bicicleta"></label>`).join('')}</fieldset><div class="two-fields">${[['calories','Calorías · kcal','100000'],['distanceKm','Distancia · km','10000']].map(([key,label]) => `<label class="field">${label}<input type="text" inputmode="decimal" autocomplete="off" data-cardio-field="${key}" value="${c[key] ?? ''}" placeholder="Sin registrar"></label>`).join('')}</div><p class="field-note">Lecturas opcionales del equipo. No se calculan automáticamente.</p>`;
}
function cardioDetails(c) {
  return `<dl class="cardio-details"><div><dt>Duración</dt><dd>${formatDuration(c)}${c.done ? '' : ' · sin completar'}</dd></div><div><dt>Calorías</dt><dd>${c.calories == null ? 'Sin registrar' : `${c.calories} kcal`}</dd></div><div><dt>Distancia</dt><dd>${c.distanceKm == null ? 'Sin registrar' : `${c.distanceKm} km`}</dd></div></dl>`;
}
function sessionExerciseCard(e, ei) {
  const alternatives = e.alternatives ?? [];
  return `<section class="card exercise-card ${e.sets.every(s => s.done) ? 'done' : ''}" id="exercise-${ei}"><div class="exercise-card-heading"><span class="exercise-number">${String(ei + 1).padStart(2,'0')}</span><div><span class="eyebrow">PLANIFICADO</span><h2>${esc(e.name)}</h2><p>${esc(e.muscles)}</p></div>${imageButton(e)}</div><details><summary>Cómo realizarlo</summary>${exerciseDescription(e)}</details><div class="exercise-hint">${esc(e.targetNote)}${e.suggested ? '<span>Últimos valores propios del ejercicio · editables</span>' : '<span>Ajustá los valores a lo que realices</span>'}</div><button class="secondary wide alternatives-button" data-action="alternatives" data-exercise="${ei}">${alternatives.length ? `Ver alternativas · ${alternatives.length}` : 'Cambiar ejercicio'}</button><div class="sets-table">${e.sets.map((set, si) => {
    const actual = performedExercise(e,set);
    return `<div class="set-block"><div class="set-identity"><div><strong>${setLabel(state.activeSession,e,si)} · ${esc(actual.name)}</strong>${set.performed ? `<small>${esc(actual.equipment)}${set.suggested ? ' · últimos valores propios' : ''}</small>` : ''}</div><button class="text-button" data-action="alternatives" data-exercise="${ei}" data-set="${si}" aria-label="Cambiar ejercicio de ${setLabel(state.activeSession,e,si).toLowerCase()}, ${esc(e.name)}">Cambiar</button></div>${set.performed ? `<details class="performed-description"><summary>Ficha de la alternativa</summary>${imageButton(actual,true)}${exerciseDescription(actual)}</details>` : ''}<div class="sets-header"><span>Serie</span><span>Peso · kg</span><span>${actual.measurement==='seconds' ? 'Segundos' : 'Reps'}</span><span>Lista</span></div><div class="set-row ${set.done?'completed':''}"><span class="set-number">${si+1}</span><input type="text" inputmode="decimal" autocomplete="off" data-exercise="${ei}" data-set="${si}" data-field="weight" value="${set.weight??''}" placeholder="—" aria-label="Peso en kg, ${esc(actual.name)}, serie ${si+1}"><input type="text" inputmode="${actual.measurement==='seconds'?'decimal':'numeric'}" autocomplete="off" data-exercise="${ei}" data-set="${si}" data-field="value" value="${set.value??''}" aria-label="${actual.measurement==='seconds'?'Segundos':'Repeticiones'}, ${esc(actual.name)}, serie ${si+1}"><button class="set-check ${set.done?'checked':''}" data-action="set-done" data-exercise="${ei}" data-set="${si}" aria-label="Completar ${esc(actual.name)}, serie ${si+1}" aria-pressed="${set.done}">${icon('check')}</button></div></div>`;
  }).join('')}</div></section>`;
}
function openAlternatives(ei, setIndex = null) {
  const e = state.activeSession.exercises[ei];
  const variants = [e,...(e.alternatives??[])];
  showModal(`${modalHeader('Elegí cómo continuar',esc(e.name))}<label class="field">Aplicar a<select id="substitution-scope"><option value="all" ${setIndex===null?'selected':''}>${e.sets.some(s=>s.done)?'Todas las series pendientes':'Todo el ejercicio'}</option>${e.sets.map((set,i)=>`<option value="${i}" ${setIndex===i?'selected':''}>Solo ${setLabel(state.activeSession,e,i).toLowerCase()}${set.done?' · completada':''}</option>`).join('')}</select></label><p class="field-note">Solo cambia esta sesión. Se recuperan las cargas de la variante elegida; nunca se trasladan las de otra máquina o ejercicio. Las series completadas se conservan al cambiar las pendientes.</p><div class="alternative-choices">${variants.map((v,i)=>`<section class="alternative-choice"><div class="card-title">${imageButton(v)}<div><span class="eyebrow">${i===0?'PLAN ORIGINAL':'ALTERNATIVA'}</span><h3>${esc(v.name)}</h3><p>${esc(v.equipment)}</p></div></div><p>${esc(v.muscles)}</p><p class="field-note">${v.plannedSets??e.sets.length} series · ${v.plannedTarget} ${v.measurement==='seconds'?'seg':'reps'} · ${v.plannedWeight==null?'carga sin definir':`${v.plannedWeight} kg`}</p><details><summary>Ver ejecución y recomendaciones</summary>${exerciseDescription(v)}</details><button class="primary wide" data-action="apply-alternative" data-exercise="${ei}" data-variant="${esc(v.id)}">${i===0?'Usar ejercicio original':'Elegir alternativa'}</button></section>`).join('')}</div>${catalogPicker(ei)}`);
}
function catalogPicker(ei) {
  const choices = catalogChoices(state, ei);
  if (!choices.length) return '';
  return `<section class="alternative-choice catalog-choice"><span class="eyebrow">OTRO EJERCICIO DEL CATÁLOGO</span><p class="field-note">Si ninguna alternativa está libre, elegí cualquier ejercicio guardado. Usa su propia ficha, imagen y últimas cargas, y queda registrado por separado.</p><label class="field">Ejercicio<select id="catalog-choice"><option value="">Elegí un ejercicio</option>${choices.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.equipment?` · ${esc(c.equipment)}`:''}</option>`).join('')}</select></label><button class="secondary wide" data-action="apply-alternative" data-exercise="${ei}" data-catalog="true">Usar ejercicio elegido</button></section>`;
}
function renderHome() {
  if (!state.routines.some(r => r.id === selectedId)) selectedId = state.routines[0].id;
  const r = state.routines.find(r => r.id === selectedId);
  const latest = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  app.innerHTML = `${heading('UN MOMENTO PARA VOS', 'Tu rutina,<br><em>a tu ritmo.</em>', 'Un entrenamiento a la vez. Todo tu progreso, en un lugar.')}
    ${state.activeSession ? `<section class="resume-card"><div><span class="eyebrow">SESIÓN PENDIENTE</span><h2>${esc(state.activeSession.name)}</h2><p>${dateLabel(state.activeSession.date)} · ${progress(state.activeSession).percent}% registrado</p></div><button class="primary" data-action="resume">Continuar sesión</button><button class="text-button" data-action="cancel">Descartar sesión pendiente</button></section>` : ''}
    ${backupReminder()}
    <div class="section-label"><h2>¿Qué entrenamos hoy?</h2><span>${String(state.routines.length).padStart(2, '0')} rutinas</span></div>
    <div class="routine-picker" role="group" aria-label="Elegir rutina">${state.routines.map(routine => `<button class="routine-option ${routine.id === r.id ? 'selected' : ''}" data-action="select" data-id="${esc(routine.id)}" aria-pressed="${routine.id === r.id}">${icon('train')}<strong>${esc(routine.name)}</strong><span>${routine.entries.length} ejercicios · ${routine.rounds} vueltas</span>${routine.id === r.id ? icon('check', 'selection-mark') : ''}</button>`).join('')}</div>
    <section class="plan-card"><div class="plan-heading"><div><span class="eyebrow">TU PLAN DE HOY</span><h2>${esc(r.name)}</h2><p>${esc(r.subtitle)}</p></div><span class="plan-symbol">${icon('train')}</span></div>
      <div class="plan-meta"><span>${icon('bike')} ${r.cardio.minutes} min de ${esc(r.cardio.name.toLowerCase())}</span><span>${icon('routines')} ${r.entries.length} ejercicios</span></div>
      <div class="preview-list">${r.entries.map((entry, i) => { const e = state.exercises[entry.exerciseId]; return `<div class="preview-item">${imageButton(e)}<div><strong>${esc(e.name)}</strong><small>${entry.sets} series · ${entry.target} ${e.measurement === 'seconds' ? 'seg' : 'reps'}${entry.alternatives?.length ? ` · ${entry.alternatives.length} alternativa(s)` : ''}</small></div><button class="icon-button" data-action="exercise-info" data-id="${esc(e.id)}" aria-label="Ver ficha de ${esc(e.name)}">${icon('arrow')}</button></div>`; }).join('')}</div>
      <button class="primary wide start-button" data-action="start" ${state.activeSession ? 'disabled' : ''}>${icon('train')} Empezar entrenamiento</button>
      <p class="microcopy">Cargas cómodas. Movimientos controlados. Tu propio ritmo.</p>
    </section>
    <div class="overview-grid"><section class="mini-card">${icon('history')}<span>Sesiones guardadas</span><strong>${state.sessions.length}</strong></section><section class="mini-card">${icon('clock')}<span>Último entrenamiento</span><strong class="small-value">${latest ? dateLabel(latest.date) : 'Tu historia empieza hoy'}</strong></section></div>
    <div class="local-note">${icon('shield')}<p>Tus registros quedan en este dispositivo.<br><button data-action="settings" class="inline-button">Guardá una copia de respaldo</button> para tenerlos siempre.</p></div>
    <p class="microcopy version-label">Versión ${APP_VERSION}</p>`;
}
function backupReminder() {
  const { due, days, pending } = backupStatus(state);
  if (!due) return '';
  const since = days === null ? 'Todavía no guardaste ningún respaldo' : `Pasaron ${days} días desde tu último respaldo`;
  return `<section class="backup-reminder" role="status">${icon('shield')}<div><strong>${since}.</strong><p>${pending === 1 ? 'Hay 1 sesión que solo existe' : `Hay ${pending} sesiones que solo existen`} en este dispositivo.</p><button class="secondary" data-action="export">${icon('download')} Exportar ahora</button></div></section>`;
}
function exerciseDescription(e) {
  return `<dl class="description">${[['Músculos', e.muscles], ['Equipamiento', e.equipment], ['Posición inicial', e.start], ['Movimiento', e.movement], ['Para hacerlo con control', e.tips], ['Evitá', e.mistakes]].map(([label, text]) => `<div><dt>${label}</dt><dd>${esc(text) || 'Sin descripción.'}</dd></div>`).join('')}</dl>`;
}
function renderSession() {
  const s = state.activeSession;
  const p = progress(s);
  const maxRounds = Math.max(...s.exercises.map(e => e.sets.length));
  app.innerHTML = `${heading('SESIÓN EN CURSO', esc(s.name), 'Registrá lo que hiciste. Ajustá los valores cuando necesites.')}
    <section class="session-progress"><div><strong id="progress-label">${p.completed} de ${p.total} actividades</strong><span id="progress-percent">${p.percent}%</span></div><progress id="session-progress" value="${p.completed}" max="${p.total}" aria-label="Progreso del entrenamiento"></progress><small>Guardado automáticamente en este dispositivo</small></section>
    <label class="field session-date">Fecha del entrenamiento<input type="date" id="session-date" value="${s.date}" required></label>
    <section class="card cardio-card ${s.cardio.done ? 'done' : ''}"><div class="card-title"><span class="soft-icon">${icon('bike')}</span><div><span class="eyebrow">ACTIVIDAD AERÓBICA</span><h2>${esc(s.cardio.name)}</h2></div></div><p>${esc(s.cardio.note)}</p>${cardioFields(s.cardio)}<button class="check-button ${s.cardio.done ? 'checked' : ''}" data-action="cardio-done" aria-pressed="${s.cardio.done}">${icon('check')} ${s.cardio.done ? 'Completado' : 'Marcar completado'}</button></section>
    <div class="section-label"><h2>Tu circuito</h2><span>${s.exercises.length} ejercicios</span></div>
    <div class="rounds" aria-label="Marcar vueltas completas">${Array.from({ length: maxRounds }, (_, i) => `<button class="round-button" data-action="round" data-index="${i}" aria-pressed="${s.exercises.every(e => !e.sets[i] || e.sets[i].done)}">${icon('check')} Vuelta ${i + 1}</button>`).join('')}</div>
    <div class="exercise-stack">${s.exercises.map(sessionExerciseCard).join('')}</div>
    <section class="card session-reflection"><h2>¿Cómo te sentiste?</h2><label class="field">Esfuerzo percibido · opcional<select id="effort"><option value="">Sin registrar</option>${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}" ${s.effort === i + 1 ? 'selected' : ''}>${i + 1}${i === 0 ? ' · Muy suave' : i === 4 ? ' · Moderado' : i === 9 ? ' · Máximo' : ''}</option>`).join('')}</select></label><label class="field">Observaciones · opcional<textarea id="session-notes" maxlength="5000" rows="3" placeholder="Algo que quieras recordar de hoy…">${esc(s.notes)}</textarea></label></section>
    <button class="primary wide" data-action="finish">${icon('check')} Finalizar y guardar</button><div class="session-actions"><button class="text-button" data-action="restart">Reiniciar sesión</button><button class="text-button danger-text" data-action="cancel">Cancelar sesión</button></div>`;
}
function updateProgress() {
  const s = state.activeSession;
  const p = progress(s);
  $('#session-progress').value = p.completed;
  $('#progress-label').textContent = `${p.completed} de ${p.total} actividades`;
  $('#progress-percent').textContent = `${p.percent}%`;
  document.querySelectorAll('.round-button').forEach((b, i) => b.setAttribute('aria-pressed', String(s.exercises.every(e => !e.sets[i] || e.sets[i].done))));
  s.exercises.forEach((e, i) => $(`#exercise-${i}`).classList.toggle('done', e.sets.every(s => s.done)));
}
function renderHistory() {
  const sessions = [...state.sessions].sort((a, b) => b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt));
  const seconds = sessions.reduce((n, s) => n + (s.cardio.done ? cardioSeconds(s.cardio) : 0), 0);
  app.innerHTML = `${heading('CADA SESIÓN CUENTA', 'Tu recorrido.', 'Volvé a tus entrenamientos, con todos sus detalles.')}
    <div class="history-summary"><div><strong>${sessions.length}</strong><span>sesiones guardadas</span></div><div><strong>${formatDuration({durationSeconds:seconds})}</strong><span>tiempo de actividad aeróbica</span></div></div>
    <div class="section-label"><h2>Entrenamientos</h2><button class="text-button" data-action="export">${icon('download')} Exportar</button></div>
    ${sessions.length ? `<div class="history-list">${sessions.map(s => `<button class="history-card" data-action="session-detail" data-id="${esc(s.id)}"><span class="history-icon">${icon('train')}</span><span class="history-text"><small>${dateLabel(s.date)}</small><strong>${esc(s.name)}</strong><span>${s.cardio.done ? `${formatDuration(s.cardio)} de ${esc(s.cardio.name.toLowerCase())}` : 'Actividad aeróbica sin completar'} · ${s.exercises.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0)} series</span></span>${icon('arrow')}</button>`).join('')}</div>` : `<section class="empty card"><span class="empty-icon">${icon('history')}</span><h2>El primer paso queda registrado.</h2><p>Cuando guardes tu primera sesión, vas a encontrarla acá.</p><a class="primary" href="#entrenar">Ir a entrenar</a></section>`}
    <div class="local-note">${icon('shield')}<p>Tu historial conserva la rutina tal como la entrenaste,<br>incluso cuando después la cambies.</p></div>`;
}
function showSession(id) {
  const s = state.sessions.find(s => s.id === id);
  showModal(`${modalHeader(esc(s.name), dateLabel(s.date))}<h3>${esc(s.cardio.name)}</h3>${cardioDetails(s.cardio)}<p class="detail-meta">Esfuerzo: ${s.effort ?? 'sin registrar'}${s.effort ? '/10' : ''}</p>${s.exercises.map(e => `<section class="history-exercise"><div class="card-title">${imageButton(e)}<div><span class="eyebrow">PLANIFICADO</span><h3>${esc(e.name)}</h3></div></div>${e.sets.map((set,i)=>{
    const actual=performedExercise(e,set);
    return `<div class="history-set-detail"><span class="eyebrow">${setLabel(s,e,i).toUpperCase()} · ${set.done?'COMPLETADA':'SIN COMPLETAR'}</span><strong>${esc(actual.name)}</strong><p>${set.weight===null?'Sin carga registrada':`${set.weight} kg`} · ${set.value??'—'} ${actual.measurement==='seconds'?'seg':'reps'}</p>${set.performed?`<details><summary>Ver sustitución guardada</summary>${imageButton(actual,true)}${exerciseDescription(actual)}</details>`:''}</div>`;
  }).join('')}<details><summary>Ficha guardada del ejercicio planificado</summary>${exerciseDescription(e)}</details></section>`).join('')}${s.notes ? `<div class="notes"><h3>Observaciones</h3><p>${esc(s.notes)}</p></div>` : ''}<p class="microcopy">Copia independiente guardada al finalizar el entrenamiento.</p>`);
}
function renderRoutines() {
  app.innerHTML = `${heading('UN PLAN QUE EVOLUCIONA CON VOS', 'Tus rutinas.', 'Cambialas cuando necesites. Tu historial se conserva.')}
    <button class="secondary add-routine" data-action="new-routine">${icon('plus')} Crear una rutina</button>
    <div class="routines-list">${state.routines.map((r, i) => `<section class="card routine-editor-card"><div class="card-title"><span class="routine-tag">${String(i + 1).padStart(2, '0')}</span><div><h2>${esc(r.name)}</h2><p>${esc(r.subtitle)}</p></div></div><div class="routine-facts"><span>${r.cardio.minutes} min de ${esc(r.cardio.name.toLowerCase())}</span><span>${r.entries.length} ejercicios · ${r.rounds} vueltas</span></div><p class="exercise-names">${r.entries.map(e => esc(state.exercises[e.exerciseId].name)).join(' · ')}</p><button class="secondary wide" data-action="edit-routine" data-id="${esc(r.id)}">${icon('edit')} Editar rutina</button></section>`).join('')}</div><div class="local-note">${icon('shield')}<p>Las rutinas y ejercicios personalizados se incluyen<br>en tu <button data-action="settings" class="inline-button">copia de respaldo</button>.</p></div>`;
}
const editFields = [['muscles', 'Músculos trabajados'], ['equipment', 'Equipamiento'], ['start', 'Posición inicial'], ['movement', 'Movimiento'], ['tips', 'Recomendaciones'], ['mistakes', 'Errores a evitar']];
function openEditor(id) {
  const r = state.routines.find(r => r.id === id);
  editor = { routine: r ? clone(r) : { id: uid(), name: 'Nueva rutina', subtitle: '', rounds: 2, cardio: { name: 'Bicicleta fija', minutes: 30, note: '' }, entries: [] },
    library: clone(state.exercises), images: {}, uploads: 0 };
  editor.routine.entries.forEach(entry => { entry.alternatives ??= []; });
  editorReturnFocus = document.activeElement;
  renderEditor();
}
const inputField = (label, path, value, type = 'text', attrs = '') => `<label class="field">${label}<input type="${type}" data-edit="${path}" value="${esc(value)}" ${attrs}></label>`;
function editorTarget(path) {
  const parts = path.split('.');
  const entry = editor.routine.entries[Number(parts[0])];
  const parameters = parts[1] === 'alt' ? entry.alternatives[Number(parts[2])] : entry;
  return { parameters, definition: editor.library[parameters.exerciseId], key: parts.at(-1) };
}
function imageEditor(e, path) {
  const current = e.image === undefined ? `builtin:${Object.hasOwn(ILLUSTRATIONS,e.id)?e.id:'generic'}` : e.image;
  return `<div class="image-editor">${imageButton(e,true)}<label class="field">Ilustración<select data-edit="${path}.image"><option value="" ${current===null?'selected':''}>Sin imagen</option>${current?.startsWith('asset:')?`<option value="${esc(current)}" selected>Imagen propia guardada</option>`:''}${Object.entries(ILLUSTRATIONS).map(([id,name])=>`<option value="builtin:${id}" ${current===`builtin:${id}`?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label class="secondary image-upload">${icon('upload')} Subir imagen propia<input type="file" accept="image/png,image/jpeg,image/webp" data-image-upload="${path}" aria-label="Subir imagen de ${esc(e.name)}"></label><p class="field-note">PNG, JPG o WebP. Se reduce para guardarla sin conexión. Usá imágenes propias o con permiso.</p></div>`;
}
function sharedNote(e) {
  const others = routinesUsing(state, e.id, editor.routine.id);
  return others.length ? `<p class="field-note shared-note">Ejercicio del catálogo, también usado en: ${others.map(r=>esc(r.name)).join(', ')}. Los cambios de nombre, ficha, imagen o medición se aplican en todas; series y objetivos son propios de esta rutina.</p>` : '';
}
function editorExercise(entry, index, altIndex = null) {
  const e = editor.library[entry.exerciseId];
  const path = altIndex===null ? String(index) : `${index}.alt.${altIndex}`;
  const alts = entry.alternatives ?? [];
  const alternatives = altIndex!==null ? '' : `<section class="alternatives-editor"><h4>Alternativas · ${alts.length}</h4><p class="field-note">Cada variante tiene sus propios parámetros. Un movimiento parecido no siempre es equivalente.</p>${alts.map((alt,ai)=>editorExercise(alt,index,ai)).join('')}<label class="field">Asociar ejercicio existente<select id="alt-library-${index}"><option value="">Elegí una alternativa</option>${Object.values(editor.library).filter(v=>v.id!==e.id&&!alts.some(a=>a.exerciseId===v.id)).map(v=>`<option value="${esc(v.id)}">${esc(v.name)} · ${esc(v.equipment)}</option>`).join('')}</select></label><div class="alternative-add-actions"><button type="button" class="secondary" data-action="add-alternative" data-index="${index}">Asociar seleccionado</button><button type="button" class="secondary" data-action="new-alternative" data-index="${index}">Crear alternativa</button>${(ALTERNATIVE_IDS[e.id]??[]).some(id=>!alts.some(a=>a.exerciseId===id))?`<button type="button" class="text-button" data-action="suggest-alternatives" data-index="${index}">Agregar sugeridas</button>`:''}</div></section>`;
  const actions = altIndex===null ? `<div class="reorder-actions"><button type="button" class="secondary" data-action="move-exercise" data-index="${index}" data-direction="-1" ${index===0?'disabled':''}>${icon('up')} Subir</button><button type="button" class="secondary" data-action="move-exercise" data-index="${index}" data-direction="1" ${index===editor.routine.entries.length-1?'disabled':''}>${icon('down')} Bajar</button><button type="button" class="text-button danger-text" data-action="remove-exercise" data-index="${index}">Quitar ejercicio</button></div>` : `<div class="reorder-actions"><button type="button" class="secondary" data-action="move-alternative" data-index="${index}" data-alt="${altIndex}" data-direction="-1" ${altIndex===0?'disabled':''}>Subir alternativa</button><button type="button" class="secondary" data-action="move-alternative" data-index="${index}" data-alt="${altIndex}" data-direction="1" ${altIndex===editor.routine.entries[index].alternatives.length-1?'disabled':''}>Bajar alternativa</button><button type="button" class="text-button danger-text" data-action="remove-alternative" data-index="${index}" data-alt="${altIndex}">Quitar alternativa</button></div>`;
  return `<details class="${altIndex===null?'editor-exercise':'alternative-editor'}" data-editor-path="${path}"><summary><span>${altIndex===null?`${index+1}.`:`Alternativa ${altIndex+1} ·`} ${esc(e.name)}</span><small>${entry.sets} series · ${esc(e.equipment)}</small></summary><div class="editor-exercise-body">${sharedNote(e)}${inputField('Nombre del ejercicio',`${path}.name`,e.name,'text','maxlength="120" required')}${imageEditor(e,path)}<div class="two-fields">${inputField('Series',`${path}.sets`,entry.sets,'number','min="1" max="20" inputmode="numeric" required')}<label class="field">Medición<select data-edit="${path}.measurement"><option value="reps" ${e.measurement==='reps'?'selected':''}>Repeticiones</option><option value="seconds" ${e.measurement==='seconds'?'selected':''}>Segundos</option></select></label></div>${inputField('Repeticiones o segundos previstos',`${path}.target`,entry.target,'number','min="1" max="10000" step="any" inputmode="decimal" required')}${inputField('Carga prevista · kg · opcional',`${path}.weight`,entry.weight??'','number','min="0" max="10000" step="any" inputmode="decimal"')}${inputField('Referencia (rango, por lado…)',`${path}.targetNote`,entry.targetNote,'text','maxlength="200"')}${editFields.map(([key,label])=>`<label class="field">${label}<textarea data-edit="${path}.${key}" maxlength="2000" rows="2">${esc(e[key])}</textarea></label>`).join('')}${actions}${alternatives}</div></details>`;
}
function renderEditor() {
  const r = editor.routine;
  const openPaths = [...document.querySelectorAll('#routine-form details[open]')].map(el=>el.dataset.editorPath).filter(Boolean);
  showModal(`${modalHeader('Editar rutina', 'LOS CAMBIOS SE APLICAN A FUTURAS SESIONES')}<form id="routine-form" novalidate>
    ${inputField('Nombre de la rutina', 'name', r.name, 'text', 'maxlength="120" required')}
    ${inputField('Descripción breve', 'subtitle', r.subtitle, 'text', 'maxlength="200"')}
    ${inputField('Vueltas del circuito', 'rounds', r.rounds, 'number', 'min="1" max="20" inputmode="numeric" required')}<p class="field-note">Cambiar las vueltas actualiza las series de todos los ejercicios. Podés ajustar cada uno después.</p>
    <div class="editor-group"><h3>Actividad aeróbica</h3>${inputField('Actividad', 'cardio.name', r.cardio.name, 'text', 'maxlength="120" required')}${inputField('Minutos previstos', 'cardio.minutes', r.cardio.minutes, 'number', 'min="0" max="1440" inputmode="decimal" required')}<label class="field">Indicaciones<textarea data-edit="cardio.note" maxlength="2000" rows="2">${esc(r.cardio.note)}</textarea></label></div>
    <div class="section-label"><h3>Ejercicios · ${r.entries.length}</h3></div><div class="editor-exercises">${r.entries.map((entry,i)=>editorExercise(entry,i)).join('')}</div>
    <div class="add-exercise-controls"><label class="field">Agregar desde tus ejercicios<select id="exercise-library"><option value="">Elegí un ejercicio</option>${Object.values(editor.library).filter(e => !r.entries.some(entry => entry.exerciseId === e.id)).map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</select></label><button type="button" class="secondary wide" data-action="add-library">Agregar seleccionado</button><button type="button" class="secondary wide" data-action="add-exercise">${icon('plus')} Crear ejercicio personalizado</button></div>
    <p class="field-note">Las fichas de ejercicios compartidos se actualizan en todas las rutinas futuras que los usen. Las sesiones guardadas y la sesión en curso conservan su copia.</p><p id="editor-error" role="alert"></p><div class="editor-footer"><button type="button" class="secondary" data-action="cancel-editor">Cancelar</button><button type="submit" class="primary">Guardar rutina</button></div>${state.routines.some(x => x.id === r.id) && state.routines.length > 1 ? `<button type="button" class="text-button danger-text wide" data-action="delete-routine">Eliminar esta rutina</button>` : ''}</form>`);
  openPaths.forEach(path=>{ const el=document.querySelector(`[data-editor-path="${path}"]`); if(el) el.open=true; });
}
function syncEditor(target) {
  const path = target.dataset.edit;
  if (!path) return;
  const [first, second] = path.split('.');
  const value = target.type === 'number' ? target.value === '' ? null : Number(target.value) : target.value;
  if (/^\d+$/.test(first)) {
    const {parameters,definition,key}=editorTarget(path);
    if (['sets','target','targetNote','weight'].includes(key)) parameters[key]=value;
    else definition[key]=key==='image' && value==='' ? null : value;
  } else if (first === 'cardio') editor.routine.cardio[second] = value;
  else {
    editor.routine[first] = value;
    if (first === 'rounds') editor.routine.entries.forEach(e => { e.sets = value; });
  }
}
function newExerciseDefinition() {
  return { id:uid(),name:'Nuevo ejercicio',measurement:'reps',muscles:'',equipment:'',start:'',movement:'',tips:'',mistakes:'',image:'builtin:generic' };
}
function download(text, filename) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function exportData() {
  if (!state) return;
  if (backupURL) URL.revokeObjectURL(backupURL);
  const blob = new Blob([exportBackup(state)], { type: 'application/json' });
  backupURL = URL.createObjectURL(blob);
  showModal(`${modalHeader('Tu respaldo está listo.', 'UNA COPIA COMPLETA')}<p>Incluye ${state.routines.length} rutinas, ${state.sessions.length} sesiones y todos tus ejercicios y preferencias${state.activeSession ? ', incluida la sesión pendiente' : ''}.</p><a id="backup-save-link" class="primary wide" download="gym-tracker-backup-${localDate()}.json" href="${backupURL}">${icon('download')} Guardar archivo JSON</a><p class="field-note" style="margin-top:16px">Elegí dónde guardarlo y verificá que el archivo aparezca en Archivos o en tu nube. Si Safari abre una vista previa, usá Compartir → Guardar en Archivos.</p>`);
  $('#backup-save-link').addEventListener('click', () => {
    state.settings.lastBackupAt = new Date().toISOString();
    if (persist()) render();
  });
}
function showSettings() {
  showModal(`${modalHeader('Tus datos, con vos.', 'RESPALDOS Y AYUDA')}<div class="settings-intro">${icon('shield')}<p>Rutinas e historial se guardan únicamente en este navegador o app instalada. No se sincronizan entre dispositivos.</p></div><section class="settings-section"><h3>Una copia para quedarte tranquilo</h3><p>Guardá un respaldo en Archivos, iCloud Drive o Google Drive. Borrar los datos de Safari, cambiar de dirección web o perder el dispositivo puede eliminar tus registros.</p><button class="primary wide" data-action="export">${icon('download')} Exportar respaldo JSON</button><button class="secondary wide" data-action="import">${icon('upload')} Importar respaldo</button><p class="field-note">${state?.settings.lastBackupAt ? `Última exportación solicitada: ${dateLabel(state.settings.lastBackupAt.slice(0, 10))}. Verificá que el archivo se haya guardado.` : 'Todavía no solicitaste una exportación en este dispositivo.'}</p></section><section class="settings-section"><h3>Instalar en iPhone</h3><ol><li>Abrí esta dirección en Safari o Chrome.</li><li>Tocá Compartir y luego «Agregar a pantalla de inicio» (en Chrome, Compartir está en la barra de direcciones).</li><li>Si aparece, dejá activado «Abrir como app web».</li><li>Abrí el icono con conexión una vez. Cuando diga «Disponible sin conexión», ya podés usarla en el gimnasio.</li></ol><p>Safari, Chrome y la app instalada guardan datos por separado: usá siempre la misma. Si ya registraste sesiones en Safari, exportalas e importalas desde el icono instalado.</p></section><section class="settings-section"><h3>Estado de la aplicación</h3><p id="offline-status">Comprobando disponibilidad sin conexión…</p><p id="storage-status"></p><button class="secondary" data-action="check-update">Buscar actualizaciones</button><p class="field-note">Actualizar conserva tus datos en esta misma dirección. Los cambios sin guardar del editor de rutinas deben guardarse primero.</p></section><p class="microcopy">Gym Tracker ${APP_VERSION} · Las rutinas iniciales son editables.<br>Adaptá el entrenamiento a cómo te sientas; si un movimiento duele, detenelo.</p>`);
  updateOfflineStatus();
  updateStorageStatus();
}
// Ask the browser to exempt our data from automatic cleanup. WebKit usually grants it to apps added to the home screen.
let storagePersisted = null;
async function requestPersistentStorage() {
  try {
    if (!navigator.storage?.persist) return;
    storagePersisted = await navigator.storage.persisted() || await navigator.storage.persist();
  } catch { storagePersisted = null; }
  updateStorageStatus();
}
function updateStorageStatus() {
  const el = $('#storage-status');
  if (!el) return;
  el.textContent = storagePersisted === true ? 'Almacenamiento protegido: el navegador no debería borrar tus datos automáticamente.'
    : storagePersisted === false ? 'Almacenamiento no protegido: el navegador puede borrar los datos si no usás la app por un tiempo. Instalala en la pantalla de inicio y exportá respaldos.'
    : '';
}
let offlineReady = false;
function updateOfflineStatus() {
  if ($('#offline-status')) $('#offline-status').textContent = offlineReady ? 'Disponible sin conexión en este dispositivo.' : 'La carga sin conexión aún no está confirmada. Mantené la app abierta con Internet unos instantes.';
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  try {
    if (['set-done', 'round', 'cardio-done', 'alternatives'].includes(action) && app.querySelector('[aria-invalid="true"]')) throw new Error('Revisá los campos marcados antes de completar actividades.');
    if (action === 'zoom-image') zoomImage(button);
    if (action === 'close-image') imageModal.close();
    if (action === 'alternatives') openAlternatives(Number(button.dataset.exercise),button.dataset.set===undefined?null:Number(button.dataset.set));
    if (action === 'apply-alternative') {
      const ei=Number(button.dataset.exercise), scope=$('#substitution-scope').value;
      const si=scope==='all'?null:Number(scope);
      const variantId=button.dataset.catalog?$('#catalog-choice').value:button.dataset.variant;
      if(!variantId) throw new Error('Elegí un ejercicio del catálogo.');
      const alreadyDone=si!==null&&state.activeSession.exercises[ei].sets[si].done;
      if(alreadyDone&&!await confirmAction('¿Corregir esta serie completada?','Se reemplazarán sus valores por los de la variante elegida y la serie quedará sin completar. Las demás series se conservan.','Cambiar serie')) { openAlternatives(ei,si); return; }
      const previous=clone(state.activeSession);
      substituteExercise(state,ei,variantId,si,alreadyDone);
      if(!persist()) { state.activeSession=previous; return; }
      closeModal(); renderSession(); notify('Variante aplicada solo a esta sesión. Revisá sus valores antes de continuar.');
    }
    if (action === 'close') { if (editor && $('#routine-form')) { if (!await confirmAction('¿Cerrar sin guardar?', 'Los cambios de esta rutina no se guardarán.', 'Cerrar')) { renderEditor(); return; } editor = null; } closeModal(); }
    if (action === 'settings') showSettings();
    if (action === 'select') { selectedId = button.dataset.id; state.settings.lastRoutineId = selectedId; persist(); render(); }
    if (action === 'start') { startSession(state, selectedId); resumed = true; persist(); render(); window.scrollTo(0, 0); }
    if (action === 'resume') { resumed = true; render(); window.scrollTo(0, 0); }
    if (action === 'exercise-info') { const e = state.exercises[button.dataset.id]; showModal(`${modalHeader(esc(e.name), 'FICHA DEL EJERCICIO')}${imageButton(e,true)}${exerciseDescription(e)}`); }
    if (action === 'cardio-done') {
      const c = state.activeSession.cardio;
      if (!c.done && !(cardioSeconds(c) > 0)) throw new Error('Registrá la duración realizada antes de completar.');
      c.done = !c.done; persist(); renderSession();
    }
    if (action === 'set-done') {
      const set = state.activeSession.exercises[button.dataset.exercise].sets[button.dataset.set];
      setCompleted(set, !set.done); persist();
      button.classList.toggle('checked', set.done); button.setAttribute('aria-pressed', String(set.done));
      button.closest('.set-row').classList.toggle('completed', set.done); updateProgress();
    }
    if (action === 'round') { completeRound(state.activeSession, Number(button.dataset.index)); persist(); renderSession(); }
    if (action === 'finish') {
      if (document.querySelector('[aria-invalid="true"]')) throw new Error('Revisá los campos marcados antes de guardar.');
      const p = progress(state.activeSession);
      if (p.completed !== p.total && !await confirmAction('¿Guardar la sesión parcial?', 'Las actividades sin marcar quedarán registradas como sin completar.', 'Guardar sesión')) return;
      const previous = clone(state);
      finishSession(state);
      if (!persist()) { state = previous; return; }
      resumed = false; location.hash = 'historial'; render(); window.scrollTo(0, 0); notify('Sesión guardada. Un entrenamiento más en tu recorrido.');
    }
    if (action === 'cancel' || action === 'restart') {
      const active = clone(state.activeSession);
      const restart = action === 'restart';
      if (!await confirmAction(restart ? '¿Reiniciar esta sesión?' : '¿Descartar esta sesión?', 'Se borrarán los registros de la sesión en curso. Tu historial se conserva.', restart ? 'Reiniciar' : 'Descartar')) return;
      const previous = clone(state);
      state.activeSession = null;
      if (restart) {
        state.activeSession = restartSessionSnapshot(active);
      }
      if (!persist()) { state = previous; return; }
      resumed = restart; render(); notify(restart ? 'Sesión reiniciada.' : 'Sesión descartada.');
    }
    if (action === 'session-detail') showSession(button.dataset.id);
    if (action === 'export') exportData();
    if (action === 'raw-backup') download(store?.lastRaw ?? localStorage.getItem(STORAGE_KEY) ?? '{}', `gym-tracker-recovery-${localDate()}.json`);
    if (action === 'import') $('#import-file').click();
    if (action === 'new-routine') openEditor();
    if (action === 'edit-routine') openEditor(button.dataset.id);
    if (action === 'cancel-editor') { editor = null; closeModal(); }
    if (action === 'add-exercise' || action === 'add-library') {
      if (editor.routine.entries.length >= 100) throw new Error('Cada rutina admite hasta 100 ejercicios.');
      const existing = $('#exercise-library').value;
      if (action === 'add-library' && !existing) throw new Error('Elegí un ejercicio de la lista.');
      const e = action === 'add-library' ? editor.library[existing] : newExerciseDefinition();
      editor.library[e.id]=e; editor.routine.entries.push({ ...alternativeParameters(e.id,editor.routine.rounds), alternatives:[] }); renderEditor();
      const added = $('.editor-exercise:last-child'); added.open = true; added.querySelector('input').focus();
    }
    if (action === 'remove-exercise') { const i = Number(button.dataset.index); editor.routine.entries.splice(i, 1); renderEditor(); }
    if (action === 'move-exercise') {
      const i = Number(button.dataset.index), j = i + Number(button.dataset.direction);
      const array=editor.routine.entries; [array[i], array[j]] = [array[j], array[i]];
      renderEditor(); const moved = document.querySelectorAll('.editor-exercise')[j]; moved.open = true; moved.querySelector('summary').focus();
    }
    if (['add-alternative','new-alternative','suggest-alternatives'].includes(action)) {
      const i=Number(button.dataset.index),entry=editor.routine.entries[i];
      const choices=action==='suggest-alternatives'?(ALTERNATIVE_IDS[entry.exerciseId]??[]).filter(id=>!entry.alternatives.some(a=>a.exerciseId===id)):[action==='add-alternative'?$(`#alt-library-${i}`).value:null];
      if(action==='add-alternative'&&!choices[0]) throw new Error('Elegí una alternativa para asociar.');
      if(entry.alternatives.length+choices.length>20) throw new Error('Cada ejercicio admite hasta 20 alternativas.');
      const catalog=alternativeDefinitions();
      choices.forEach(id=>{
        const e=id?(editor.library[id]??catalog[id]):newExerciseDefinition();
        if(!e||e.id===entry.exerciseId||entry.alternatives.some(a=>a.exerciseId===e.id)) throw new Error('La alternativa ya está asociada o no es válida.');
        editor.library[e.id]=e; entry.alternatives.push(alternativeParameters(e.id,entry.sets));
      });
      renderEditor();
      const primary=document.querySelector(`[data-editor-path="${i}"]`); primary.open=true;
      const added=document.querySelector(`[data-editor-path="${i}.alt.${entry.alternatives.length-1}"]`); added.open=true; added.querySelector('input').focus();
    }
    if(action==='remove-alternative') { editor.routine.entries[Number(button.dataset.index)].alternatives.splice(Number(button.dataset.alt),1); renderEditor(); }
    if(action==='move-alternative') {
      const i=Number(button.dataset.index),ai=Number(button.dataset.alt),next=ai+Number(button.dataset.direction),array=editor.routine.entries[i].alternatives;
      [array[ai],array[next]]=[array[next],array[ai]]; renderEditor();
      const moved=document.querySelector(`[data-editor-path="${i}.alt.${next}"]`); moved.open=true; moved.querySelector('summary').focus();
    }
    if (action === 'delete-routine') {
      const id = editor.routine.id;
      if (!await confirmAction('¿Eliminar esta rutina?', 'Los entrenamientos guardados y la sesión en curso se conservan completos.', 'Eliminar rutina')) { renderEditor(); return; }
      const previous = clone(state);
      state.routines = state.routines.filter(r => r.id !== id);
      if (state.settings.lastRoutineId === id) state.settings.lastRoutineId = state.routines[0].id;
      if (!persist()) { state = previous; renderEditor(); return; }
      editor = null; closeModal(); render();
    }
    if (action === 'check-update') {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (!registration) throw new Error('Las actualizaciones requieren HTTPS y una conexión disponible.');
      await registration.update();
      notify(registration.waiting ? 'Nueva versión lista. Tocá Actualizar.' : 'Comprobación solicitada. Se avisará si hay una versión nueva.');
    }
  } catch (error) { notify(error.message); }
});

document.addEventListener('input', event => {
  const t = event.target;
  if (t.dataset.edit) { syncEditor(t); return; }
  if (!state?.activeSession || !resumed || !app.contains(t)) return;
  const s = state.activeSession;
  try {
    if (t.dataset.field) {
      const set = s.exercises[t.dataset.exercise].sets[t.dataset.set];
      const value = numeric(t.value);
      if (t.dataset.field === 'value' && set.done && !(value > 0)) { set.done = false; renderAfterInput(t); }
      set[t.dataset.field] = value;
    } else if (t.dataset.duration) {
      const parts=Object.fromEntries([...app.querySelectorAll('[data-duration]')].map(input=>[input.dataset.duration,input.value]));
      const total=durationFromParts(parts);
      setCardioDuration(s.cardio,total);
      app.querySelectorAll('[data-duration]').forEach(input=>input.removeAttribute('aria-invalid'));
      if(!s.cardio.done) { const b=$('[data-action="cardio-done"]'); b.classList.remove('checked'); b.setAttribute('aria-pressed','false'); b.innerHTML=`${icon('check')} Marcar completado`; $('.cardio-card').classList.remove('done'); updateProgress(); }
    } else if(t.dataset.cardioField) {
      s.cardio[t.dataset.cardioField]=numeric(t.value,t.dataset.cardioField==='calories'?100000:10000);
    } else if (t.id === 'session-date') {
      if (!t.value || !t.validity.valid) throw new Error('Ingresá una fecha válida.');
      s.date = t.value;
    } else if (t.id === 'effort') s.effort = t.value ? Number(t.value) : null;
    else if (t.id === 'session-notes') s.notes = t.value;
    else return;
    t.removeAttribute('aria-invalid');
    persist();
  } catch (error) { t.setAttribute('aria-invalid', 'true'); notify(error.message); }
});
function renderAfterInput(input) {
  const row = input.closest('.set-row'); row.classList.remove('completed');
  const button = row.querySelector('.set-check'); button.classList.remove('checked'); button.setAttribute('aria-pressed', 'false'); updateProgress();
}
document.addEventListener('change', event => {
  if (event.target.dataset.edit === 'rounds') { renderEditor(); $('[data-edit="rounds"]').focus(); }
  if (event.target.dataset.edit?.endsWith('.image')) renderEditor();
});
document.addEventListener('change',async event=>{
  const path=event.target.dataset.imageUpload;
  if(!path||!editor) return;
  const file=event.target.files[0]; event.target.value='';
  if(!file) return;
  const draft=editor, {definition}=editorTarget(`${path}.image`);
  draft.uploads++;
  try {
    const data=await prepareImage(file);
    if(editor!==draft) return;
    const id=uid(); draft.images[id]=data; definition.image=`asset:${id}`;
    renderEditor(); notify('Imagen preparada. Guardá la rutina para conservarla.');
  } catch(error) { notify(error.message); }
  finally { draft.uploads--; }
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'routine-form') return;
  event.preventDefault();
  const form = event.target;
  if (!form.reportValidity()) return;
  try {
    if(editor.uploads) throw new Error('Esperá a que termine de procesarse la imagen.');
    const previous = clone(state);
    editor.routine.name = editor.routine.name.trim();
    Object.values(editor.library).forEach(e => { e.name = e.name.trim(); });
    saveRoutine(state, editor.routine, Object.values(editor.library), editor.images);
    if (!persist()) { state = previous; return; }
    editor = null; closeModal(); editorReturnFocus?.focus(); render(); notify('Rutina guardada. Tu historial se conserva.');
  } catch (error) { $('#editor-error').textContent = error.message; }
});
$('#import-file').addEventListener('change', async event => {
  const file = event.target.files[0]; event.target.value = '';
  if (!file) return;
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error('El respaldo supera el máximo de 10 MB.');
    const imported = parseBackup(await file.text());
    const ok = await confirmAction('¿Reemplazar los datos de este dispositivo?', `El respaldo contiene ${imported.routines.length} rutinas y ${imported.sessions.length} sesiones${imported.activeSession ? ', más una sesión pendiente' : ''}. Reemplazará tus datos actuales. Exportá una copia antes si querés conservarlos.`, 'Importar y reemplazar');
    if (!ok) return;
    const previous = state;
    // In recovery mode preserve the corrupted raw data until the user explicitly approves replacement.
    if (fatal) store = new Store(window.localStorage), store.lastRaw = localStorage.getItem(STORAGE_KEY);
    state = imported;
    if (!persist()) { state = previous; return; }
    fatal = false; resumed = false; editor = null; selectedId = state.settings.lastRoutineId; render(); notify('Respaldo importado.');
  } catch (error) { notify(error.message); }
});
$('#settings-button').addEventListener('click', showSettings);
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); app.focus({ preventScroll: true }); });
window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY || event.key === null) {
    $('#save-error').hidden = false;
    $('#save-error').innerHTML = 'Los datos cambiaron en otra pestaña. Exportá lo que tengas abierto y recargá antes de continuar. <button data-action="export">Exportar</button>';
  }
});
modal.addEventListener('cancel', event => {
  if (editor && $('#routine-form')) { event.preventDefault(); $('[data-action="close"]').click(); }
});
render();
if (!fatal) requestPersistentStorage();

// App-shell cache is versioned independently from personal data. Updates never clear localStorage.
if ('serviceWorker' in navigator && window.isSecureContext) {
  let waitingWorker;
  let updating = false;
  const offerUpdate = registration => {
    waitingWorker = registration.waiting;
    $('#update-banner').hidden = !(waitingWorker && navigator.serviceWorker.controller);
  };
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(registration => {
    offerUpdate(registration);
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => { if (installing.state === 'installed') offerUpdate(registration); });
    });
    navigator.serviceWorker.ready.then(() => { offlineReady = true; updateOfflineStatus(); });
  }).catch(() => notify('No se pudo preparar el modo sin conexión. Volvé a abrir con Internet.'));
  $('#update-button').addEventListener('click', () => {
    if (editor && $('#routine-form')) { notify('Guardá o cancelá los cambios de la rutina antes de actualizar.'); return; }
    if (fatal || !persist()) return;
    updating = true; waitingWorker?.postMessage({ type: 'SKIP_WAITING' });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) location.reload(); });
}
