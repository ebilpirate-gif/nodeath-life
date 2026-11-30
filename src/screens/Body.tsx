import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { bodyFatPercent, ratios, sevenDayAverage, TAPE_SITES } from '../lib/body'
import { getAll, type BodyEntry, type BodySettings, type Settings } from '../lib/store'
import { saveSettings, useApp } from '../lib/useApp'
import { Back } from './parts'

const OFF: BodySettings = { weight: false, skinfolds: false, tape: false, ratios: false, hideScale: false }

export default function Body() {
  const app = useApp()
  const [entries, setEntries] = useState<BodyEntry[]>([])
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    getAll('body').then((e) => setEntries(e.sort((a, b) => a.date.localeCompare(b.date))))
  }, [app.settings])

  if (app.loading) return <div className="screen" />
  const s = app.settings
  const b = s.body ?? OFF
  const anyOn = b.weight || b.skinfolds || b.tape || b.ratios
  if (!anyOn || editing) return <BodySettingsView settings={s} onDone={() => setEditing(false)} />

  const weights = entries.filter((e) => e.weightKg).map((e) => ({ date: e.date, value: e.weightKg! }))
  const avg = sevenDayAverage(weights)
  const latestAvg = avg[avg.length - 1]?.value
  const firstAvg = avg[0]?.value
  const trend = latestAvg !== undefined && firstAvg !== undefined ? latestAvg - firstAvg : 0
  const folds = entries.filter((e) => e.skinfoldsMm && Object.keys(e.skinfoldsMm).length)
  const lastFold = folds[folds.length - 1]
  const sum = lastFold ? Object.values(lastFold.skinfoldsMm!).reduce((a, v) => a + v, 0) : null
  const age = s.birthYear ? new Date().getFullYear() - s.birthYear : null
  const bf = sum !== null && age && s.sex ? bodyFatPercent(s.sex, age, sum) : null
  const tapes = entries.filter((e) => e.tape && Object.keys(e.tape).length)
  const lastTape = tapes[tapes.length - 1]
  const firstTape = tapes[0]
  const unit = lastTape?.tapeUnit ?? s.tapeUnit ?? 'cm'

  return (
    <div className="screen">
      <div className="topbar"><Back to="/progress" /></div>
      <header style={{ paddingTop: '0.25rem' }}><h1>Body</h1></header>
      <main style={{ padding: '0 1.5rem', gap: '1.75rem' }}>
        {b.weight && (
          <Section title="Weight, 7-day average">
            {latestAvg === undefined ? <span className="quiet">No weigh-ins yet.</span> : b.hideScale ? (
              <span style={{ fontSize: 'var(--size-title)' }}>{Math.abs(trend) < 0.3 ? 'Steady' : trend < 0 ? 'Trending down' : 'Trending up'}</span>
            ) : (
              <>
                <span style={{ fontSize: 'var(--size-title)' }}>{latestAvg.toFixed(1)} kg</span>
                {avg.length > 1 && <span className="quiet">{trend >= 0 ? '+' : '−'}{Math.abs(trend).toFixed(1)} kg since {fmt(avg[0].date)}</span>}
              </>
            )}
            {avg.length > 1 && <Spark values={avg.map((a) => a.value)} />}
          </Section>
        )}
        {b.skinfolds && (
          <Section title="Skinfolds">
            {sum === null ? <span className="quiet">No readings yet.</span> : (
              <>
                <span style={{ fontSize: 'var(--size-title)' }}>{bf !== null ? `${bf.toFixed(1)}% fat` : `${sum} mm`}</span>
                <span className="quiet">{sum} mm total · {fmt(lastFold!.date)}{bf === null ? ' · add age and sex for %' : ''}</span>
              </>
            )}
            {folds.length > 1 && <Spark values={folds.map((f) => Object.values(f.skinfoldsMm!).reduce((a, v) => a + v, 0))} />}
          </Section>
        )}
        {b.tape && (
          <Section title="Tape">
            {!lastTape ? <span className="quiet">No measurements yet.</span> : TAPE_SITES.flatMap((site) =>
              (site.sides ? [`${site.key}_l`, `${site.key}_r`] : [site.key]).filter((k) => lastTape.tape![k]).map((k) => {
                const now = lastTape.tape![k]
                const then = firstTape !== lastTape ? firstTape.tape?.[k] : undefined
                const label = site.sides ? `${site.label} ${k.endsWith('_l') ? 'L' : 'R'}` : site.label
                return <Line key={k} left={label} right={`${now} ${unit}${then ? `  ${now - then >= 0 ? '+' : '−'}${Math.abs(now - then).toFixed(1)}` : ''}`} />
              }),
            )}
          </Section>
        )}
        {b.ratios && lastTape && (
          <Section title="Against classic proportions">
            {ratios(lastTape.tape!, unit).map((r) => <Line key={r.label} left={r.label} right={`${r.yours} · ${r.classic}`} />)}
            <span className="quiet">Yours · classic ideal</span>
          </Section>
        )}
        <button type="button" className="second-action" style={{ justifyContent: 'center' }} onClick={() => setEditing(true)}>Body settings</button>
      </main>
      <footer>
        <Link className="main-action" to="/body/log">Log measurements</Link>
      </footer>
    </div>
  )
}

