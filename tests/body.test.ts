import { describe, expect, it } from 'vitest'
import { bodyFatPercent, ratios, sevenDayAverage } from '../src/lib/body'

describe('body maths', () => {
  it('matches the Jackson–Pollock 3-site check (12+10+10 mm, age 53, male → 12.2%)', () => {
    expect(bodyFatPercent('male', 53, 32)).toBeCloseTo(12.2, 1)
  })
  it('uses the women’s formula', () => {
    expect(bodyFatPercent('female', 40, 60)).toBeGreaterThan(20)
  })
  it('averages the last seven days', () => {
    const avg = sevenDayAverage([
      { date: '2026-11-01', value: 70 },
      { date: '2026-11-03', value: 72 },
      { date: '2026-11-10', value: 71 },
    ])
    expect(avg.map((a) => +a.value.toFixed(1))).toEqual([70, 71, 71])
  })
  it('works out classic proportions and left/right gaps', () => {
    const r = ratios({ shoulders: 46, waist: 31, wrist: 7, arm_r: 13, arm_l: 12.5, ankle: 9, calf_r: 15 }, 'in')
    expect(r[0]).toEqual({ label: 'Shoulders to waist', yours: '1.48', classic: '1.62' })
    expect(r.find((x) => x.label.startsWith('Arm (')).classic).toBe('17.6 in')
    expect(r.some((x) => x.label === 'Arm left vs right')).toBe(true)
  })
})
