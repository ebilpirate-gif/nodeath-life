// Body composition maths. Shown as trends and "where you are", never as scores.

export type Sex = 'male' | 'female'
export type TapeUnit = 'cm' | 'in'

export const SKINFOLD_SITES: Record<Sex, { key: string; label: string }[]> = {
  male: [
    { key: 'chest', label: 'Chest' },
    { key: 'abdomen', label: 'Abdomen' },
    { key: 'thigh', label: 'Thigh' },
  ],
  female: [
    { key: 'triceps', label: 'Triceps' },
    { key: 'suprailiac', label: 'Suprailiac' },
    { key: 'thigh', label: 'Thigh' },
  ],
}

export const TAPE_SITES: { key: string; label: string; sides?: boolean }[] = [
  { key: 'neck', label: 'Neck' },
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'hips', label: 'Hips' },
  { key: 'arm', label: 'Arm, flexed', sides: true },
  { key: 'forearm', label: 'Forearm', sides: true },
  { key: 'thigh', label: 'Thigh', sides: true },
  { key: 'calf', label: 'Calf', sides: true },
  { key: 'wrist', label: 'Wrist' },
  { key: 'ankle', label: 'Ankle' },
]

/** Jackson–Pollock 3-site body density, then Siri body fat %. */
export function bodyFatPercent(sex: Sex, ageYears: number, sumMm: number): number {
  const s = sumMm
  const density =
    sex === 'male'
      ? 1.10938 - 0.0008267 * s + 0.0000016 * s * s - 0.0002574 * ageYears
      : 1.0994921 - 0.0009929 * s + 0.0000023 * s * s - 0.0001392 * ageYears
  return 495 / density - 450
}

/** Trailing 7-day average for each day that has a reading. */
export function sevenDayAverage(points: { date: string; value: number }[]): { date: string; value: number }[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((p) => {
    const end = Date.parse(p.date)
    const window = sorted.filter((q) => {
      const t = Date.parse(q.date)
      return t <= end && t > end - 7 * 864e5
    })
    return { date: p.date, value: window.reduce((a, q) => a + q.value, 0) / window.length }
  })
}

const GOLDEN = 1.618

export interface RatioLine {
  label: string
  yours: string
  classic: string
}

/** Classic proportions from tape measurements (any one unit). */
export function ratios(tape: Record<string, number>, unit: TapeUnit): RatioLine[] {
  const out: RatioLine[] = []
  const f = (v: number) => `${Math.round(v * 10) / 10} ${unit}`
  if (tape.shoulders && tape.waist) {
    out.push({ label: 'Shoulders to waist', yours: (tape.shoulders / tape.waist).toFixed(2), classic: GOLDEN.toFixed(2) })
  }
  const arm = Math.max(tape.arm_r ?? 0, tape.arm_l ?? 0)
  const calf = Math.max(tape.calf_r ?? 0, tape.calf_l ?? 0)
  if (tape.wrist && arm) out.push({ label: 'Arm (from wrist)', yours: f(arm), classic: f(tape.wrist * 2.52) })
  if (tape.ankle && calf) out.push({ label: 'Calf (from ankle)', yours: f(calf), classic: f(tape.ankle * 1.92) })
  if (tape.neck && arm) out.push({ label: 'Neck = arm = calf', yours: [tape.neck, arm, calf].filter(Boolean).map(f).join(' · '), classic: 'equal' })
  for (const site of ['arm', 'forearm', 'thigh', 'calf']) {
    const l = tape[`${site}_l`]
    const r = tape[`${site}_r`]
    if (l && r && Math.abs(l - r) >= 0.25) out.push({ label: `${site[0].toUpperCase() + site.slice(1)} left vs right`, yours: `${f(l)} · ${f(r)}`, classic: 'even' })
  }
  return out
}
