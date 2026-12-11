import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ensureSession, loadExercise, show, type ExerciseView } from '../lib/session'
import { newId, put, type SetLog } from '../lib/store'
import { useApp } from '../lib/useApp'
import { Tick } from './Today'
import { Back, RestBar, Stamped } from './parts'

export default function Exercise() {
  const { slot: slotParam } = useParams()
  const slotIndex = Number(slotParam)
  const app = useApp()
  const navigate = useNavigate()
  const [view, setView] = useState<ExerciseView | null>(null)
  const [warmupsDone, setWarmupsDone] = useState(false)

  useEffect(() => {
    if (app.programme && app.today && app.enrolment && app.gym)
      loadExercise(app.programme.programme, app.today, slotIndex, app.enrolment, app.gym, app.session).then(setView)
  }, [app.programme, app.today, app.enrolment, app.gym, app.session, slotIndex])

  if (!view || !app.enrolment || !app.gym) return <div className="screen" />
  const { slot, machine } = view
  const nextSet = view.done.length + 1
  const finished = nextSet > slot.workingSets
  const lastLogged = view.done[view.done.length - 1]

  const logPlanned = async () => {
    const kg = view.plannedKg(nextSet)
    // The last set, or a first set with no weight yet, opens the log screen.
    if (view.isLastSet(nextSet) || kg === null) return navigate(`/log/${slotIndex}/${nextSet}`)
    const session = await ensureSession(app.enrolment!, app.gym!, app.session)
    const set: SetLog = {
      id: newId(), sessionId: session.id, exercise: view.name, machineId: machine.id, setNumber: nextSet, kind: 'working', side: 'both',
      loadKg: kg, entered: { unit: machine.unit, total: kg }, reps: view.plannedReps(nextSet), partialReps: null, repsLeft: null,
      loggedAt: new Date().toISOString(),
    }
    await put('sets', set)
    if ('vibrate' in navigator) navigator.vibrate(60)
  }

  const nextExercise = slotIndex + 1 < (app.today?.day.slots.length ?? 0) ? `/exercise/${slotIndex + 1}` : '/finish'

  return (
    <div className="screen">
      <div className="topbar">
        <Back to="/" label="Back to today" />
      </div>
      <header style={{ paddingTop: '0.5rem' }}>
        <h1>{view.name}</h1>
        <div className="eyebrow">
          <span className="pill" style={{ cursor: 'default' }}>{slot.repsLow === slot.repsHigh ? slot.repsLow : `${slot.repsLow}–${slot.repsHigh}`} reps</span>
          {slot.technique && <span className="pill" style={{ cursor: 'default' }}>Last set: {slot.technique.toLowerCase()}</span>}
        </div>
        {slot.notes && (
          <details className="panel" style={{ padding: '0.75rem 1rem' }}>
            <summary style={{ cursor: 'pointer' }}>How to</summary>
            <p className="quiet" style={{ margin: '0.5rem 0 0' }}>{slot.notes}</p>
          </details>
        )}
      </header>
      <main style={{ gap: '0.75rem' }}>
        {view.warmupKg.length > 0 && (
          <div className="group">
            <button type="button" className={`item${warmupsDone ? ' done' : ''}`} onClick={() => setWarmupsDone(!warmupsDone)}>
              <span className="grow">
                <span className="quiet">Warm-up</span>
                <span>{view.warmupKg.map((k) => show(k, machine)).join('  ·  ')}</span>
              </span>
              {warmupsDone ? <Tick /> : <span className="side">Tap when done</span>}
            </button>
          </div>
        )}
        <div className="group">
          {Array.from({ length: slot.workingSets }, (_, i) => i + 1).map((n) => {
            const done = view.done.find((s) => s.setNumber === n)
            const last = view.last.find((s) => s.setNumber === n)
            const lastLine = last ? `Last time ${show(last.loadKg, machine).replace(/ (kg|lb)$/, '')} × ${last.reps}` : null
            if (done) {
              const beat = last ? beatText(done, last) : null
              return (
                <Link key={n} to={`/log/${slotIndex}/${n}`} className="item done">
                  <span className="side" style={{ width: '1.25rem' }}>{n}</span>
                  <span className="grow">
                    <span>{show(done.loadKg, machine)} × {done.reps}{done.partialReps ? ` + ${done.partialReps}` : ''}</span>
                    {beat && <span style={{ color: 'var(--text)' }}>{beat}</span>}
                  </span>
                  <Tick />
                </Link>
              )
            }
            const kg = view.plannedKg(n)
            const planned = kg === null ? 'Enter weight' : `${show(kg, machine)} × ${view.plannedReps(n)}`
            const isNow = n === nextSet
            return (
              <Link key={n} to={`/log/${slotIndex}/${n}`} className={isNow ? 'item now' : 'item'} style={isNow ? { minHeight: '5.5rem' } : undefined}>
                <span className="side" style={{ width: '1.25rem', color: isNow ? 'var(--accent)' : undefined }}>{n}</span>
                <span className="grow">
                  <span className={isNow ? 'stamp' : undefined} style={isNow ? { fontSize: 'var(--size-title)' } : undefined}>
                    {isNow ? <Stamped text={planned} /> : planned}{!isNow && view.isLastSet(n) && view.needsPartials ? ' + half reps' : ''}
                  </span>
                  {lastLine && <span className="quiet">{lastLine}</span>}
                </span>
              </Link>
            )
          })}
        </div>
      </main>
      <footer>
        {!finished && <RestBar since={lastLogged?.loggedAt ?? null} seconds={view.restSeconds} />}
        {finished ? (
          <Link className="main-action" to={nextExercise}>{nextExercise === '/finish' ? 'Finish' : 'Next exercise'}</Link>
        ) : (
          <button type="button" className="main-action" onClick={logPlanned}>Log set {nextSet}</button>
        )}
      </footer>
    </div>
  )
}

function beatText(done: SetLog, last: SetLog): string | null {
  if (done.loadKg > last.loadKg + 1e-6) return `+${+(done.loadKg - last.loadKg).toFixed(1)} kg`
  if (Math.abs(done.loadKg - last.loadKg) < 1e-6 && done.reps > last.reps) return `+${done.reps - last.reps} rep${done.reps - last.reps > 1 ? 's' : ''}`
  return null
}
