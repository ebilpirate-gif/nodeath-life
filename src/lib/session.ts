import { asMachine, exerciseFor, history, machineFor, restSeconds, type PlanDay } from './plan'
import { suggest, warmups, type Suggestion } from './progression'
import { formatLoad, fromKg, smallestJumpKg, toKg } from './load'
import { newId, put, setsForSession, type Enrolment, type Gym, type GymMachine, type Session, type SetLog } from './store'
import type { Programme, Slot } from './types'

export async function ensureSession(enrolment: Enrolment, gym: Gym, existing: Session | null): Promise<Session> {
  if (existing) return existing
  const s: Session = { id: newId(), enrolmentId: enrolment.id, dayIndex: enrolment.dayIndex, gymId: gym.id, startedAt: new Date().toISOString(), finishedAt: null }
  await put('sessions', s)
  return s
}

export interface ExerciseView {
  slot: Slot
  name: string
  machine: GymMachine
  last: SetLog[] // last session's working sets
  done: SetLog[] // this session's working sets
  suggestion: Suggestion
  plannedKg: (setNumber: number) => number | null
  plannedReps: (setNumber: number) => number
  warmupKg: number[]
  restSeconds: number
  stepKg: number
  isLastSet: (setNumber: number) => boolean
  needsPartials: boolean
}

export async function loadExercise(
  programme: Programme,
  day: PlanDay,
  slotIndex: number,
  enrolment: Enrolment,
  gym: Gym,
  session: Session | null,
): Promise<ExerciseView> {
  const slot = day.day.slots[slotIndex]
  const name = exerciseFor(slot, enrolment.swaps)
  const machine = await machineFor(gym, name)
  const [last = [], previous] = await history(machine.id, session?.id)
  const done = session ? (await setsForSession(session.id)).filter((s) => s.exercise === name && s.kind === 'working').sort((a, b) => a.setNumber - b.setNumber) : []
  const m = asMachine(machine)
  const suggestion = suggest({
    slot,
    last: last.map((s) => ({ loadKg: s.loadKg, reps: s.reps, repsLeft: s.repsLeft })),
    previous: previous?.map((s) => ({ loadKg: s.loadKg, reps: s.reps, repsLeft: s.repsLeft })),
    machine: m,
    introWeek: day.weekKind !== 'normal',
  })
  const baseKg = suggestion.kind !== 'none' ? suggestion.loadKg : last.length ? Math.max(...last.map((s) => s.loadKg)) : machine.bodyweight ? 0 : null
  const step = smallestJumpKg(baseKg ?? 0, m) ?? toKg(machine.unit === 'kg' ? 2.5 : 5, machine.unit)
  return {
    slot,
    name,
    machine,
    last,
    done,
    suggestion,
    plannedKg: (n) => done.find((s) => s.setNumber === n)?.loadKg ?? done[done.length - 1]?.loadKg ?? baseKg,
    plannedReps: (n) =>
      done.find((s) => s.setNumber === n)?.reps ??
      (suggestion.kind !== 'none' ? suggestion.reps[n - 1] : undefined) ??
      last[n - 1]?.reps ??
      slot.repsHigh ?? slot.repsLow ?? 10,
    warmupKg: baseKg ? warmups(baseKg, slot.warmupSets, programme.warmupPercentages, m) : [],
    restSeconds: restSeconds(slot.rest),
    stepKg: step,
    isLastSet: (n) => n === slot.workingSets,
    needsPartials: /partial/i.test(slot.technique ?? ''),
  }
}

export const show = (kg: number | null, machine: GymMachine): string => {
  if (kg === null) return 'Set weight'
  if (machine.bodyweight) {
    if (Math.abs(kg) < 1e-6) return 'Bodyweight'
    return `BW ${kg > 0 ? '+' : '−'} ${formatLoad(Math.abs(kg), machine.unit).main}`
  }
  return formatLoad(kg, machine.unit).main
}
export const inUnit = (kg: number, machine: GymMachine) => fromKg(kg, machine.unit)
