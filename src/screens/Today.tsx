import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { exerciseFor } from '../lib/plan'
import { setsForSession, type SetLog } from '../lib/store'
import { loadExercise, show, type ExerciseView } from '../lib/session'
import { useAccount } from '../lib/useAccount'
import { useApp } from '../lib/useApp'
import { Stamped, Tabs } from './parts'

export default function Today() {
  const app = useApp()
  const account = useAccount()
  const [sets, setSets] = useState<SetLog[]>([])
  const [next, setNext] = useState<ExerciseView | null>(null)

  useEffect(() => {
    if (app.session) setsForSession(app.session.id).then(setSets)
    else setSets([])
  }, [app.session])

  const swaps = app.enrolment?.swaps ?? {}
  const daySlots = app.today?.day.slots ?? []
  const countDone = (exercise: string, n: number) =>
    Math.min(n, new Set(sets.filter((s) => s.exercise === exercise && s.kind === 'working').map((s) => s.setNumber)).size)
  const nextIdx = daySlots.findIndex((sl) => countDone(swaps[sl.exercise] ?? sl.exercise, sl.workingSets) < sl.workingSets)

  useEffect(() => {
    if (app.programme && app.today && app.enrolment && app.gym && nextIdx >= 0)
      loadExercise(app.programme.programme, app.today, nextIdx, app.enrolment, app.gym, app.session).then(setNext)
    else setNext(null)
  }, [app.programme, app.today, app.enrolment, app.gym, app.session, nextIdx, sets])

  if (app.loading) return <div className="screen" />

  if (!app.enrolment || !app.today) {
    return (
      <div className="screen">
        <header>
          <h1>Welcome</h1>
          <span className="quiet">Pick a programme to start.</span>
        </header>
        <main />
        <footer>
          <Link className="main-action" to="/programmes">Choose a programme</Link>
        </footer>
        <Tabs current="today" />
      </div>
    )
  }

  const { today, enrolment, gym } = app
  const setsFor = (exercise: string) => sets.filter((s) => s.exercise === exercise && s.kind === 'working')
  const doneCount = (exercise: string, n: number) => Math.min(n, new Set(setsFor(exercise).map((s) => s.setNumber)).size)
  const slots = today.day.slots
  const nextIndex = slots.findIndex((s) => doneCount(exerciseFor(s, enrolment.swaps), s.workingSets) < s.workingSets)
  const allDone = nextIndex === -1
  const finishedCount = slots.filter((s) => doneCount(exerciseFor(s, enrolment.swaps), s.workingSets) >= s.workingSets).length

  return (
    <div className="screen">
      <header>
        <div className="eyebrow">
          <span>Week {today.weekNumber}{today.weekKind !== 'normal' ? ' · easy week' : ''}</span>
          <Link to="/gym/new" className="pill">{gym ? gym.name : 'Choose gym'}</Link>
          {!account.email && <Link to="/signin" className="pill"><span className="dot" />Not backed up</Link>}
        </div>
        <h1>{today.day.name}</h1>
        <div className="progress-track" role="img" aria-label={`${finishedCount} of ${slots.length} exercises done`}>
          <div className="progress-fill" style={{ width: `${(finishedCount / slots.length) * 100}%` }} />
        </div>
      </header>
      <main>
        {next && nextIndex >= 0 && (
          <Link to={`/exercise/${nextIndex}`} className="hero" aria-label={`Up next: ${next.name}`}>
            <span className="quiet">Up next</span>
            <span>{next.name}</span>
            <span className="target stamp">
              {next.plannedKg(next.done.length + 1) === null
                ? `${next.slot.repsLow === next.slot.repsHigh ? next.slot.repsLow : `${next.slot.repsLow}–${next.slot.repsHigh}`} reps`
                : <Stamped text={`${show(next.plannedKg(next.done.length + 1), next.machine)} × ${next.plannedReps(next.done.length + 1)}`} />}
            </span>
            <span className="pips" role="img" aria-label={`${next.done.length} of ${next.slot.workingSets} sets done`}>
              {Array.from({ length: next.slot.workingSets }, (_, i) => <span key={i} className={`pip${i < next.done.length ? ' on' : ''}`} />)}
            </span>
          </Link>
        )}
        <div className="group">
          {slots.map((slot, i) => {
            if (i === nextIndex && next) return null
            const name = exerciseFor(slot, enrolment.swaps)
            const done = doneCount(name, slot.workingSets)
            const finished = done >= slot.workingSets
            return (
              <Link key={slot.position} to={`/exercise/${i}`} className={finished ? 'item done' : 'item'}>
                <span className="grow">{name}</span>
                {finished ? <Tick /> : <span className="side">{slot.workingSets} sets</span>}
              </Link>
            )
          })}
        </div>
      </main>
      <footer>
        {!gym ? (
          <Link className="main-action" to="/gym/new">Choose your gym</Link>
        ) : allDone ? (
          <Link className="main-action" to="/finish">Finish</Link>
        ) : (
          <Link className="main-action" to={`/exercise/${nextIndex}`}>Continue</Link>
        )}
      </footer>
      <Tabs current="today" />
    </div>
  )
}

export const Tick = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Done">
    <path d="M4 12l5 5L20 6" />
  </svg>
)
