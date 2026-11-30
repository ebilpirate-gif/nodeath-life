import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SKINFOLD_SITES, TAPE_SITES } from '../lib/body'
import { get, put, type BodyEntry } from '../lib/store'
import { useApp } from '../lib/useApp'
import { Back } from './parts'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type Fields = Record<string, string>

export default function BodyLog() {
  const app = useApp()
  const navigate = useNavigate()
  const [weight, setWeight] = useState('')
  const [folds, setFolds] = useState<Fields>({})
  const [tape, setTape] = useState<Fields>({})
  const date = today()

  useEffect(() => {
    get('body', date).then((e) => {
      if (!e) return
      if (e.weightKg) setWeight(String(e.weightKg))
      setFolds(Object.fromEntries(Object.entries(e.skinfoldsMm ?? {}).map(([k, v]) => [k, String(v)])))
      setTape(Object.fromEntries(Object.entries(e.tape ?? {}).map(([k, v]) => [k, String(v)])))
    })
  }, [date])

  if (app.loading) return <div className="screen" />
  const s = app.settings
  const b = s.body
  if (!b) return <div className="screen" />
  const unit = s.tapeUnit ?? 'cm'
  const sites = SKINFOLD_SITES[s.sex ?? 'male']

  const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Number(v))
  const clean = (f: Fields) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, num(v)]).filter(([, v]) => v !== undefined)) as Record<string, number>

  const save = async () => {
    const entry: BodyEntry = {
      id: date,
      date,
      weightKg: b.weight ? num(weight) : undefined,
      skinfoldsMm: b.skinfolds ? clean(folds) : undefined,
      tape: b.tape || b.ratios ? clean(tape) : undefined,
      tapeUnit: unit,
    }
    await put('body', entry)
    navigate('/body')
  }

  return (
    <div className="screen">
      <div className="topbar"><Back to="/body" /></div>
      <header style={{ paddingTop: '0.25rem' }}>
        <h1>Today</h1>
        <span className="quiet">Same time of day, same side, same person where you can.</span>
      </header>
      <main style={{ gap: '1.25rem' }}>
        {b.weight && <Field label="Weight" unit="kg" value={weight} onChange={setWeight} />}
        {b.skinfolds && (
          <Group title="Skinfolds, mm">
            {sites.map((site) => (
              <Field key={site.key} label={site.label} unit="mm" value={folds[site.key] ?? ''} onChange={(v) => setFolds({ ...folds, [site.key]: v })} />
            ))}
          </Group>
        )}
        {(b.tape || b.ratios) && (
          <Group title={`Tape, ${unit}`}>
            {TAPE_SITES.flatMap((site) =>
              (site.sides ? [['_l', 'left'], ['_r', 'right']] : [['', '']]).map(([suffix, side]) => {
                const k = `${site.key}${suffix}`
                return <Field key={k} label={side ? `${site.label}, ${side}` : site.label} unit={unit} value={tape[k] ?? ''} onChange={(v) => setTape({ ...tape, [k]: v })} />
              }),
            )}
          </Group>
        )}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={save}>Save</button>
      </footer>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset style={{ margin: 0, padding: 0, border: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <legend className="quiet" style={{ paddingBottom: 6 }}>{title}</legend>
      {children}
    </fieldset>
  )
}

function Field({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minHeight: '3.5rem' }}>
      <span style={{ flexGrow: 1 }}>{label}</span>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(',', '.'))} aria-label={`${label} in ${unit}`}
        style={{ width: '6.5rem', minHeight: '3.25rem', padding: '0 0.75rem', textAlign: 'right', borderRadius: 'var(--radius-control)', border: '2px solid var(--line)', background: 'var(--surface)' }} />
      <span className="quiet" style={{ width: '2rem' }}>{unit}</span>
    </label>
  )
}