function BodySettingsView({ settings, onDone }: { settings: Settings; onDone: () => void }) {
  const [b, setB] = useState<BodySettings>(settings.body ?? OFF)
  const [sex, setSex] = useState(settings.sex)
  const [year, setYear] = useState(settings.birthYear ? String(settings.birthYear) : '')
  const [tapeUnit, setTapeUnit] = useState(settings.tapeUnit ?? 'cm')
  const toggle = (k: keyof BodySettings) => setB({ ...b, [k]: !b[k] })
  const save = async () => {
    await saveSettings({ body: b, sex, birthYear: year ? Number(year) : undefined, tapeUnit })
    onDone()
  }
  const opt = (k: keyof BodySettings, label: string) => (
    <button type="button" className="choice" aria-pressed={b[k]} onClick={() => toggle(k)}>{label}</button>
  )
  return (
    <div className="screen">
      <div className="topbar"><Back to="/progress" /></div>
      <header style={{ paddingTop: '0.25rem' }}>
        <h1>Body</h1>
        <span className="quiet">Off until you switch it on. Only you see it.</span>
      </header>
      <main style={{ gap: '0.5rem' }}>
        {opt('weight', 'Weight')}
        {opt('skinfolds', 'Skinfolds (calipers)')}
        {opt('tape', 'Tape measurements')}
        {opt('ratios', 'Classic proportions')}
        {b.weight && opt('hideScale', 'Hide the scale number')}
        {b.skinfolds && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginTop: '0.75rem' }}>
            <button type="button" className="choice" style={{ textAlign: 'center', padding: 0 }} aria-pressed={sex === 'male'} onClick={() => setSex('male')}>Male</button>
            <button type="button" className="choice" style={{ textAlign: 'center', padding: 0 }} aria-pressed={sex === 'female'} onClick={() => setSex('female')}>Female</button>
            <input inputMode="numeric" placeholder="Born" aria-label="Year born" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
              style={{ minHeight: '3.5rem', padding: '0 0.75rem', borderRadius: 'var(--radius-control)', border: '2px solid var(--line)', background: 'var(--surface)' }} />
          </div>
        )}
        {(b.tape || b.ratios) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, marginTop: '0.75rem' }}>
            <button type="button" className="choice" style={{ textAlign: 'center' }} aria-pressed={tapeUnit === 'cm'} onClick={() => setTapeUnit('cm')}>Tape in cm</button>
            <button type="button" className="choice" style={{ textAlign: 'center' }} aria-pressed={tapeUnit === 'in'} onClick={() => setTapeUnit('in')}>Tape in inches</button>
          </div>
        )}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={save}>Save</button>
      </footer>
    </div>
  )
}

const fmt = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      <h2 className="quiet" style={{ margin: 0, fontSize: 'var(--size-normal)' }}>{title}</h2>
      {children}
    </section>
  )
}
const Line = ({ left, right }: { left: string; right: string }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}><span>{left}</span><span className="tabular">{right}</span></div>
)

function Spark({ values }: { values: number[] }) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 300},${56 - ((v - min) / span) * 48}`).join(' ')
  return (
    <svg viewBox="0 0 300 60" width="100%" height="60" role="img" aria-label="Trend line">
      <polyline points={pts} fill="none" stroke="var(--text)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}


