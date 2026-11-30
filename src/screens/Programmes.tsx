import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import readXlsxFile from 'read-excel-file/browser'
import { importNippardRows } from '../lib/importNippard'
import { getAll, newId, put, type StoredProgramme } from '../lib/store'
import type { ImportIssue } from '../lib/types'
import { useApp } from '../lib/useApp'
import { Tabs } from './parts'

export default function Programmes() {
  const app = useApp()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [list, setList] = useState<StoredProgramme[]>([])
  const [issues, setIssues] = useState<ImportIssue[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getAll('programmes').then(setList)
  }, [app.programme])

  const onFile = async (file: File) => {
    setError(null)
    try {
      const sheets = (await readXlsxFile(file)) as unknown as { data: unknown[][] }[] | unknown[][]
      const rows = (Array.isArray(sheets[0]) ? sheets : (sheets as { data: unknown[][] }[])[0].data) as never
      const { programme, issues } = importNippardRows(rows)
      if (!programme.blocks.length) throw new Error('No weeks found in that sheet.')
      const phase = file.name.match(/phase[\s_-]*(\d+)/i)
      if (phase && !/phase/i.test(programme.name)) programme.name = `${programme.name.replace(/^The /, '')} · Phase ${phase[1]}`
      const stored: StoredProgramme = { id: newId(), programme, importedAt: new Date().toISOString() }
      await put('programmes', stored)
      setIssues(issues)
      setList(await getAll('programmes'))
    } catch (e) {
      setError(`That file couldn't be read. ${(e as Error).message}`)
    }
  }

  const start = async (p: StoredProgramme) => {
    const current = app.enrolment
    await put('enrolments', {
      id: current?.id ?? newId(),
      programmeId: p.id,
      startedOn: new Date().toISOString().slice(0, 10),
      dayIndex: 0,
      weakPoint: null,
      swaps: current?.swaps ?? {},
    })
    navigate('/')
  }

  return (
    <div className="screen">
      <header><h1>Programmes</h1></header>
      <main style={{ gap: '0.25rem' }}>
        {list.map((p) => {
          const active = app.enrolment?.programmeId === p.id
          const weeks = p.programme.blocks.reduce((n, b) => n + b.weeks.length, 0)
          return active ? (
            <div key={p.id} className="row">
              <span style={{ flexGrow: 1 }}>{p.programme.name}</span>
              <span className="quiet">{app.today ? `Week ${app.today.weekNumber} of ${weeks}` : ''}</span>
            </div>
          ) : (
            <button key={p.id} type="button" className="current" onClick={() => start(p)}>
              <span style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontWeight: 'var(--weight-bold)' as never }}>{p.programme.name}</span>
                <span className="quiet">{weeks} weeks · tap to start</span>
              </span>
            </button>
          )
        })}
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
          Import a programme
        </button>
      </footer>
      <Tabs current="programmes" />
    </div>
  )
}
