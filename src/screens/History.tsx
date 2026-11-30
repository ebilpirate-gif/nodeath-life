import { useEffect, useState } from 'react'
import { getAll, type Session } from '../lib/store'
import { useApp } from '../lib/useApp'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { syncWords, useAccount } from '../lib/useAccount'
import { Chevron, Tabs } from './parts'

export default function History() {
  const app = useApp()
  const account = useAccount()
  const [sessions, setSessions] = useState<Session[]>([])
  useEffect(() => {
    getAll('sessions').then((s) => setSessions(s.filter((x) => x.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))))
  }, [app.session])

  return (
    <div className="screen">
      <header><h1>Progress</h1></header>
      <main>
        <div className="group">
          <Link to="/body" className="item">
            <span className="grow">Body</span>
            <span className="side">{app.settings.body && Object.values(app.settings.body).some(Boolean) ? 'On' : 'Off'}</span>
            <Chevron />
          </Link>
        </div>
        <h2 className="section-title">Sessions</h2>
        {sessions.length === 0 ? (
          <span className="quiet" style={{ padding: '0 0.5rem' }}>Finished sessions appear here.</span>
        ) : (
          <div className="group">
            {sessions.map((s) => (
              <div key={s.id} className="item">
                <span className="grow">{app.days[s.dayIndex]?.day.name ?? 'Session'}</span>
                <span className="side">{new Date(s.startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
              </div>
            ))}
          </div>
        )}
      </main>
      <footer>
        {account.email ? (
          <div className="row" style={{ padding: 0 }}>
            <span className="quiet" style={{ flexGrow: 1 }}>{syncWords[account.sync]} · {account.email}</span>
            <button type="button" className="icon-button" style={{ color: 'var(--quiet)' }} onClick={() => supabase.auth.signOut()}>Sign out</button>
          </div>
        ) : (
          <Link to="/signin" className="second-action" style={{ justifyContent: 'center', color: 'var(--text)', textDecoration: 'none' }}>Sign in to back up</Link>
        )}
      </footer>
      <Tabs current="progress" />
    </div>
  )
}
