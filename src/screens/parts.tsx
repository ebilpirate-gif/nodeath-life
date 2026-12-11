import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export function Tabs({ current }: { current: 'today' | 'programmes' | 'progress' }) {
  return (
    <nav className="tabs" aria-label="Main">
      <Link to="/" aria-current={current === 'today' ? 'page' : undefined}>
        {icon('M6 9v6M18 9v6M3 11v2M21 11v2M6 12h12')}<span>Today</span>
      </Link>
      <Link to="/programmes" aria-current={current === 'programmes' ? 'page' : undefined}>
        {icon('M4 5h16M4 12h16M4 19h10')}<span>Programme</span>
      </Link>
      <Link to="/progress" aria-current={current === 'progress' ? 'page' : undefined}>
        {icon('M4 19l5-6 4 3 7-9')}<span>Progress</span>
      </Link>
    </nav>
  )
}

export const Chevron = () => (
  <svg className="chev" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
)

export function Back({ to, label = 'Back' }: { to: string; label?: string }) {
  return (
    <Link to={to} aria-label={label} className="icon-button">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </Link>
  )
}

/** Rest bar: counts down from the rest time after the last logged set, buzzes at zero. */
export function RestBar({ since, seconds }: { since: string | null; seconds: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const elapsed = since ? Math.max(0, Math.floor((now - Date.parse(since)) / 1000)) : null
  useEffect(() => {
    if (elapsed === seconds && 'vibrate' in navigator) navigator.vibrate([200, 100, 200])
  }, [elapsed, seconds])
  if (elapsed === null || elapsed > seconds + 300) return null
  const left = seconds - elapsed
  const shown = Math.abs(left)
  const text = `${left < 0 ? '+' : ''}${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`
  return (
    <div className="rest-bar" role="timer" aria-label={`Rest ${text}`}>
      <span className="quiet">{left < 0 ? 'Go' : 'Rest'}</span>
      <div className="track"><div className="fill" style={{ width: `${Math.min(100, (elapsed / seconds) * 100)}%` }} /></div>
      <span className="tabular">{text}</span>
    </div>
  )
}

export function Stepper({ label, value, onChange, step, small, format }: {
  label: string
  value: number
  onChange: (v: number) => void
  step: number
  small?: boolean
  format?: (v: number) => string
}) {
  return (
    <div className={`stepper${small ? ' small' : ''}`}>
      <button type="button" aria-label={`Less ${label}`} onClick={() => onChange(Math.max(0, +(value - step).toFixed(3)))}>−</button>
      <output aria-label={label}>{format ? format(value) : value}</output>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(+(value + step).toFixed(3))}>+</button>
    </div>
  )
}

/** Stamped text with the × drawn at normal width (the wide cut of the font breaks it). */
export function Stamped({ text }: { text: string }) {
  const parts = text.split('×')
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span className="times">×</span>}
          {p}
        </span>
      ))}
    </>
  )
}
