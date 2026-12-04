import { describe, it, expect } from 'vitest'
import { generatePlan, exercisesPerSession } from './generate-plan.ts'
import { SLOTS, TEMPLATES } from './generate-plan-data.ts'
import { EXIDX, canonicalExId } from './exercises.js'
import { applyCreatedPlan, validateProposal, CONSENT_VERSION } from './coach.js'
import { cleanBackups } from './routine-backups.js'

const byId = id => EXIDX[id]
const all = () => true
const base = { days: 4, goal: 'muscle', level: 'intermediate', minutes: 90, byId, available: all }
const ids = r => r.bundle.routines.flatMap(x => x.ex.map(e => e.id))

describe('la lista curada del generador', () => {
  it('solo usa ids que existen en el catálogo y no son variantes', () => {
    for (const [key, slot] of Object.entries(SLOTS)) {
      for (const id of slot.ids) {
        expect(EXIDX[id], `${key}: ${id} no existe`).toBeTruthy()
        expect(canonicalExId(id), `${key}: ${id} es una variante`).toBe(id)
      }
    }
  })

  it('cada plantilla usa solo huecos definidos', () => {
    for (const sessions of Object.values(TEMPLATES)) {
      for (const tpl of sessions) for (const k of tpl.slots) expect(SLOTS[k], k).toBeTruthy()
    }
  })
})

