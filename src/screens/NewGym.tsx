import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAll, newId, put, type Gym } from '../lib/store'
import type { Unit } from '../lib/types'
import { saveSettings, useApp } from '../lib/useApp'
import { Back } from './parts'

type Template = Gym['template']

const KIT: Record<Template, { item: string; on: boolean }[]> = {
  hotel: [
    { item: 'Treadmill', on: true }, { item: 'Bike or cross-trainer', on: true }, { item: 'Dumbbells to 26 kg', on: true },
    { item: 'Adjustable bench', on: true }, { item: 'Cable machine', on: true }, { item: 'Mats and ball', on: true },
    { item: 'Smith machine', on: false },
  ],
  home: [
    { item: 'Rack', on: true }, { item: 'Barbell and plates', on: true }, { item: 'Adjustable bench', on: true },
    { item: 'Dumbbells', on: true }, { item: 'Pull-up bar', on: true }, { item: 'Cable machine', on: false },
  ],
  full: [
    { item: 'Plate-loaded machines', on: true }, { item: 'Stack machines', on: true }, { item: 'Cables', on: true },
    { item: 'Dumbbells', on: true }, { item: 'Racks and barbells', on: true }, { item: 'Smith machine', on: true },
  ],
  chain: [
    { item: 'Chain standard kit', on: true }, { item: 'Smith machine', on: true }, { item: 'Leg press', on: true },
  ],
}

export default function NewGym() {
  const app = useApp()
  const navigate = useNavigate()
  const [gyms, setGyms] = useState<Gym[]>([])
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [template, setTemplate] = useState<Template>('hotel')
  const [unit, setUnit] = useState<Unit>('kg')
  const [kit, setKit] = useState(KIT.hotel)

  useEffect(() => {
    getAll('gyms').then((g) => {
      setGyms(g)
      setAdding(g.length === 0)
    })
  }, [])

  const pick = async (id: string) => {
    await saveSettings({ currentGymId: id })
    navigate('/')
  }

  const create = async () => {
    if (!name.trim()) return
    const gym: Gym = { id: newId(), name: name.trim(), city: '', template, unit, kit: kit.filter((k) => k.on).map((k) => k.item) }
    await put('gyms', gym)
    await pick(gym.id)
  }

  if (!adding) {
    return (
      <div className="screen">
        <div className="topbar"><Back to="/" /></div>
        <header style={{ paddingTop: '0.25rem' }}><h1>Which gym?</h1></header>
        <main>
          {gyms.map((g) =>
            g.id === app.gym?.id ? (
              <button key={g.id} type="button" className="current" onClick={() => pick(g.id)}>{g.name}</button>
            ) : (
              <button key={g.id} type="button" className="row" style={{ border: 'none', background: 'none', textAlign: 'left' }} onClick={() => pick(g.id)}>{g.name}</button>
            ),
          )}
        </main>
        <footer>
          <button type="button" className="second-action" style={{ justifyContent: 'center' }} onClick={() => setAdding(true)}>New gym</button>
        </footer>
      </div>
    )
  }

  return (
    <div className="screen">
      <div className="topbar"><Back to="/" /></div>
      <header style={{ paddingTop: '0.25rem' }}><h1>New gym</h1></header>
      <main style={{ gap: '0.75rem' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="quiet">Name and city</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Hilton, Lisbon"
            style={{ minHeight: '3.5rem', padding: '0 1rem', borderRadius: 'var(--radius-control)', border: '2px solid var(--line)', background: 'var(--surface)' }} />
        </label>
        <div role="group" aria-label="Type of gym" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
          {(['hotel', 'home', 'full', 'chain'] as Template[]).map((t) => (
            <button key={t} type="button" className="choice" style={{ padding: 0, textAlign: 'center' }} aria-pressed={template === t}
              onClick={() => { setTemplate(t); setKit(KIT[t]) }}>
              {t === 'full' ? 'Full' : t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Plates and dumbbells in" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
          {(['kg', 'lb'] as Unit[]).map((u) => (
            <button key={u} type="button" className="choice" style={{ textAlign: 'center' }} aria-pressed={unit === u} onClick={() => setUnit(u)}>Mostly {u}</button>
          ))}
        </div>
        <fieldset style={{ margin: 0, padding: 0, border: 'none', display: 'flex', flexDirection: 'column' }}>
          <legend className="quiet" style={{ paddingBottom: 6 }}>Untick what's missing</legend>
          {kit.map((k, i) => (
            <label key={k.item} style={{ minHeight: '3.1rem', display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
              <input type="checkbox" checked={k.on} style={{ width: 28, height: 28, accentColor: '#fff' }}
                onChange={() => setKit(kit.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} />
              {k.item}
            </label>
          ))}
        </fieldset>
        {!name.trim() && <span className="quiet">Add a name to continue.</span>}
      </main>
      <footer>
        <button type="button" className="main-action" onClick={create} aria-disabled={!name.trim()}>Save and train here</button>
      </footer>
    </div>
  )
}
