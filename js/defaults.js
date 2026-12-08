import { ALTERNATIVE_IDS, alternativeDefinitions, alternativeParameters } from './catalog.js';
export const SCHEMA_VERSION = 2;
export const APP_VERSION = '1.2.0';

const descriptions = [
  ['chest-press', 'Press de pecho en máquina', 'Pectorales, tríceps y hombros', 'Máquina de press de pecho', 'Sentate con la espalda apoyada y las empuñaduras a la altura del pecho.', 'Empujá hacia adelante y regresá lentamente.', 'Mantené los pies apoyados y usá una carga cómoda.', 'Evitar despegar la espalda o bloquear bruscamente los codos.'],
  ['seated-row', 'Remo sentado', 'Espalda y bíceps', 'Polea baja con asiento', 'Sentate frente a la polea, con los pies apoyados y el torso estable.', 'Llevá las empuñaduras hacia el abdomen y volvé con control.', 'Mantené los hombros relajados y respiración continua.', 'Evitar balancear el torso o tirar con impulso.'],
  ['lateral-raise', 'Elevaciones laterales', 'Deltoides laterales', 'Dos mancuernas livianas', 'De pie, con los brazos a los costados y los codos ligeramente flexionados.', 'Elevá los brazos hacia los costados hasta una altura cómoda, aproximadamente la de los hombros.', 'Subí y bajá lentamente, sin encoger los hombros.', 'Evitar impulso del cuerpo o elevar por encima de un rango cómodo.'],
  ['triceps', 'Tríceps en polea', 'Tríceps', 'Polea alta y barra o cuerda', 'De pie frente a la polea, con los codos cerca del cuerpo.', 'Extendé los antebrazos hacia abajo y regresá con control.', 'Mantené el torso estable y los hombros relajados.', 'Evitar separar los codos o usar el peso del cuerpo.'],
  ['plank', 'Plancha abdominal', 'Abdomen y estabilidad del tronco', 'Colchoneta', 'Apoyá antebrazos y puntas de pies, con los codos debajo de los hombros.', 'Sostené el cuerpo alineado durante el tiempo que resulte cómodo.', 'Respirá normalmente y adaptá el apoyo si hace falta.', 'Evitar contener la respiración o hundir la zona lumbar.'],
  ['pulldown', 'Jalón al pecho', 'Dorsales y bíceps', 'Polea alta con asiento', 'Sentate con los muslos sujetos y tomá la barra con un agarre cómodo.', 'Llevá la barra hacia la parte superior del pecho y regresá lentamente.', 'Mantené el torso estable y los hombros alejados de las orejas.', 'Evitar llevar la barra detrás de la nuca o tirar con impulso.'],
  ['incline-press', 'Press inclinado de pecho', 'Pectorales y hombros', 'Máquina inclinada o banco inclinado y mancuernas', 'Apoyá la espalda en el respaldo inclinado y los pies en el suelo.', 'Empujá las empuñaduras o mancuernas y regresá con control.', 'Usá un recorrido cómodo y mantené la espalda apoyada.', 'Evitar arquear exageradamente la espalda o rebotar al bajar.'],
  ['shoulder-press', 'Press de hombros', 'Deltoides y tríceps', 'Máquina o mancuernas', 'Con la espalda estable, ubicá las empuñaduras a la altura de los hombros.', 'Empujá hacia arriba y regresá lentamente.', 'Mantené un rango cómodo y una respiración continua.', 'Evitar impulso de piernas o arquear la espalda.'],
  ['biceps', 'Curl de bíceps', 'Bíceps', 'Mancuernas', 'De pie, con el torso estable, los brazos a los costados y las palmas hacia adelante.', 'Flexioná los codos para levantar las mancuernas y bajá lentamente.', 'Mantené los codos cerca del cuerpo.', 'Evitar balancear el torso o levantar los hombros.'],
  ['bird-dog', 'Bird dog', 'Estabilidad abdominal y lumbar', 'Colchoneta', 'En cuatro apoyos, ubicá manos bajo hombros y rodillas bajo caderas.', 'Extendé un brazo y la pierna contraria, regresá y alterná de lado.', 'Movete lentamente, manteniendo la pelvis estable.', 'Evitar girar el tronco o elevar excesivamente la pierna.']
];

export function createDefaults() {
  const exercises = Object.fromEntries(descriptions.map(([id, name, muscles, equipment, start, movement, tips, mistakes]) => [id, {
    id, name, muscles, equipment, start, movement, tips, mistakes,
    measurement: id === 'plank' ? 'seconds' : 'reps', image: `builtin:${id}`
  }]));
  const entry = id => ({ exerciseId: id, sets: 2, target: id === 'plank' ? 20 : id === 'bird-dog' ? 8 : 12,
    targetNote: id === 'plank' ? '20–30 segundos' : id === 'bird-dog' ? 'Por lado · ajustable' : '12–15 repeticiones',
    weight: null, alternatives: (ALTERNATIVE_IDS[id] ?? []).map(alt => alternativeParameters(alt)) });
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { lastRoutineId: 'day-1', lastBackupAt: null },
    exercises: { ...exercises, ...alternativeDefinitions() },
    images: {},
    routines: [
      { id: 'day-1', name: 'Día 1', subtitle: 'Empuje, espalda y estabilidad', rounds: 2, cardio: { name: 'Bicicleta fija', minutes: 30, note: 'Intensidad moderada: un ritmo que te permita conversar.' }, entries: ['chest-press', 'seated-row', 'lateral-raise', 'triceps', 'plank'].map(entry) },
      { id: 'day-2', name: 'Día 2', subtitle: 'Tren superior y control', rounds: 2, cardio: { name: 'Bicicleta fija', minutes: 30, note: 'Variaciones moderadas según cómo te sientas y tu recuperación.' }, entries: ['pulldown', 'incline-press', 'shoulder-press', 'biceps', 'bird-dog'].map(entry) }
    ],
    sessions: [],
    activeSession: null,
    lastValues: {}
  };
}