describe('generatePlan', () => {
  it('el perfil base (4 días, intermedio, 90 min) da 4 sesiones de 10 ejercicios', () => {
    const r = generatePlan(base)
    expect(r.bundle.routines.map(x => x.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B'])
    for (const x of r.bundle.routines) expect(x.ex).toHaveLength(10)
    expect(r.skipped).toEqual([])
  })

  it('75 min dan 8 ejercicios y un principiante no pasa de 7', () => {
    expect(exercisesPerSession(75, 'intermediate')).toBe(8)
    expect(exercisesPerSession(90, 'beginner')).toBe(7)
    expect(exercisesPerSession(20, 'advanced')).toBe(4)
    for (const x of generatePlan({ ...base, minutes: 75 }).bundle.routines) expect(x.ex).toHaveLength(8)
  })

  it('no repite ejercicios dentro del plan cuando hay opciones', () => {
    const list = ids(generatePlan(base))
    expect(new Set(list).size).toBe(list.length)
  })

  it('respeta el equipo: solo mancuernas y peso corporal', () => {
    const only = ex => ['dumbbell', 'body weight'].includes(EXIDX[ex.id].eq)
    const r = generatePlan({ ...base, available: only })
    expect(ids(r).length).toBeGreaterThan(0)
    for (const id of ids(r)) expect(['dumbbell', 'body weight']).toContain(EXIDX[id].eq)
  })

  it('sin ningún equipo disponible avisa qué huecos quedaron vacíos', () => {
    const r = generatePlan({ ...base, available: () => false })
    expect(ids(r)).toEqual([])
    expect(r.skipped.length).toBeGreaterThan(0)
  })

  it('cubre los músculos grandes y no deja el tirón por debajo del empuje', () => {
    const tg = ids(generatePlan(base)).map(id => EXIDX[id].tg)
    for (const m of ['pectorals', 'biceps', 'triceps', 'quads', 'hamstrings', 'calves']) expect(tg, m).toContain(m)
    expect(tg.some(t => t === 'lats' || t === 'upper back')).toBe(true)
    expect(tg.some(t => /delts/.test(t))).toBe(true)
    const pull = tg.filter(t => ['lats', 'upper back', 'rear delts', 'traps', 'biceps'].includes(t)).length
    const push = tg.filter(t => ['pectorals', 'front delts', 'side delts', 'triceps'].includes(t)).length
    expect(pull).toBeGreaterThanOrEqual(push - 1)
  })

  it('es determinista y la semilla cambia el resultado', () => {
    expect(generatePlan(base)).toEqual(generatePlan(base))
    expect(ids(generatePlan({ ...base, seed: 1 }))).not.toEqual(ids(generatePlan(base)))
  })

  it('series y repeticiones siguen el objetivo y el nivel', () => {
    const muscle = generatePlan(base).bundle.routines[0].ex
    expect(muscle[0]).toMatchObject({ mode: 'reps', sets: 3, reps: 8 }) // compuesto
    expect(muscle.at(-1)).toMatchObject({ sets: 3, reps: 12 }) // aislamiento
    const strength = generatePlan({ ...base, goal: 'strength' }).bundle.routines[0].ex[0]
    expect(strength).toMatchObject({ sets: 4, reps: 5 })
    expect(generatePlan({ ...base, level: 'advanced' }).bundle.routines[0].ex[0].sets).toBe(4)
    expect(generatePlan({ ...base, level: 'beginner' }).bundle.routines[0].ex.at(-1).sets).toBe(2)
  })

  it('limita los días a 2-6 y programa la semana', () => {
    expect(generatePlan({ ...base, days: 1 }).bundle.routines).toHaveLength(2)
    expect(generatePlan({ ...base, days: 9 }).bundle.routines).toHaveLength(6)
    for (let d = 2; d <= 6; d++) expect(generatePlan({ ...base, days: d }).bundle.routines).toHaveLength(d)
    const r = generatePlan({ ...base, weekdays: [1, 2, 4, 5] })
    expect(r.bundle.week).toEqual({ 1: 'r0', 2: 'r1', 4: 'r2', 5: 'r3' })
  })

  it('start "lower" empieza la semana por pierna y alterna con torso', () => {
    const names = o => generatePlan({ ...base, ...o }).bundle.routines.map(x => x.name)
    expect(names({ start: 'lower' })).toEqual(['Pierna A', 'Torso A', 'Pierna B', 'Torso B'])
    expect(names({ days: 5, start: 'lower' })[0]).toBe('Pierna A')
    expect(names({ days: 6, start: 'lower' })[0]).toBe('Pierna A')
    expect(names({ days: 3, start: 'lower' })).toEqual(names({ days: 3 })) // cuerpo completo: sin cambio
    expect(names({ start: 'upper' })).toEqual(names({}))
  })

  it('un ejercicio que solo se sostiene entra como tiempo', () => {
    const r = generatePlan({ ...base, byId: id => (id === '0472' ? { id, hd: true } : EXIDX[id]) })
    const hold = r.bundle.routines.flatMap(x => x.ex).find(e => e.id === '0472')
    if (hold) expect(hold).toMatchObject({ mode: 'time', sec: 30 })
  })

  it('cada ejercicio trae hasta 2 alternativas válidas del mismo hueco', () => {
    for (const x of generatePlan(base).bundle.routines.flatMap(r => r.ex)) {
      expect(x.subs?.length ?? 0).toBeLessThanOrEqual(2)
      expect(x.subs).toEqual(cleanBackups(x.subs, x.id, id => !!EXIDX[id])) // únicos, sin el propio, existen
      const slot = Object.values(SLOTS).find(s => s.ids.includes(x.id))
      for (const id of x.subs ?? []) expect(slot.ids).toContain(id)
    }
  })

  it('las alternativas también respetan el equipo', () => {
    const only = ex => ['dumbbell', 'body weight'].includes(EXIDX[ex.id].eq)
    const subs = generatePlan({ ...base, available: only }).bundle.routines.flatMap(r => r.ex).flatMap(x => x.subs ?? [])
    expect(subs.length).toBeGreaterThan(0)
    for (const id of subs) expect(['dumbbell', 'body weight']).toContain(EXIDX[id].eq)
  })

  it('el plan generado se aplica como cualquier plan importado', () => {
    const s = {
      unit: 'kg', customEx: [], workouts: [], bodyweight: [], exWeights: {}, dayPlan: {}, routines: [], week: {},
      coach: { consent: { agreedAt: '2026-07-01T00:00:00Z', version: CONSENT_VERSION }, log: [], snapshots: [], cadence: 'off' }
    }
    const { bundle } = generatePlan({ ...base, weekdays: [1, 2, 4, 5] })
    const proposal = { id: 'g1', kind: 'create', bundle, summary: bundle.summary }
    expect(validateProposal(proposal)).toBe(true)
    applyCreatedPlan(s, proposal, { schedule: true })
    expect(s.routines).toHaveLength(4)
    expect(Object.keys(s.week).sort()).toEqual(['1', '2', '4', '5'])
    expect(s.routines[0].ex.map(e => e.id)).toEqual(bundle.routines[0].ex.map(e => e.id))
    // las alternativas llegan a la rutina guardada, que es lo que lee "Swap to X" en el entrenamiento
    expect(s.routines[0].ex.map(e => e.subs)).toEqual(bundle.routines[0].ex.map(e => e.subs))
    expect(s.routines[0].ex[0].subs.length).toBeGreaterThan(0)
  })
})
