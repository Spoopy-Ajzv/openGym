// "Generar rutina": arma un plan de la semana sin IA y sin red (lib/generate-plan.ts) con los días,
// el objetivo, el nivel y el equipo que elijas, lo muestra y lo agrega como cualquier plan importado
// (applyCreatedPlan: rutinas nuevas, nada de lo tuyo se toca, con deshacer).
import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { uid, exerciseNameText } from '../lib/format.js'
import { EXIDX } from '../lib/exercises.js'
import { activeProfile, eqAvailable, profileEquipment } from '../lib/equipment.js'
import { profileMachines } from '../lib/machine-kinds.js'
import { applyCreatedPlan, defaultTrainingDays } from '../lib/coach.js'
import { generatePlan } from '../lib/generate-plan.ts'
import { Button } from './ui.jsx'

const ui = () => useUI.getState()

const Chips = ({ value, onChange, options }) => (
  <div className="chips fit" style={{ margin: '0 0 10px' }}>
    {options.map(([v, label]) => (
      <button key={v} className={'chip nocap' + (v === value ? ' on' : '')} onClick={() => onChange(v)}>{label}</button>
    ))}
  </div>
)

function GeneratePlan({ close }) {
  const profiles = useStore(s => s.S.equipProfiles) || []
  const [days, setDays] = useState(4)
  const [goal, setGoal] = useState('muscle')
  const [level, setLevel] = useState('intermediate')
  const [minutes, setMinutes] = useState(90)
  // Como en los planes de inicio: parte del perfil de equipo que ya usas; '' = todo el catálogo.
  const [fitId, setFitId] = useState(() => activeProfile(useStore.getState().S)?.id || '')
  const [seed, setSeed] = useState(0)
  const [start, setStart] = useState('upper')
  const [schedule, setSchedule] = useState(true)
  const fit = profiles.find(p => p.id === fitId) || null

  const plan = useMemo(() => generatePlan({
    days, goal, level, minutes, seed, start,
    byId: id => EXIDX[id],
    available: ex => !fit || eqAvailable(profileEquipment(fit), ex, profileMachines(fit)),
    weekdays: schedule ? defaultTrainingDays(days) : []
  }), [days, goal, level, minutes, seed, start, fit, schedule])

  const empty = plan.bundle.routines.some(r => !r.ex.length)
  const add = () => {
    try {
      const proposal = { id: uid(), kind: 'create', bundle: plan.bundle, summary: plan.bundle.summary }
      useStore.getState().update(s => { applyCreatedPlan(s, proposal, { schedule }) })
      ui().toast(t('Plan added: {0}', plan.bundle.name))
      close()
    } catch {
      ui().toast(t('Could not add the plan.'))
    }
  }

  return <>
    <h3>{t('Generate routine')}</h3>
    <div className="small dim" style={{ margin: '0 0 10px' }}>{t('Generated from your equipment, no internet needed.')}</div>

    <div className="small dim">{t('Days per week')}</div>
    <Chips value={days} onChange={setDays} options={[2, 3, 4, 5, 6].map(n => [n, String(n)])} />
    {days >= 4 && <>
      <div className="small dim">{t('Start with')}</div>
      <Chips value={start} onChange={setStart} options={[['upper', t('Upper body')], ['lower', t('Lower body')]]} />
    </>}
    <div className="small dim">{t('Goal')}</div>
    <Chips value={goal} onChange={setGoal} options={[['muscle', t('Build muscle')], ['strength', t('Get stronger')], ['general', t('General fitness')], ['fatloss', t('Lose fat')]]} />
    <div className="small dim">{t('Level')}</div>
    <Chips value={level} onChange={setLevel} options={[['beginner', t('Beginner')], ['intermediate', t('Intermediate')], ['advanced', t('Advanced')]]} />
    <div className="small dim">{t('Minutes')}</div>
    <Chips value={minutes} onChange={setMinutes} options={[45, 60, 75, 90].map(n => [n, t('{0} min', n)])} />
    {profiles.length > 0 && <>
      <div className="small dim">{t('Fit to my equipment')}</div>
      <div className="chips fit" style={{ margin: '0 0 10px' }}>
        <button className={'chip nocap' + (!fit ? ' on' : '')} onClick={() => setFitId('')}>{t('As written')}</button>
        {profiles.map(p => <button key={p.id} className={'chip nocap' + (fit?.id === p.id ? ' on' : '')} onClick={() => setFitId(p.id)}>{p.name}</button>)}
      </div>
    </>}
    <Chips value={schedule} onChange={setSchedule} options={[[true, t('Put it on my weekly plan')], [false, t('Only add the routines')]]} />

    {plan.skipped.length > 0 && <div className="small dim" style={{ margin: '0 0 10px' }}>{t('No exercise fits your equipment for: {0}', plan.skipped.join(', '))}</div>}
    {plan.bundle.routines.map(r => (
      <div key={r.id} style={{ margin: '0 0 12px' }}>
        <h4 className="sec">{r.name}</h4>
        <div className="small">{r.ex.map(e => exerciseNameText(EXIDX[e.id])).join(' · ')}</div>
      </div>
    ))}

    {empty && <div className="small" style={{ margin: '0 0 10px' }}>{t('Your equipment allows no exercises for this plan.')}</div>}
    <div style={{ display: 'flex', gap: 8 }}>
      <Button variant="plain" onClick={() => setSeed(seed + 1)}>{t('Another variation')}</Button>
      <Button variant="tinted" disabled={empty} onClick={add}>{t('Add to my plan')}</Button>
    </div>
  </>
}

export const generatePlanSheet = () => ui().openSheet(close => <GeneratePlan close={close} />)
