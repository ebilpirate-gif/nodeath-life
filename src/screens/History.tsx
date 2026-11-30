import { useEffect, useState } from 'react'
import { getAll, type Session } from '../lib/store'
import { useApp } from '../lib/useApp'
import { Tabs } from './parts'

export default function History() {
  const app = useApp()
  const [sessions, setSessions] = useState<Session[]>([])
  useEffect(() => {
    getAll('sessions').then((s) => setSessions(s.filter((x) => x.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))))
  }, [app.session])

  return (
    <div className="screen">
      <header><h1>History</h1></header>
      <main>
        {sessions.length === 0 && <span className="quiet">Finished sessions appear here.</span>}
        {sessions.map((s) => (
          <div key={s.id} className="row">
            <span style={{ flexGrow: 1 }}>{app.days[s.dayIndex]?.day.name ?? 'Session'}</span>
            <span className="quiet">{new Date(s.startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
          </div>
        ))}
      </main>
      <Tabs current="history" />
    </div>
  )
}
