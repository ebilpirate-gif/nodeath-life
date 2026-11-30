// Reads a Jeff Nippard "Pure Bodybuilding"-style sheet into a Programme.
// Works on plain rows (arrays of cells) so it runs in the browser and in tests.
//
// Excel quirk: ranges such as "8-10" or "2-3" are often stored as dates
// (10 August, 3 February). Every date cell is turned back into "month-day".

import type { Block, Day, ImportIssue, ImportResult, Programme, Slot, Week, WeakPointOption } from './types'

type Cell = string | number | boolean | Date | null | undefined
type Row = Cell[]

export function cellText(c: Cell): string | null {
  if (c === null || c === undefined) return null
  if (c instanceof Date) return `${c.getUTCMonth() + 1}-${c.getUTCDate()}`
  const s = String(c).replace(/\r/g, '').trim()
  return s === '' ? null : s
}

export function parseRange(text: string | null): { low: number | null; high: number | null } {
  if (!text) return { low: null, high: null }
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/)
  if (m) return { low: Number(m[1]), high: Number(m[2]) }
  const n = text.match(/\d+(?:\.\d+)?/)
  return n ? { low: Number(n[0]), high: Number(n[0]) } : { low: null, high: null }
}

const headerIndex = (row: Row) => {
  const idx: Record<string, number> = {}
  row.forEach((c, i) => {
    const t = cellText(c)
    if (t) idx[t] = i
  })
  return idx
}

const isWeekHeader = (row: Row) => {
  const first = cellText(row[0])
  return !!first && /^Week \d+$/.test(first) && row.some((c) => cellText(c) === 'Exercise')
}

export function importNippardRows(rows: Row[]): ImportResult {
  const issues: ImportIssue[] = []
  const programme: Programme = {
    name: cellText(rows[0]?.[0]) ?? 'Imported programme',
    author: /nippard/i.test(rows.slice(0, 3).map((r) => cellText(r[0]) ?? '').join(' ')) ? 'Jeff Nippard' : null,
    blocks: [],
    weakPoints: [],
    warmupPercentages: {},
  }

  // Warm-up protocol: "N Warm-Up Set(s) Listed" -> percentages
  for (const row of rows) {
    const label = row.map(cellText).find(Boolean)
    const m = label?.match(/^(\d) Warm-Up Sets? Listed/i)
    if (m) {
      const text = row.map(cellText).filter(Boolean).join(' ')
      const pcts = [...text.matchAll(/~?(\d{2})%/g)].map((x) => Number(x[1]))
      if (pcts.length) programme.warmupPercentages[Number(m[1])] = pcts
    }
  }

  // Weak points table
  const wpStart = rows.findIndex((r) => r.some((c) => cellText(c) === 'WEAK POINTS TABLE'))
  if (wpStart >= 0) {
    let current: WeakPointOption | null = null
    for (let i = wpStart + 2; i < rows.length; i++) {
      const row = rows[i]
      if (cellText(row[0])?.startsWith('BLOCK')) break
      const cells = row.map(cellText)
      const options = cells
        .map((t, col) => ({ t, col }))
        .filter((x): x is { t: string; col: number } => !!x.t && /^\d+\.\s/.test(x.t))
      const area = cells.find((t, col) => !!t && !/^\d+\.\s/.test(t) && !/^Pick one/i.test(t) && col < 4)
      if (area && options.length) {
        current = { area, first: [], second: [] }
        programme.weakPoints.push(current)
      }
      if (current) {
        for (const o of options) {
          const name = o.t.replace(/^\d+\.\s*/, '')
          ;(o.col <= 4 ? current.first : current.second).push(name)
        }
      }
    }
  }

  // Blocks, weeks, days, slots
  let block: Block | null = null
  let week: Week | null = null
  let day: Day | null = null
  let idx: Record<string, number> = {}
  let introNext = false

  const col = (row: Row, name: string) => (idx[name] === undefined ? null : cellText(row[idx[name]]))

  for (const row of rows) {
    const first = cellText(row[0])

    if (first?.startsWith('BLOCK')) {
      block = { position: programme.blocks.length + 1, name: first.replace(/^BLOCK \d+:\s*/i, ''), weeks: [] }
      programme.blocks.push(block)
      introNext = false
      continue
    }
    if (first && /^IMPORTANT NOTE/i.test(first) && /INTRO|DELOAD/i.test(first)) {
      introNext = true
      continue
    }
    if (isWeekHeader(row)) {
      if (!block) {
        block = { position: 1, name: null, weeks: [] }
        programme.blocks.push(block)
      }
      idx = headerIndex(row)
      week = {
        number: Number(first!.split(' ')[1]),
        kind: introNext ? 'intro' : 'normal',
        note: null,
        days: [],
      }
      introNext = false
      block.weeks.push(week)
      day = null
      continue
    }
    if (!week) continue

    if (first === 'Rest Day') {
      if (day) day.restDaysAfter += 1
      continue
    }

    const exerciseRaw = col(row, 'Exercise')
    if (!exerciseRaw) continue

    if (first) {
      day = { position: week.days.length + 1, name: first, restDaysAfter: 0, slots: [] }
      week.days.push(day)
    }
    if (!day) {
      issues.push({ week: week.number, day: null, exercise: exerciseRaw, problem: 'Exercise before any day name' })
      continue
    }

    const superset = exerciseRaw.match(/^([A-Z])(\d):\s*/)
    const exercise = superset ? exerciseRaw.slice(superset[0].length) : exerciseRaw
    const technique = col(row, 'Last-Set Intensity Technique')
    const reps = parseRange(col(row, 'Reps'))
    const warm = parseRange(col(row, 'Warm-up Sets'))
    const working = parseRange(col(row, 'Working Sets'))

    const slot: Slot = {
      position: day.slots.length + 1,
      supersetGroup: superset ? superset[1] : null,
      exercise,
      weakPointChoice: /weak point/i.test(exercise),
      warmupSets: warm.low ?? 0,
      workingSets: working.low ?? 0,
      repsLow: reps.low,
      repsHigh: reps.high,
      earlyRpe: col(row, 'Early Set RPE'),
      lastRpe: col(row, 'Last Set RPE'),
      rest: col(row, 'Rest'),
      technique: technique && technique !== 'N/A' ? technique.replace(/\s+/g, ' ') : null,
      alternatives: [col(row, 'Substitution Option 1'), col(row, 'Substitution Option 2')].filter(
        (x): x is string => !!x && x !== 'N/A',
      ),
      notes: col(row, 'Notes'),
    }
    if (!slot.workingSets) issues.push({ week: week.number, day: day.name, exercise, problem: 'No working sets' })
    if (slot.repsLow === null && !/AMRAP/i.test(exerciseRaw + (col(row, 'Reps') ?? ''))) issues.push({ week: week.number, day: day.name, exercise, problem: 'No rep range' })
    day.slots.push(slot)
  }

  if (!programme.blocks.length) issues.push({ week: 0, day: null, exercise: null, problem: 'No weeks found' })
  return { programme, issues }
}
