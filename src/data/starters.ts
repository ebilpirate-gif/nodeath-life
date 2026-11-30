// Free programmes written for nodeath.life (not copied from any paid programme).
// Plain, machine-friendly, sensible for lifters over 40: moderate volume, intro week, deload.

import type { Day, Programme, Slot, Week } from '../lib/types'

export interface LibraryEntry {
  id: string
  summary: string
  daysPerWeek: number
  level: 'New' | 'Intermediate' | 'Any'
  programme: Programme
}

type S = [exercise: string, sets: number, low: number, high: number, rest: string, alternatives?: string[]]

const slot = ([exercise, sets, low, high, rest, alternatives = []]: S, i: number, lastRpe: string): Slot => ({
  position: i + 1,
  supersetGroup: null,
  exercise,
  weakPointChoice: false,
  warmupSets: i < 2 ? 2 : 1,
  workingSets: sets,
  repsLow: low,
  repsHigh: high,
  earlyRpe: '7-8',
  lastRpe,
  rest,
  technique: null,
  alternatives,
  notes: null,
})

function build(name: string, days: { name: string; restAfter: number; slots: S[] }[], weeks: number): Programme {
  const ws: Week[] = []
  for (let n = 1; n <= weeks; n++) {
    const kind: Week['kind'] = n === 1 ? 'intro' : n === weeks ? 'deload' : 'normal'
    const lastRpe = kind === 'normal' ? (n <= 3 ? '8' : '9') : '7'
    const ds: Day[] = days.map((d, i) => ({
      position: i + 1,
      name: d.name,
      restDaysAfter: d.restAfter,
      slots: d.slots.map((s, j) => {
        const sl = slot(s, j, lastRpe)
        if (kind === 'deload') sl.workingSets = Math.max(1, sl.workingSets - 1)
        return sl
      }),
    }))
    ws.push({ number: n, kind, note: kind === 'intro' ? 'Easy week: learn the machines, leave reps in the tank.' : kind === 'deload' ? 'Lighter week to recover.' : null, days: ds })
  }
  return {
    name,
    author: 'nodeath.life',
    blocks: [{ position: 1, name: null, weeks: ws }],
    weakPoints: [],
    warmupPercentages: { 1: [60], 2: [50, 70], 3: [45, 65, 85] },
  }
}

const fullBody = build(
  'Starter Full Body',
  [
    { name: 'Full Body A', restAfter: 1, slots: [
      ['Leg Press', 3, 10, 12, '2-3 min', ['Hack Squat', 'Goblet Squat']],
      ['Machine Chest Press', 3, 8, 12, '2-3 min', ['DB Bench Press', 'Push-Up']],
      ['Lat Pulldown', 3, 10, 12, '2 min', ['Assisted Pull-Up', 'Cable Row']],
      ['Seated Leg Curl', 2, 10, 15, '1-2 min', ['Lying Leg Curl']],
      ['Machine Lateral Raise', 2, 12, 15, '1 min', ['DB Lateral Raise', 'Cable Lateral Raise']],
      ['Cable Crunch', 2, 12, 15, '1 min', ['Machine Crunch']],
    ] },
    { name: 'Full Body B', restAfter: 1, slots: [
      ['Hack Squat', 3, 8, 12, '2-3 min', ['Leg Press', 'Goblet Squat']],
      ['Seated Cable Row', 3, 10, 12, '2 min', ['Chest-Supported Machine Row', 'DB Row']],
      ['Machine Shoulder Press', 3, 8, 12, '2 min', ['DB Shoulder Press']],
      ['Leg Extension', 2, 12, 15, '1-2 min', ['Split Squat']],
      ['Cable Triceps Pressdown', 2, 10, 15, '1 min', ['Overhead Cable Triceps Extension']],
      ['Cable Curl', 2, 10, 15, '1 min', ['DB Curl']],
    ] },
    { name: 'Full Body C', restAfter: 2, slots: [
      ['Romanian Deadlift', 3, 8, 10, '2-3 min', ['Hip Thrust Machine', 'Back Extension']],
      ['Incline Machine Press', 3, 8, 12, '2 min', ['Incline DB Press']],
      ['Assisted Pull-Up', 3, 6, 10, '2 min', ['Lat Pulldown']],
      ['Walking Lunge', 2, 10, 12, '2 min', ['Split Squat', 'Leg Press']],
      ['Reverse Pec Deck', 2, 12, 15, '1 min', ['Cable Face Pull']],
      ['Standing Calf Raise', 3, 12, 15, '1 min', ['Seated Calf Raise', 'Leg Press Calf Raise']],
    ] },
  ],
  8,
)

