// Nippard-style double progression with plain-words effort.
// Reps go up first; weight goes up when every working set hits the top of the range
// without running out of reps too early. Suggestions are always loadable on the machine.

import type { RepsLeft, Slot } from './types'
import { type Machine, snapKg, smallestJumpKg } from './load'

export interface LoggedSet {
  loadKg: number
  reps: number
  repsLeft?: RepsLeft | null
}

export type Suggestion =
  | { kind: 'none'; reason: string } // nothing to go on, or intro week
  | { kind: 'add_weight'; loadKg: number; reps: number[]; reason: string }
  | { kind: 'beat_reps'; loadKg: number; reps: number[]; reason: string }
  | { kind: 'drop_weight'; loadKg: number; reps: number[]; reason: string }

interface Input {
  slot: Pick<Slot, 'repsLow' | 'repsHigh' | 'workingSets'>
  last: LoggedSet[] // last session's working sets on this gym machine
  previous?: LoggedSet[] // the session before that, for "below range twice"
  machine: Machine
  introWeek?: boolean
}

const belowRange = (sets: LoggedSet[], low: number) => sets.some((s) => s.reps < low)

export function suggest({ slot, last, previous, machine, introWeek }: Input): Suggestion {
  if (introWeek) return { kind: 'none', reason: 'Intro week: keep it easy' }
  if (!last.length || slot.repsLow === null || slot.repsHigh === null) return { kind: 'none', reason: 'No history yet' }

  const low = slot.repsLow
  const high = slot.repsHigh
  const load = Math.max(...last.map((s) => s.loadKg))
  const allTop = last.length >= slot.workingSets && last.every((s) => s.reps >= high)
  const gaveOutEarly = last.slice(0, -1).some((s) => s.repsLeft === '0')

  if (allTop && !gaveOutEarly) {
    const jump = smallestJumpKg(load, machine)
    if (jump !== null) {
      const next = snapKg(load + jump, machine, 'up')
      // A big machine jump would knock reps below the range: keep adding reps instead.
      if ((next - load) / load <= 0.1) {
        return { kind: 'add_weight', loadKg: next, reps: Array(slot.workingSets).fill(low), reason: 'Hit the top of the range' }
      }
    }
    return { kind: 'beat_reps', loadKg: load, reps: Array(slot.workingSets).fill(high + 1), reason: 'Next weight up is a big jump: add reps first' }
  }

  if (belowRange(last, low) && previous && belowRange(previous, low)) {
    const down = snapKg(load * 0.95, machine, 'down')
    return { kind: 'drop_weight', loadKg: down, reps: Array(slot.workingSets).fill(low), reason: 'Below the range twice' }
  }

  // Same weight, one more rep where there's room, capped at the top of the range.
  const target = last.map((s) => Math.min(high, Math.max(low, s.reps + 1)))
  while (target.length < slot.workingSets) target.push(target[target.length - 1] ?? low)
  return { kind: 'beat_reps', loadKg: load, reps: target.slice(0, slot.workingSets), reason: 'Same weight, beat the reps' }
}

/** Warm-up loads from the programme's percentages, rounded down to what the machine can load. */
export function warmups(workingKg: number, sets: number, percentages: Record<number, number[]>, machine: Machine): number[] {
  const pcts = percentages[sets] ?? []
  return pcts.map((p) => snapKg((workingKg * p) / 100, machine, 'down'))
}
