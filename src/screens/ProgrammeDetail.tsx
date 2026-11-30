import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { LIBRARY } from '../data/starters'
import { get, put, type StoredProgramme } from '../lib/store'
import { useApp } from '../lib/useApp'
import { Back } from './parts'
import { startProgramme } from './Programmes'

export default function ProgrammeDetail() {
  const { id = '' } = useParams()
  const app = useApp()
  const navigate = useNavigate()
  const [stored, setStored] = useState<StoredProgramme | null>(null)
  const entry = LIBRARY.find((l) => l.id === id)

  useEffect(() => {
    get('programmes', id).then((p) => setStored(p ?? null))
  }, [id])

  const programme = stored?.programme ?? entry?.programme
  if (!programme) return <div className="screen" />
  const weeks = programme.blocks.flatMap((b) => b.weeks)
  const first = weeks[0]
  const days = first?.days ?? []

  const start = async () => {
    let p = stored
    if (!p) {
      p = { id, programme: entry!.programme, importedAt: new Date().toISOString() }
      await put('programmes', p)
    }
    await startProgramme(p, app.enrolment)
    navigate('/')
  }

  return (
    <div className="screen">
      <div className="topbar"><Back to="/programmes" /></div>
      <header style={{ paddingTop: '0.25rem' }}>
        <h1>{programme.name}</h1>
        <span className="quiet">
          {weeks.length} weeks · {days.length} days a week{entry ? ` · ${entry.level === 'Any' ? 'any level' : entry.level.toLowerCase() + ' lifters'}` : ''}
        </span>
      </header>
      <main style={{ gap: '0.25rem' }}>
        {entry && <p style={{ margin: '0 0.75rem 1rem' }}>{entry.summary}</p>}
        {days.map((d) => (
          <div key={d.position} className="row">
            <span style={{ flexGrow: 1 }}>{d.name}</span>
            <span className="quiet">{d.slots.length} exercises</span>
          </div>
        ))}
        {app.enrolment && <p className="quiet" style={{ margin: '1rem 0.75rem 0' }}>Starting this ends your current programme. Your history is kept.</p>}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={start}>Start this programme</button>
      </footer>
    </div>
  )
}
