import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { exerciseFor } from '../lib/plan'
import { ensureSession } from '../lib/session'
import { newId, put } from '../lib/store'
import type { Joint, Side } from '../lib/types'
import { useApp } from '../lib/useApp'
import { Back } from './parts'

const JOINTS: Joint[] = ['shoulder', 'elbow', 'wrist', 'back', 'hip', 'knee']
const SIDES: Side[] = ['left', 'right', 'both']
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export default function Twinge() {
  const { slot } = useParams()
  const app = useApp()
  const navigate = useNavigate()
  const [joint, setJoint] = useState<Joint | null>(null)
  const [side, setSide] = useState<Side>('both')
  if (!app.today || !app.enrolment || !app.gym) return <div className="screen" />
  const exercise = exerciseFor(app.today.day.slots[Number(slot)], app.enrolment.swaps)

  const save = async () => {
    if (!joint) return
    const session = await ensureSession(app.enrolment!, app.gym!, app.session)
    await put('twinges', { id: newId(), sessionId: session.id, exercise, joint, side, loggedAt: new Date().toISOString() })
    navigate(-1)
  }

  return (
    <div className="screen">
      <div className="topbar"><Back to={`/exercise/${slot}`} /></div>
      <header style={{ paddingTop: '0.5rem' }}>
        <h1>Where?</h1>
        <span className="quiet">{exercise}</span>
      </header>
      <main style={{ gap: '0.75rem' }}>
        <div role="group" aria-label="Joint" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
          {JOINTS.map((j) => (
            <button key={j} type="button" className="choice" style={{ minHeight: '4rem', textAlign: 'center' }} aria-pressed={joint === j} onClick={() => setJoint(j)}>{cap(j)}</button>
          ))}
        </div>
        <div role="group" aria-label="Side" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem', marginTop: '0.75rem' }}>
          {SIDES.map((s) => (
            <button key={s} type="button" className="choice" style={{ textAlign: 'center', padding: 0 }} aria-pressed={side === s} onClick={() => setSide(s)}>{cap(s)}</button>
          ))}
        </div>
        {!joint && <span className="quiet">Pick where you felt it.</span>}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={save} aria-disabled={!joint}>Save twinge</button>
      </footer>
    </div>
  )
}
