import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { exerciseFor } from '../lib/plan'
import { setsForSession, type SetLog } from '../lib/store'
import { useApp } from '../lib/useApp'
import { Tabs } from './parts'
import { useAccount } from '../lib/useAccount'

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
  const swaps = enrolment.swaps
  const doneCount = (exercise: string, sets: number) =>
    Math.min(sets, new Set(setsFor(exercise).map((s) => s.setNumber)).size)
  const setsFor = (exercise: string) => sets.filter((s) => s.exercise === exercise && s.kind === 'working')
  const slots = today.day.slots
  const nextIndex = slots.findIndex((s) => doneCount(exerciseFor(s, swaps), s.workingSets) < s.workingSets)
  const allDone = nextIndex === -1

  return (
    <div className="screen">
      <header>
        <span className="quiet">
          Week {today.weekNumber}
          {today.weekKind === 'intro' ? ' · easy week' : ''} · {gym ? gym.name : 'no gym'} ·{' '}
          <Link to="/gym/new" style={{ color: 'var(--quiet)' }}>change</Link>
        </span>
        <h1>{today.day.name}</h1>
        {!account.email && (
          <Link to="/signin" className="quiet" style={{ color: 'var(--quiet)' }}>Not backed up · sign in</Link>
        )}
      </header>
      <main>
        {slots.map((slot, i) => {
          const name = exerciseFor(slot, swaps)
          const done = doneCount(name, slot.workingSets)
          const finished = done >= slot.workingSets
          if (i === nextIndex) {
            return (
              <Link key={slot.position} className="current" to={`/exercise/${i}`}>
                <span style={{ flexGrow: 1 }}>{name}</span>
                <span style={{ color: 'var(--accent)' }}>{done}/{slot.workingSets}</span>
              </Link>
            )
          }
          return (
            <Link key={slot.position} to={`/exercise/${i}`} className={`row${finished ? ' done' : ''}`} style={{ color: finished ? 'var(--quiet)' : 'var(--text)', textDecoration: 'none' }}>
              <span style={{ flexGrow: 1 }}>{name}</span>
              {finished && <Tick />}
            </Link>
          )
        })}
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
