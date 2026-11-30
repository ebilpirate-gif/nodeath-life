import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import readXlsxFile from 'read-excel-file/browser'
import { LIBRARY } from '../data/starters'
import { importNippardRows } from '../lib/importNippard'
import { getAll, newId, put, type StoredProgramme } from '../lib/store'
import type { ImportIssue } from '../lib/types'
import { useApp } from '../lib/useApp'
import { Chevron, Tabs } from './parts'

const weeksIn = (p: StoredProgramme['programme']) => p.blocks.reduce((n, b) => n + b.weeks.length, 0)

export async function startProgramme(p: StoredProgramme, current: { id: string; swaps: Record<string, string> } | null) {
  await put('enrolments', {
    id: current?.id ?? newId(),
    programmeId: p.id,
    startedOn: new Date().toISOString().slice(0, 10),
    dayIndex: 0,
    weakPoint: null,
    swaps: current?.swaps ?? {},
  })
}

export default function Programmes() {
  const app = useApp()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [mine, setMine] = useState<StoredProgramme[]>([])
  const [issues, setIssues] = useState<ImportIssue[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getAll('programmes').then(setMine)
  }, [app.programme, app.enrolment])

  const onFile = async (file: File) => {
    setError(null)
    try {
      const sheets = (await readXlsxFile(file)) as unknown as { data: unknown[][] }[] | unknown[][]
      const rows = (Array.isArray(sheets[0]) ? sheets : (sheets as { data: unknown[][] }[])[0].data) as never
      const { programme, issues } = importNippardRows(rows)
      if (!programme.blocks.length) throw new Error('No weeks found in that sheet.')
      const phase = file.name.match(/phase[\s_-]*(\d+)/i)
      if (phase && !/phase/i.test(programme.name)) programme.name = `${programme.name.replace(/^The /, '').replace(/ Program\b/, '').replace(/ - Full Body/, '')} · Phase ${phase[1]}`
      await put('programmes', { id: newId(), programme, importedAt: new Date().toISOString() })
      setIssues(issues)
      setMine(await getAll('programmes'))
    } catch (e) {
      setError(`That file couldn't be read. ${(e as Error).message}`)
    }
  }

  const onShelf = LIBRARY.filter((l) => !mine.some((m) => m.id === l.id))

  return (
    <div className="screen">
      <header><h1>Programmes</h1></header>
      <main>
        {mine.length > 0 && <h2 className="section-title">Yours</h2>}
        {mine.length > 0 && (
          <div className="group">
            {mine.map((p) => {
              const active = app.enrolment?.programmeId === p.id
              const weeks = weeksIn(p.programme)
              return active ? (
                <div key={p.id} className="item now" style={{ cursor: 'default', flexDirection: 'column', alignItems: 'stretch', padding: '1rem' }}>
                  <span>{p.programme.name}</span>
                  <span className="quiet">{app.today ? `Week ${app.today.weekNumber} of ${weeks}` : ''}</span>
                  {app.today && <div className="progress-track"><div className="progress-fill" style={{ width: `${(app.today.weekNumber / weeks) * 100}%` }} /></div>}
                </div>
              ) : (
                <Link key={p.id} to={`/programme/${p.id}`} className="item">
                  <span className="grow">{p.programme.name}</span>
                  <span className="side">{weeks} weeks</span>
                  <Chevron />
                </Link>
              )
            })}
          </div>
        )}

        {onShelf.length > 0 && <h2 className="section-title">Library</h2>}
        {onShelf.length > 0 && (
          <div className="group">
            {onShelf.map((l) => (
              <Link key={l.id} to={`/programme/${l.id}`} className="item">
                <span className="grow">
                  <span>{l.programme.name}</span>
                  <span className="quiet">{l.daysPerWeek} days a week · {l.level.toLowerCase()}</span>
                </span>
                <Chevron />
              </Link>
            ))}
          </div>
        )}

        {issues && (
          <p className="quiet" role="status">
            {issues.length ? `Imported with ${issues.length} thing${issues.length > 1 ? 's' : ''} to check.` : 'Imported. No problems found.'}
          </p>
        )}
        {error && <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
      </main>
      <footer>
        <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <button type="button" className="second-action" style={{ justifyContent: 'center' }} onClick={() => fileRef.current?.click()}>
          Import a spreadsheet
        </button>
        {!app.enrolment && mine.length === 0 && (
          <button type="button" className="main-action" onClick={() => navigate(`/programme/${LIBRARY[0].id}`)}>See the starter programme</button>
        )}
      </footer>
      <Tabs current="programmes" />
    </div>
  )
}
