import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { exerciseFor } from '../lib/plan'
import { setsForSession, type SetLog } from '../lib/store'
import { useAccount } from '../lib/useAccount'
import { useApp } from '../lib/useApp'
import { Tabs } from './parts'

export default function Today() {
  const app = useApp()
  const account = useAccount()
  const [sets, setSets] = useState<SetLog[]>([])

  useEffect(() => {
    if (app.session) setsForSession(app.session.id).then(setSets)
    else setSets([])
  }, [app.session])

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
        <div className="group">
          {slots.map((slot, i) => {
            const name = exerciseFor(slot, enrolment.swaps)
            const done = doneCount(name, slot.workingSets)
            const finished = done >= slot.workingSets
            const cls = i === nextIndex ? 'item now' : finished ? 'item done' : 'item'
            return (
              <Link key={slot.position} to={`/exercise/${i}`} className={cls}>
                <span className="grow">{name}</span>
                {finished ? <Tick /> : <span className="side" style={i === nextIndex ? { color: 'var(--accent)' } : undefined}>{done}/{slot.workingSets}</span>}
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
