// Original exercise library. Alternatives are editable options, not exact equivalents.
export const ILLUSTRATIONS = {
  'chest-press': 'Press de pecho en máquina', 'seated-row': 'Remo sentado',
  'lateral-raise': 'Elevaciones laterales', triceps: 'Tríceps en polea', plank: 'Plancha abdominal',
  pulldown: 'Jalón al pecho', 'incline-press': 'Press inclinado de pecho',
  'shoulder-press': 'Press de hombros', biceps: 'Curl de bíceps', 'bird-dog': 'Bird dog',
  'db-chest': 'Press con mancuernas en banco', 'db-row': 'Remo con mancuerna y apoyo',
  'seated-lateral': 'Elevaciones laterales sentado', 'db-triceps': 'Extensión de tríceps con mancuerna',
  'knee-plank': 'Plancha con rodillas apoyadas', 'db-incline': 'Press inclinado con mancuernas',
  'db-shoulders': 'Press sentado con mancuernas', 'hammer-curl': 'Curl martillo', 'dead-bug': 'Dead bug',
  generic: 'Imagen personalizable'
};
export const ALTERNATIVE_IDS = {
  'chest-press': ['db-chest'], 'seated-row': ['db-row'], 'lateral-raise': ['seated-lateral'],
  triceps: ['db-triceps'], plank: ['knee-plank'], pulldown: ['db-row'],
  'incline-press': ['db-incline'], 'shoulder-press': ['db-shoulders'],
  biceps: ['hammer-curl'], 'bird-dog': ['dead-bug']
};
const rows = [
  ['db-chest', 'Pectorales, tríceps y hombros', 'Banco plano y mancuernas', 'Acostate en el banco con los pies apoyados y las mancuernas cerca del pecho.', 'Empujá las mancuernas hacia arriba y volvé lentamente hasta un rango cómodo.', 'Mantené los apoyos estables y elegí la carga de este ejercicio de forma independiente.', 'Evitar rebotar al bajar o arquear la espalda.'],
  ['db-row', 'Espalda y bíceps', 'Banco y una mancuerna', 'Apoyá una mano y una rodilla en el banco, con la espalda estable y el otro pie en el suelo.', 'Llevá la mancuerna hacia el costado del torso y bajá con control. Alterná de lado.', 'Es un tirón horizontal: al sustituir un jalón, el patrón de movimiento cambia.', 'Evitar girar el tronco o tirar con impulso.'],
  ['seated-lateral', 'Deltoides laterales', 'Banco y mancuernas', 'Sentate con los pies apoyados y los brazos a los costados.', 'Elevá los brazos hacia los costados hasta una altura cómoda y regresá lentamente.', 'Mantené el torso estable y los codos ligeramente flexionados.', 'Evitar encoger los hombros o balancearse.'],
  ['db-triceps', 'Tríceps', 'Banco y una mancuerna', 'Sentate con el torso estable y sujetá una mancuerna con ambas manos sobre la cabeza.', 'Flexioná los codos para bajar la mancuerna por detrás de la cabeza dentro de un rango cómodo; extendé con control.', 'Mantené la espalda estable. Si la posición sobre la cabeza resulta incómoda, elegí otra alternativa.', 'Evitar arquear la espalda o forzar el recorrido.'],
  ['knee-plank', 'Abdomen y estabilidad del tronco', 'Colchoneta', 'Apoyá los antebrazos y las rodillas en la colchoneta.', 'Sostené una alineación cómoda entre cabeza, tronco y rodillas.', 'Respirá normalmente y regulá el tiempo a tu comodidad.', 'Evitar hundir la zona lumbar o contener la respiración.'],
  ['db-incline', 'Pectorales, hombros y tríceps', 'Banco inclinado y mancuernas', 'Apoyá la espalda en el banco inclinado y los pies en el suelo.', 'Desde la altura del pecho, empujá las mancuernas hacia arriba y regresá lentamente.', 'Usá un recorrido cómodo y una carga propia de esta variante.', 'Evitar rebotar o despegar la espalda del respaldo.'],
  ['db-shoulders', 'Deltoides y tríceps', 'Banco con respaldo y mancuernas', 'Sentate con la espalda apoyada y las mancuernas a la altura de los hombros.', 'Empujá hacia arriba hasta un rango cómodo y regresá con control.', 'Mantené los pies apoyados y una respiración continua.', 'Evitar arquear la espalda o usar impulso de las piernas.'],
  ['hammer-curl', 'Bíceps y antebrazos', 'Mancuernas', 'De pie, con los brazos a los costados y las palmas enfrentadas.', 'Flexioná los codos sin girar las palmas y bajá lentamente.', 'Mantené los codos cerca del cuerpo y el torso estable.', 'Evitar balancearse o levantar los hombros.'],
  ['dead-bug', 'Estabilidad abdominal y del tronco', 'Colchoneta', 'Acostate boca arriba, con brazos hacia arriba y caderas y rodillas flexionadas.', 'Alejá lentamente un brazo y la pierna contraria, volvé y alterná de lado.', 'Usá un recorrido que te permita mantener el tronco estable. Registrá las repeticiones por lado.', 'Evitar arquear la espalda o acelerar el movimiento.']
];
export function alternativeDefinitions() {
  return Object.fromEntries(rows.map(([id, muscles, equipment, start, movement, tips, mistakes]) => [id, {
    id, name: ILLUSTRATIONS[id], muscles, equipment, start, movement, tips, mistakes,
    measurement: id === 'knee-plank' ? 'seconds' : 'reps', image: `builtin:${id}`
  }]));
}
export function alternativeParameters(exerciseId, sets = 2) {
  return { exerciseId, sets, target: exerciseId === 'knee-plank' ? 20 : exerciseId === 'dead-bug' ? 8 : 12,
    weight: null, targetNote: ['db-row', 'dead-bug'].includes(exerciseId) ? 'Por lado · ajustable' : '' };
}
