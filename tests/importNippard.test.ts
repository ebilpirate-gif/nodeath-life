import { describe, expect, it } from 'vitest'
import { createReadStream, existsSync } from 'node:fs'
import readXlsxFile from 'read-excel-file/node'
import { importNippardRows, parseRange, cellText } from '../src/lib/importNippard'

const fixture = (name: string) => `${__dirname}/fixtures/${name}`
const load = async (name: string) => {
  const sheets = (await readXlsxFile(createReadStream(fixture(name)))) as unknown as { data: unknown[][] }[]
  return importNippardRows(sheets[0].data as never)
}

describe('range helpers', () => {
  it('turns Excel dates back into ranges', () => {
    expect(cellText(new Date(Date.UTC(2024, 7, 10)))).toBe('8-10')
    expect(parseRange('8-10')).toEqual({ low: 8, high: 10 })
    expect(parseRange('~2-3 min')).toEqual({ low: 2, high: 3 })
    expect(parseRange('12')).toEqual({ low: 12, high: 12 })
  })
})

const haveSheets = existsSync(fixture('pure-phase2.xlsx'))

describe.runIf(haveSheets)('Pure Bodybuilding Phase 2', async () => {
  const { programme, issues } = await load('pure-phase2.xlsx')
  const weeks = programme.blocks.flatMap((b) => b.weeks)

  it('reads two blocks of five weeks', () => {
    expect(programme.blocks).toHaveLength(2)
    expect(weeks.map((w) => w.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
  it('marks weeks 1 and 6 as intro weeks', () => {
    expect(weeks.filter((w) => w.kind === 'intro').map((w) => w.number)).toEqual([1, 6])
  })
  it('reads five days a week with rest days', () => {
    for (const w of weeks) expect(w.days).toHaveLength(5)
    expect(weeks[0].days[0].restDaysAfter).toBeGreaterThanOrEqual(0)
  })
  it('decodes rep ranges and techniques', () => {
    const first = weeks[0].days[0].slots[0]
    expect(first.exercise).toBe('Wide-Grip Pull-Up')
    expect([first.repsLow, first.repsHigh]).toEqual([8, 10])
    expect(first.warmupSets).toBe(2)
    expect(first.alternatives).toEqual(['Wide-Grip Machine Pulldown', 'Wide-Grip Lat Pulldown'])
  })
  it('reads warm-up percentages and weak points', () => {
    expect(programme.warmupPercentages[1]).toEqual([60])
    expect(programme.warmupPercentages[2]).toEqual([50, 70])
    expect(programme.weakPoints.length).toBeGreaterThanOrEqual(10)
    expect(programme.weakPoints[0].area).toBe('Shoulders')
  })
  it('has no import problems', () => {
    expect(issues).toEqual([])
  })
})

describe.runIf(existsSync(fixture('pure-phase1.xlsx')))('Pure Bodybuilding Phase 1', async () => {
  const { programme, issues } = await load('pure-phase1.xlsx')
  const weeks = programme.blocks.flatMap((b) => b.weeks)
  it('reads ten weeks with supersets', () => {
    expect(weeks).toHaveLength(10)
    const groups = weeks.flatMap((w) => w.days.flatMap((d) => d.slots)).filter((s) => s.supersetGroup)
    expect(groups.length).toBeGreaterThan(0)
  })
  it('has no import problems', () => {
    expect(issues).toEqual([])
  })
})
