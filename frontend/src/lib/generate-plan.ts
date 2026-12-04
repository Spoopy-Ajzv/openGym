// Generador de rutinas sin IA y sin red: arma un plan de la semana desde una lista curada de
// ejercicios (generate-plan-data.ts) y lo que el equipo activo permite. Puro y determinista: la
// misma entrada y la misma semilla dan el mismo plan. La salida es el bundle que aplica
// applyCreatedPlan (lib/coach.js), así que entra como cualquier plan importado.
import { SLOTS, TEMPLATES, LEGS_FIRST } from './generate-plan-data.ts'

export type Goal = 'muscle' | 'strength' | 'general' | 'fatloss'
export type Level = 'beginner' | 'intermediate' | 'advanced'

/** Lo mínimo que se lee de un ejercicio del catálogo (EXIDX): `hd` = solo se sostiene. */
export interface GenEx { id: string; hd?: unknown }

export interface GenOptions {
  /** Días de entrenamiento por semana, 2 a 6. */
  days: number
  goal: Goal
  level: Level
  /** Minutos por sesión; define cuántos ejercicios caben. */
  minutes: number
  /** 0 = el orden de preferencia; otro valor rota entre las primeras opciones de cada hueco. */
  seed?: number
  /** Con qué sesión empieza la semana: 'lower' = pierna primero (solo de 4 días en adelante). */
  start?: 'upper' | 'lower'
  byId: (id: string) => GenEx | undefined
  /** Si el equipo activo permite ese ejercicio (exAvailable de lib/equipment.js). */
  available: (ex: GenEx) => boolean
  /** Días de la semana (0 = domingo) de cada sesión; sin ellos el bundle no lleva `week`. */
  weekdays?: number[]
}

export interface GenRoutine {
  id: string
  name: string
  emoji: string
  ex: Array<{ id: string; sets: number; mode: 'reps' | 'time'; reps?: number; sec?: number; subs?: string[] }>
}

export interface GenResult {
  bundle: { name: string; summary: string; week: Record<number, string>; routines: GenRoutine[] }
  /** Huecos sin ejercicio disponible con el equipo activo, para avisarlo. */
  skipped: string[]
}

// Series y repeticiones por objetivo: [compuesto, aislamiento].
const SCHEME: Record<Goal, [{ sets: number; reps: number }, { sets: number; reps: number }]> = {
  muscle: [{ sets: 3, reps: 8 }, { sets: 3, reps: 12 }],
  strength: [{ sets: 4, reps: 5 }, { sets: 3, reps: 8 }],
  general: [{ sets: 3, reps: 10 }, { sets: 3, reps: 12 }],
  fatloss: [{ sets: 3, reps: 12 }, { sets: 3, reps: 15 }]
}

/** Alternativas por ejercicio (la app admite hasta 5). */
const BACKUPS = 2

/** Ejercicios por sesión: unos 9 minutos cada uno, entre 4 y 10 (7 como tope para quien empieza). */
export function exercisesPerSession(minutes: number, level: Level): number {
  const n = Math.min(10, Math.max(4, Math.round(minutes / 9)))
  return level === 'beginner' ? Math.min(n, 7) : n
}

export function generatePlan(o: GenOptions): GenResult {
  const days = Math.min(6, Math.max(2, Math.round(o.days)))
  const sessions = (o.start === 'lower' && LEGS_FIRST[days]) || TEMPLATES[days] || []
  const n = exercisesPerSession(o.minutes, o.level)
  const seed = Math.max(0, Math.floor(o.seed ?? 0))
  const used = new Set<string>()
  const skipped = new Set<string>()
  const routines: GenRoutine[] = sessions.map((tpl, i) => {
    const ex: GenRoutine['ex'] = []
    for (const key of tpl.slots) {
      if (ex.length >= n) break
      const slot = SLOTS[key]
      if (!slot) continue
      // Solo ids que existen en el catálogo y que el equipo permite; un ejercicio no se repite en
      // el plan salvo que no quede otra opción (mejor repetir que dejar el hueco vacío).
      const options = slot.ids.map(id => o.byId(id)).filter((e): e is GenEx => !!e && o.available(e))
      if (!options.length) { skipped.add(slot.name); continue }
      const fresh = options.filter(e => !used.has(e.id))
      const pool = fresh.length ? fresh : options
      const pick = pool[seed % Math.min(3, pool.length)] as GenEx
      used.add(pick.id)
      const [compound, isolation] = SCHEME[o.goal]
      const base = slot.compound ? compound : isolation
      // shortcut: ajuste por nivel mínimo (±1 serie), sin periodización; ampliar si se necesita.
      const sets = Math.max(2, base.sets + (o.level === 'beginner' && !slot.compound ? -1 : 0) + (o.level === 'advanced' && slot.compound ? 1 : 0))
      // Alternativas planeadas (`subs`, lib/routine-backups.js): las otras opciones del hueco que el
      // equipo permite, por si la máquina está ocupada. La app las ofrece en "Swap to X".
      const subs = options.filter(e => e.id !== pick.id).slice(0, BACKUPS).map(e => e.id)
      const entry = pick.hd ? { id: pick.id, sets, mode: 'time' as const, sec: 30 } : { id: pick.id, sets, mode: 'reps' as const, reps: base.reps }
      ex.push(subs.length ? { ...entry, subs } : entry)
    }
    return { id: 'r' + i, name: tpl.name, emoji: 'figureStrength', ex }
  })
  const week: Record<number, string> = {}
  ;(o.weekdays ?? []).slice(0, routines.length).forEach((d, i) => { week[d] = 'r' + i })
  return {
    bundle: { name: `Generada · ${days} días`, summary: `${days} días, ${o.minutes} min, ${o.goal}, ${o.level}`, week, routines },
    skipped: [...skipped]
  }
}
