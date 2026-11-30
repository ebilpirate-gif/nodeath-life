// Turns a programme into the ordered list of training days the person works through,
// and finds the machine and history to use for each exercise.

import type { Day, Programme, Slot } from './types'
import type { Machine } from './load'
import { getAll, newId, put, setsForMachine, type Gym, type GymMachine, type SetLog } from './store'

export interface PlanDay {
  index: number
  blockName: string | null
  weekNumber: number
  weekKind: 'normal' | 'intro' | 'deload'
  day: Day
}

export function flattenDays(p: Programme): PlanDay[] {
  const out: PlanDay[] = []
  for (const b of p.blocks)
    for (const w of b.weeks)
      for (const d of w.days) out.push({ index: out.length, blockName: b.name, weekNumber: w.number, weekKind: w.kind, day: d })
  return out
}

/** The exercise actually done for a slot, after standing swaps and the weak-point choice. */
export function exerciseFor(slot: Slot, swaps: Record<string, string>): string {
  return swaps[slot.exercise] ?? slot.exercise
}

const DEFAULT_DUMBBELL_STEP = 2
const BODYWEIGHT = /pull-?up|chin-?up|push-?up|\bdips?\b|glute-ham|nordic|hanging .*raise|inverted row|pistol/i

/** Finds this gym's machine for an exercise, or quietly creates a plain one so logging is never blocked. */
export async function machineFor(gym: Gym, exercise: string): Promise<GymMachine> {
  const all = await getAll('machines')
  const found = all.find((m) => m.gymId === gym.id && m.exercise === exercise)
  if (found) return found
  const isDumbbell = /\bDB\b|dumbbell/i.test(exercise)
  const isBodyweight = BODYWEIGHT.test(exercise)
  const m: GymMachine = {
    id: newId(),
    gymId: gym.id,
    exercise,
    label: exercise,
    unit: gym.unit,
    loading: 'none',
    startKg: null,
    ...(isBodyweight ? { bodyweight: true } : {}),
    ...(isDumbbell && gym.template === 'hotel' ? { maxWeight: 26, dumbbellStep: DEFAULT_DUMBBELL_STEP } : {}),
  }
  await put('machines', m)
  return m
}

export function asMachine(m: GymMachine): Machine {
  return {
    unit: m.unit,
    loading: m.loading,
    startKg: m.startKg,
    plates: m.plates,
    stackStep: m.stackStep,
    maxWeight: m.maxWeight,
    dumbbellStep: m.dumbbellStep,
  }
}

/** Working sets from the last two sessions on this machine, newest first. */
export async function history(machineId: string, excludeSessionId?: string): Promise<SetLog[][]> {
  const sets = (await setsForMachine(machineId)).filter((s) => s.kind === 'working' && s.sessionId !== excludeSessionId)
  const bySession = new Map<string, SetLog[]>()
  for (const s of sets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s])
  return [...bySession.values()]
    .map((list) => list.sort((a, b) => a.setNumber - b.setNumber))
    .sort((a, b) => b[0].loggedAt.localeCompare(a[0].loggedAt))
    .slice(0, 2)
}

export const restSeconds = (rest: string | null): number => {
  const m = rest?.match(/(\d+)(?:\s*-\s*(\d+))?\s*min/)
  if (!m) return 120
  return Number(m[1]) * 60 // start of the range; the bar keeps going past it
}
