import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { history } from '../lib/plan'
import { getAll, put, setsForSession, type SetLog, type Twinge } from '../lib/store'
import { useApp } from '../lib/useApp'

interface Beat { exercise: string; text: string }

export default function Finish() {
  const app = useApp()
  const navigate = useNavigate()
  const [beats, setBeats] = useState<Beat[]>([])
  const [twinges, setTwinges] = useState<Twinge[]>([])

  useEffect(() => {
    if (!app.session) return
    ;(async () => {
      const sets = (await setsForSession(app.session!.id)).filter((s) => s.kind === 'working')
      const byExercise = new Map<string, SetLog[]>()
      for (const s of sets) byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s])
      const out: Beat[] = []
      for (const [exercise, list] of byExercise) {
        const [prev] = await history(list[0].machineId, app.session!.id)
        if (!prev) continue
        const topNow = Math.max(...list.map((s) => s.loadKg))
        const topPrev = Math.max(...prev.map((s) => s.loadKg))
        const repsNow = list.reduce((a, s) => a + s.reps, 0)
        const repsPrev = prev.reduce((a, s) => a + s.reps, 0)
        if (topNow > topPrev + 1e-6) out.push({ exercise, text: `+${+(topNow - topPrev).toFixed(1)} kg` })
        else if (Math.abs(topNow - topPrev) < 1e-6 && repsNow > repsPrev) out.push({ exercise, text: `+${repsNow - repsPrev} reps` })
      }
      setBeats(out)
      setTwinges((await getAll('twinges')).filter((t) => t.sessionId === app.session!.id))
    })()
  }, [app.session])

  if (!app.enrolment || !app.today) return <div className="screen" />
  const next = app.days[app.enrolment.dayIndex + 1]
  const minutes = app.session ? Math.round((Date.now() - Date.parse(app.session.startedAt)) / 60000) : 0

  const finish = async () => {
    if (app.session) await put('sessions', { ...app.session, finishedAt: new Date().toISOString() })
    await put('enrolments', { ...app.enrolment!, dayIndex: Math.min(app.enrolment!.dayIndex + 1, app.days.length - 1) })
    navigate('/')
  }

  return (
    <div className="screen">
      <header style={{ paddingTop: '2.5rem' }}>
        <span className="quiet">{app.today.day.name}{minutes ? ` · ${minutes} min` : ''}</span>
        <h1>Done</h1>
      </header>
      <main style={{ padding: '0 1.5rem', gap: '1.75rem' }}>
        <Section title="Beat last time" empty="Nothing beaten today — that's normal some days.">
          {beats.map((b) => <Line key={b.exercise} left={b.exercise} right={b.text} />)}
        </Section>
        {twinges.length > 0 && (
          <Section title="Twinges">
            {twinges.map((t) => <Line key={t.id} left={`${t.side === 'both' ? '' : t.side + ' '}${t.joint}`} right={t.exercise} />)}
          </Section>
        )}
        {next && <Section title="Next"><div>{next.day.name}{next.weekNumber !== app.today.weekNumber ? ` · week ${next.weekNumber}` : ''}</div></Section>}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={finish}>Finish</button>
      </footer>
    </div>
  )
}

function Section({ title, children, empty }: { title: string; children: React.ReactNode; empty?: string }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <h2 className="quiet" style={{ margin: 0, fontSize: 'var(--size-normal)' }}>{title}</h2>
      {has ? children : <span className="quiet">{empty}</span>}
    </section>
  )
}
const Line = ({ left, right }: { left: string; right: string }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}><span>{left}</span><span>{right}</span></div>
)
