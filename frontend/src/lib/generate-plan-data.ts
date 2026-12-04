// Datos curados del generador de rutinas (lib/generate-plan.ts). Solo datos: ajustar un ejercicio
// o una sesión es editar este archivo. Cada hueco lista ids del catálogo en orden de preferencia;
// el generador toma el primero que el equipo activo permita.

export interface Slot {
  /** Nombre del hueco, para mensajes. */
  name: string
  /** Compuesto (más pesado, menos repeticiones) o aislamiento. */
  compound: boolean
  ids: string[]
}

export const SLOTS: Record<string, Slot> = {
  press: { name: 'Press horizontal', compound: true, ids: ['0025', '0289', '0577', '0748', '0662'] },
  incline: { name: 'Press inclinado', compound: true, ids: ['0047', '0314', '1299', '0757'] },
  fly: { name: 'Aperturas', compound: false, ids: ['1030', '0308', '0171', '3868'] },
  dip: { name: 'Fondos', compound: true, ids: ['0251', '1451'] },
  ohp: { name: 'Press vertical', compound: true, ids: ['0405', '0603', '0091', '0766'] },
  lateral: { name: 'Elevación lateral', compound: false, ids: ['0334', '0178', '0584'] },
  rear: { name: 'Deltoide posterior', compound: false, ids: ['0602', '5609', '0383'] },
  pulldown: { name: 'Jalón vertical', compound: true, ids: ['0198', '2291', '0579', '0652', '0017'] },
  row: { name: 'Remo horizontal', compound: true, ids: ['0861', '1350', '0606', '0293', '0027', '9698'] },
  biceps: { name: 'Bíceps', compound: false, ids: ['0294', '0313', '0318', '0868', '0031', '0592'] },
  triceps: { name: 'Tríceps', compound: false, ids: ['0200', '0201', '0194', '0607', '0061'] },
  shrug: { name: 'Trapecio', compound: false, ids: ['0406', '0095'] },
  squat: { name: 'Sentadilla', compound: true, ids: ['0043', '0770', '1760', '1039', '5516'] },
  legpress: { name: 'Prensa', compound: true, ids: ['0739', '2267', '0760'] },
  hinge: { name: 'Bisagra de cadera', compound: true, ids: ['0085', '1459', '0032', '6552'] },
  hipthrust: { name: 'Hip thrust', compound: true, ids: ['1060', '2146', '3110', '4742'] },
  unilateral: { name: 'Unilateral de pierna', compound: true, ids: ['2290', '4295', '0336', '0431'] },
  legcurl: { name: 'Curl femoral', compound: false, ids: ['0586', '0599', '1547'] },
  legext: { name: 'Extensión de cuádriceps', compound: false, ids: ['0585', '5664'] },
  calfStand: { name: 'Pantorrilla de pie', compound: false, ids: ['0605', '1372', '0417'] },
  calfSeat: { name: 'Pantorrilla sentado', compound: false, ids: ['0594', '1379'] },
  abs: { name: 'Abdomen', compound: false, ids: ['0175', '1452', '0472', '0274'] }
}

export interface Template {
  name: string
  /** Huecos por prioridad: si la sesión es corta se recorta desde el final. */
  slots: string[]
}

const FB_A: Template = { name: 'Cuerpo completo A', slots: ['squat', 'press', 'row', 'ohp', 'legcurl', 'triceps', 'abs', 'calfStand', 'biceps', 'lateral'] }
const FB_B: Template = { name: 'Cuerpo completo B', slots: ['hinge', 'incline', 'pulldown', 'lateral', 'legpress', 'biceps', 'triceps', 'abs', 'calfSeat', 'rear'] }
const FB_C: Template = { name: 'Cuerpo completo C', slots: ['unilateral', 'dip', 'row', 'rear', 'hipthrust', 'ohp', 'triceps', 'biceps', 'abs', 'calfStand'] }
const UPPER_A: Template = { name: 'Torso A', slots: ['press', 'row', 'ohp', 'pulldown', 'fly', 'lateral', 'rear', 'biceps', 'triceps', 'shrug'] }
const UPPER_B: Template = { name: 'Torso B', slots: ['incline', 'pulldown', 'row', 'ohp', 'dip', 'lateral', 'rear', 'biceps', 'triceps', 'row'] }
const LOWER_A: Template = { name: 'Pierna A', slots: ['squat', 'legpress', 'unilateral', 'legext', 'legcurl', 'calfStand', 'abs', 'hipthrust', 'calfSeat', 'hinge'] }
const LOWER_B: Template = { name: 'Pierna B', slots: ['hinge', 'hipthrust', 'unilateral', 'legcurl', 'legpress', 'calfSeat', 'abs', 'squat', 'legext', 'calfStand'] }
const PUSH: Template = { name: 'Empuje', slots: ['press', 'incline', 'ohp', 'lateral', 'triceps', 'dip', 'fly', 'triceps'] }
const PULL: Template = { name: 'Tirón', slots: ['pulldown', 'row', 'rear', 'biceps', 'row', 'pulldown', 'shrug', 'biceps'] }

/** Sesiones de la semana según los días de entrenamiento (2 a 6). */
export const TEMPLATES: Record<number, Template[]> = {
  2: [FB_A, FB_B],
  3: [FB_A, FB_B, FB_C],
  4: [UPPER_A, LOWER_A, UPPER_B, LOWER_B],
  5: [UPPER_A, LOWER_A, PUSH, PULL, LOWER_B],
  6: [PUSH, PULL, LOWER_A, PUSH, PULL, LOWER_B]
}

/** Las mismas sesiones empezando por pierna (de 4 días en adelante; con menos no hay torso y pierna separados). */
export const LEGS_FIRST: Record<number, Template[]> = {
  4: [LOWER_A, UPPER_A, LOWER_B, UPPER_B],
  5: [LOWER_A, UPPER_A, PUSH, PULL, LOWER_B],
  6: [LOWER_A, PUSH, PULL, LOWER_B, PUSH, PULL]
}