const upperLower = build(
  'Upper / Lower',
  [
    { name: 'Upper 1', restAfter: 0, slots: [
      ['Machine Chest Press', 3, 6, 10, '2-3 min', ['DB Bench Press']],
      ['Chest-Supported Machine Row', 3, 8, 12, '2 min', ['Seated Cable Row']],
      ['Machine Shoulder Press', 3, 8, 12, '2 min', ['DB Shoulder Press']],
      ['Lat Pulldown', 3, 10, 12, '2 min', ['Assisted Pull-Up']],
      ['Cable Lateral Raise', 2, 12, 15, '1 min', ['DB Lateral Raise']],
      ['Cable Curl', 2, 10, 15, '1 min', ['DB Curl']],
      ['Cable Triceps Pressdown', 2, 10, 15, '1 min', ['Overhead Cable Triceps Extension']],
    ] },
    { name: 'Lower 1', restAfter: 1, slots: [
      ['Leg Press', 3, 8, 12, '2-3 min', ['Hack Squat']],
      ['Romanian Deadlift', 3, 8, 10, '2-3 min', ['Back Extension']],
      ['Leg Extension', 2, 12, 15, '1-2 min', ['Split Squat']],
      ['Seated Leg Curl', 3, 10, 15, '1-2 min', ['Lying Leg Curl']],
      ['Standing Calf Raise', 3, 12, 15, '1 min', ['Seated Calf Raise']],
      ['Cable Crunch', 2, 12, 15, '1 min', ['Machine Crunch']],
    ] },
    { name: 'Upper 2', restAfter: 0, slots: [
      ['Incline Machine Press', 3, 8, 12, '2 min', ['Incline DB Press']],
      ['Seated Cable Row', 3, 10, 12, '2 min', ['DB Row']],
      ['Pec Deck', 2, 12, 15, '1-2 min', ['Cable Fly']],
      ['Assisted Pull-Up', 3, 6, 10, '2 min', ['Lat Pulldown']],
      ['Reverse Pec Deck', 2, 12, 15, '1 min', ['Cable Face Pull']],
      ['Preacher Curl Machine', 2, 10, 12, '1 min', ['DB Curl']],
      ['Overhead Cable Triceps Extension', 2, 10, 15, '1 min', ['Cable Triceps Pressdown']],
    ] },
    { name: 'Lower 2', restAfter: 2, slots: [
      ['Hack Squat', 3, 8, 12, '2-3 min', ['Leg Press']],
      ['Hip Thrust Machine', 3, 8, 12, '2 min', ['Glute Bridge']],
      ['Lying Leg Curl', 3, 10, 15, '1-2 min', ['Seated Leg Curl']],
      ['Hip Adduction Machine', 2, 12, 15, '1 min', ['Cable Adduction']],
      ['Seated Calf Raise', 3, 12, 15, '1 min', ['Standing Calf Raise']],
    ] },
  ],
  8,
)

export const LIBRARY: LibraryEntry[] = [
  { id: 'starter-full-body', summary: 'Three full-body days a week, mostly machines. A gentle start, then steady progress.', daysPerWeek: 3, level: 'New', programme: fullBody },
  { id: 'upper-lower', summary: 'Four days a week, upper and lower body split. More volume for steady gains.', daysPerWeek: 4, level: 'Intermediate', programme: upperLower },
]
