import { describe, expect, it } from 'vitest'
import { formatLoad, platesFor, plateTotalKg, smallestJumpKg, snapKg, toKg, type Machine } from '../src/lib/load'
import { suggest, warmups } from '../src/lib/progression'

const kgPlates = [25, 20, 15, 10, 5, 2.5, 1.25].map((w) => ({ w, u: 'kg' as const }))
const lbPlates = [45, 25, 10, 5, 2.5].map((w) => ({ w, u: 'lb' as const }))

const legPress: Machine = { unit: 'kg', loading: 'both_sides', startKg: 50, plates: kgPlates }
const usLegPress: Machine = { unit: 'lb', loading: 'both_sides', startKg: toKg(100, 'lb'), plates: lbPlates }
const stack: Machine = { unit: 'kg', loading: 'stack', startKg: null, stackStep: 5, stackMin: 5, stackMax: 100 }
const hotelDumbbells: Machine = { unit: 'kg', loading: 'none', startKg: null, maxWeight: 26, dumbbellStep: 2 }

describe('plates and units', () => {
  it('adds the sled to plates on both sides', () => {
    expect(plateTotalKg([{ w: 20, u: 'kg' }, { w: 10, u: 'kg' }], legPress)).toBe(110)
  })
  it('handles mixed kg and lb plates', () => {
    const total = plateTotalKg([{ w: 20, u: 'kg' }, { w: 25, u: 'lb' }], { ...legPress, startKg: 0 })
    expect(total).toBeCloseTo(2 * (20 + 25 * 0.45359237), 6)
  })
  it('finds the smallest jump from the rack', () => {
    expect(smallestJumpKg(110, legPress)).toBeCloseTo(2.5, 6)
    expect(smallestJumpKg(50, stack)).toBeCloseTo(5, 6)
  })
  it('snaps a kg target onto an lb machine', () => {
    const snapped = snapKg(110, usLegPress)
    expect(formatLoad(snapped, 'lb').main).toBe('245 lb') // 100 lb sled + 2 × 72.5 lb
  })
  it('works out plates per side', () => {
    expect(platesFor(110, legPress)).toEqual([{ w: 25, u: 'kg' }, { w: 5, u: 'kg' }])
    expect(platesFor(111, legPress)).toBeNull()
  })
  it('shows the machine unit big and kg small', () => {
    expect(formatLoad(toKg(200, 'lb'), 'lb', 'kg')).toEqual({ main: '200 lb', other: '90.5 kg' })
  })
  it('caps hotel dumbbells at the rack maximum', () => {
    expect(snapKg(30, hotelDumbbells)).toBe(26)
  })
})

describe('progression', () => {
  const slot = { repsLow: 8, repsHigh: 10, workingSets: 3 }
  it('adds the smallest plate pair when every set hits the top', () => {
    const s = suggest({ slot, machine: legPress, last: [110, 110, 110].map((loadKg) => ({ loadKg, reps: 10 })) })
    expect(s).toMatchObject({ kind: 'add_weight', loadKg: 112.5, reps: [8, 8, 8] })
  })
  it('asks for one more rep when inside the range', () => {
    const s = suggest({ slot, machine: legPress, last: [{ loadKg: 110, reps: 10 }, { loadKg: 110, reps: 9 }, { loadKg: 110, reps: 9 }] })
    expect(s).toMatchObject({ kind: 'beat_reps', loadKg: 110, reps: [10, 10, 10] })
  })
  it('adds reps instead when the stack jump is too big', () => {
    const s = suggest({ slot, machine: stack, last: [30, 30, 30].map((loadKg) => ({ loadKg, reps: 10 })) })
    expect(s.kind).toBe('beat_reps')
  })
  it('drops a step after two sessions below the range', () => {
    const low = [110, 110, 110].map((loadKg) => ({ loadKg, reps: 6 }))
    const s = suggest({ slot, machine: legPress, last: low, previous: low })
    expect(s).toMatchObject({ kind: 'drop_weight', loadKg: 102.5 })
  })
  it('says nothing in an intro week', () => {
    expect(suggest({ slot, machine: legPress, last: [{ loadKg: 110, reps: 10 }], introWeek: true }).kind).toBe('none')
  })
  it('works out warm-ups rounded down to loadable weights', () => {
    expect(warmups(110, 2, { 2: [50, 70] }, legPress)).toEqual([55, 75])
  })
})
