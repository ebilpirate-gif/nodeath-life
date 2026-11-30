// Shapes shared by the importer, the local store and the screens.

export type Unit = 'kg' | 'lb'
export type RepsLeft = '3+' | '1-2' | '0'
export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'back' | 'hip' | 'knee' | 'other'
export type Side = 'left' | 'right' | 'both'

export interface Slot {
  position: number
  supersetGroup: string | null // "A" for A1/A2
  exercise: string
  weakPointChoice: boolean
  warmupSets: number // the lower number when the sheet gives a range
  workingSets: number
  repsLow: number | null
  repsHigh: number | null
  earlyRpe: string | null
  lastRpe: string | null
  rest: string | null
  technique: string | null
  alternatives: string[]
  notes: string | null
}

export interface Day {
  position: number
  name: string
  restDaysAfter: number
  slots: Slot[]
}

export interface Week {
  number: number
  kind: 'normal' | 'intro' | 'deload'
  note: string | null
  days: Day[]
}

export interface Block {
  position: number
  name: string | null
  weeks: Week[]
}

export interface WeakPointOption {
  area: string
  first: string[]
  second: string[]
}

export interface Programme {
  name: string
  author: string | null
  blocks: Block[]
  weakPoints: WeakPointOption[]
  warmupPercentages: Record<number, number[]> // sets listed -> % of working weight
}

export interface ImportIssue {
  week: number
  day: string | null
  exercise: string | null
  problem: string
}

export interface ImportResult {
  programme: Programme
  issues: ImportIssue[]
}
