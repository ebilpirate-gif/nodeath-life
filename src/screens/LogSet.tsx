import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fromKg, plateTotalKg, toKg } from '../lib/load'
import { asMachine } from '../lib/plan'
import { ensureSession, loadExercise, type ExerciseView } from '../lib/session'
import { newId, put, remove, type SetLog } from '../lib/store'
import type { RepsLeft } from '../lib/types'
import { useApp } from '../lib/useApp'
import { Back, Stepper } from './parts'

const EFFORT: { value: RepsLeft; words: string; rpe: string }[] = [
  { value: '3+', words: '3+ reps left', rpe: 'RPE 7 or less' },
  { value: '1-2', words: '1–2 reps left', rpe: 'RPE 8–9' },
  { value: '0', words: 'Nothing left', rpe: 'RPE 10' },
]

export default function LogSet() {
  const { slot: s, set: n } = useParams()
  const slotIndex = Number(s)
  const setNumber = Number(n)
  const app = useApp()
  const navigate = useNavigate()
  const [view, setView] = useState<ExerciseView | null>(null)
  const [value, setValue] = useState(0) // per side for plate-loaded, otherwise total, in machine unit
  const [reps, setReps] = useState(0)
  const [partials, setPartials] = useState(0)
  const [repsLeft, setRepsLeft] = useState<RepsLeft | null>(null)
  const [existing, setExisting] = useState<SetLog | null>(null)

  useEffect(() => {
    if (!(app.programme && app.today && app.enrolment && app.gym)) return
    loadExercise(app.programme.programme, app.today, slotIndex, app.enrolment, app.gym, app.session).then((v) => {
      setView(v)
      const found = v.done.find((d) => d.setNumber === setNumber) ?? null
      setExisting(found)
      const kg = found?.loadKg ?? v.plannedKg(setNumber) ?? 0
      const m = v.machine
      const perSide = m.loading === 'both_sides' ? (kg - (m.startKg ?? 0)) / 2 : kg - (m.loading === 'one_horn' ? m.startKg ?? 0 : 0)
      setValue(+fromKg(Math.max(0, perSide), m.unit).toFixed(2))
      setReps(found?.reps ?? v.plannedReps(setNumber))
      setPartials(found?.partialReps ?? 0)
      setRepsLeft(found?.repsLeft ?? null)
    })
  }, [app.programme, app.today, app.enrolment, app.gym, app.session, slotIndex, setNumber])

  if (!view || !app.enrolment || !app.gym) return <div className="screen" />
  const m = view.machine
  const plateLoaded = m.loading === 'both_sides' || m.loading === 'one_horn'
  const totalKg = plateLoaded ? plateTotalKg([{ w: value, u: m.unit }], asMachine(m)) : toKg(value, m.unit)
  const stepInUnit = +fromKg(m.loading === 'both_sides' ? view.stepKg / 2 : view.stepKg, m.unit).toFixed(2) || (m.unit === 'kg' ? 2.5 : 5)
  const isLast = view.isLastSet(setNumber)
  const effortStyle = app.settings.effortStyle

  const save = async () => {
    const session = await ensureSession(app.enrolment!, app.gym!, app.session)
    const set: SetLog = {
      id: existing?.id ?? newId(), sessionId: session.id, exercise: view.name, machineId: m.id, setNumber, kind: 'working', side: 'both',
      loadKg: totalKg, entered: plateLoaded ? { unit: m.unit, perSide: value } : { unit: m.unit, total: value },
      reps, partialReps: partials || null, repsLeft, loggedAt: existing?.loggedAt ?? new Date().toISOString(),
    }
    await put('sets', set)
    if ('vibrate' in navigator) navigator.vibrate(60)
    const allDone = setNumber >= view.slot.workingSets
    const lastSlot = slotIndex + 1 >= (app.today?.day.slots.length ?? 0)
    navigate(allDone && lastSlot && !existing ? '/finish' : `/exercise/${slotIndex}`)
  }

  const del = async () => {
    if (existing) await remove('sets', existing.id)
    navigate(`/exercise/${slotIndex}`)
  }

  return (
    <div className="screen">
      <div className="topbar"><Back to={`/exercise/${slotIndex}`} label="Back to exercise" /></div>
      <header style={{ paddingTop: '0.25rem' }}>
        <h1 style={{ fontSize: 'var(--size-normal)' }}>{isLast ? 'Last set' : `Set ${setNumber}`}</h1>
        <span className="quiet">{view.name}</span>
      </header>
      <main style={{ gap: '0.75rem' }}>
        <div className="panel">
          <span className="label">{plateLoaded ? 'Weight each side' : m.bodyweight ? 'Added weight' : 'Weight'}</span>
          <Stepper label={plateLoaded ? 'weight each side' : 'weight'} value={value} onChange={setValue} step={stepInUnit}
            format={(v) => (m.bodyweight ? (v === 0 ? 'Bodyweight' : `BW + ${v} ${m.unit}`) : `${v} ${m.unit}`)} />
          {plateLoaded && (
            <span className="label" style={{ textAlign: 'center' }}>
              {+fromKg(totalKg, m.unit).toFixed(1)} {m.unit} total{m.startKg === null ? ' · sled weight unknown' : ''}
            </span>
          )}
        </div>
        <div className="panel">
          <span className="label">Reps</span>
          <Stepper label="reps" value={reps} onChange={setReps} step={1} format={(v) => `${v}`} />
          {isLast && view.needsPartials && (
            <Stepper label="half reps" value={partials} onChange={setPartials} step={1} small format={(v) => `+ ${v} half reps`} />
          )}
        </div>
        {isLast && (
          <div role="group" aria-label="Reps left in the tank" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
            {EFFORT.map((e) => (
              <button key={e.value} type="button" className="choice" aria-pressed={repsLeft === e.value} onClick={() => setRepsLeft(e.value)}>
                {effortStyle === 'rpe' ? e.rpe : e.words}
              </button>
            ))}
          </div>
        )}
        <Link to={`/twinge/${slotIndex}`} className="second-action" style={{ color: 'var(--text)', textDecoration: 'none' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 8v5M12 16.5v.5M12 3l10 18H2z" /></svg>
          Twinge
        </Link>
        {existing && <button type="button" className="second-action" onClick={del}>Delete this set</button>}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={save}>Save</button>
      </footer>
    </div>
  )
}
