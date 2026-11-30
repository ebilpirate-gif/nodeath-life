// Weights, plates and units. Everything is stored in kg at full precision;
// rounding only happens when something is shown or must be physically loadable.

import type { Unit } from './types'

export const KG_PER_LB = 0.45359237

export const toKg = (value: number, unit: Unit) => (unit === 'kg' ? value : value * KG_PER_LB)
export const fromKg = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg / KG_PER_LB)

export interface Plate {
  w: number
  u: Unit
}

export type Loading = 'both_sides' | 'one_horn' | 'each_arm' | 'stack' | 'none'

export interface Machine {
  unit: Unit // what the machine is marked in
  loading: Loading
  startKg: number | null // starting (unloaded) resistance; null = unknown
  plates?: Plate[] // plates on the rack (each size assumed available in pairs)
  stackStep?: number // pin step, in machine unit
  stackMin?: number
  stackMax?: number
  maxWeight?: number // e.g. dumbbells to 26
  dumbbellStep?: number // e.g. 2 kg or 2.5 kg steps
}

/** Total load in kg for plates loaded per side (or on one horn). */
export function plateTotalKg(perSide: Plate[], machine: Machine): number {
  const sideKg = perSide.reduce((sum, p) => sum + toKg(p.w, p.u), 0)
  const sides = machine.loading === 'both_sides' ? 2 : 1
  return (machine.startKg ?? 0) + sideKg * sides
}

/** Every total this machine can actually make, in kg, up to a ceiling. */
export function loadableTotalsKg(machine: Machine, ceilingKg = 400): number[] {
  if (machine.loading === 'stack' && machine.stackStep) {
    const step = toKg(machine.stackStep, machine.unit)
    const min = toKg(machine.stackMin ?? machine.stackStep, machine.unit)
    const max = toKg(machine.stackMax ?? 150, machine.unit)
    const out: number[] = []
    for (let w = min; w <= max + 1e-9; w += step) out.push(w + (machine.startKg ?? 0))
    return out
  }
  if (machine.maxWeight && machine.dumbbellStep) {
    const out: number[] = []
    for (let w = machine.dumbbellStep; w <= machine.maxWeight + 1e-9; w += machine.dumbbellStep) out.push(toKg(w, machine.unit))
    return out
  }
  const plates = machine.plates ?? []
  if (!plates.length) return []
  // Per-side sums from up to 6 of each plate size (plenty for real loading).
  let sums = new Set<number>([0])
  for (const p of plates) {
    const kg = toKg(p.w, p.u)
    const next = new Set(sums)
    for (const s of sums) for (let n = 1; n <= 6; n++) next.add(Math.round((s + kg * n) * 1e6) / 1e6)
    sums = next
  }
  const sides = machine.loading === 'both_sides' ? 2 : 1
  return [...sums]
    .map((s) => (machine.startKg ?? 0) + s * sides)
    .filter((t) => t <= ceilingKg)
    .sort((a, b) => a - b)
}

/** Nearest loadable total to the target. `prefer` breaks ties and lets callers round down for safety. */
export function snapKg(targetKg: number, machine: Machine, prefer: 'nearest' | 'down' | 'up' = 'nearest'): number {
  const options = loadableTotalsKg(machine)
  if (!options.length) return targetKg
  if (prefer === 'down') return [...options].reverse().find((o) => o <= targetKg + 1e-9) ?? options[0]
  if (prefer === 'up') return options.find((o) => o >= targetKg - 1e-9) ?? options[options.length - 1]
  return options.reduce((best, o) => (Math.abs(o - targetKg) < Math.abs(best - targetKg) ? o : best))
}

/** Smallest real step up from a given total on this machine, in kg. */
export function smallestJumpKg(currentKg: number, machine: Machine): number | null {
  const next = loadableTotalsKg(machine).find((o) => o > currentKg + 1e-6)
  return next === undefined ? null : next - currentKg
}

/** Plates per side for a total, largest first, using what the rack has. Null if it can't be made. */
export function platesFor(totalKg: number, machine: Machine): Plate[] | null {
  const sides = machine.loading === 'both_sides' ? 2 : 1
  let remaining = (totalKg - (machine.startKg ?? 0)) / sides
  if (remaining < -1e-6) return null
  const rack = [...(machine.plates ?? [])].sort((a, b) => toKg(b.w, b.u) - toKg(a.w, a.u))
  const out: Plate[] = []
  for (const p of rack) {
    const kg = toKg(p.w, p.u)
    while (remaining >= kg - 1e-6) {
      out.push(p)
      remaining -= kg
    }
  }
  return Math.abs(remaining) < 1e-3 ? out : null
}

/** How a load is shown: machine unit big, the person's unit small. */
export function formatLoad(kg: number, machineUnit: Unit, personUnit: Unit = 'kg') {
  const round = (v: number, u: Unit) => (u === 'kg' ? Math.round(v * 2) / 2 : Math.round(v))
  const main = `${round(fromKg(kg, machineUnit), machineUnit)} ${machineUnit}`
  const other = machineUnit === personUnit ? null : `${round(fromKg(kg, personUnit), personUnit)} ${personUnit}`
  return { main, other }
}
