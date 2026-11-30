// On-phone storage (IndexedDB). Everything saves here first, so the app works with no signal.
// The sync layer (later) copies these records to the server.

import { openDB, type IDBPDatabase } from 'idb'
import type { Joint, Programme, RepsLeft, Side, Unit } from './types'
import type { Loading, Plate } from './load'

export interface StoredProgramme { id: string; programme: Programme; importedAt: string }
export interface Enrolment {
  id: string
  programmeId: string
  startedOn: string
  dayIndex: number // position in the flattened list of training days
  weakPoint: string | null
  swaps: Record<string, string> // programme exercise -> exercise actually done
}
export interface Gym { id: string; name: string; city: string; template: 'hotel' | 'home' | 'full' | 'chain'; unit: Unit; kit: string[] }
export interface GymMachine {
  id: string
  gymId: string
  exercise: string
  label: string
  unit: Unit
  loading: Loading
  startKg: number | null
  plates?: Plate[]
  stackStep?: number
  maxWeight?: number
  dumbbellStep?: number
  bodyweight?: boolean // load = weight added (negative = assisted)
}
export interface Session { id: string; enrolmentId: string; dayIndex: number; gymId: string; startedAt: string; finishedAt: string | null }
export interface SetLog {
  id: string
  sessionId: string
  exercise: string
  machineId: string
  setNumber: number
  kind: 'warmup' | 'working'
  side: Side
  loadKg: number
  entered: { unit: Unit; perSide?: number; total?: number }
  reps: number
  partialReps: number | null
  repsLeft: RepsLeft | null
  loggedAt: string
}
export interface Twinge { id: string; sessionId: string; exercise: string; joint: Joint; side: Side; loggedAt: string }
export interface BodySettings { weight: boolean; skinfolds: boolean; tape: boolean; ratios: boolean; hideScale: boolean }
export interface Settings {
  id: 'me'
  unit: Unit
  currentGymId: string | null
  effortStyle: 'words' | 'rpe'
  body?: BodySettings
  sex?: 'male' | 'female'
  birthYear?: number
  tapeUnit?: 'cm' | 'in'
}
export interface BodyEntry {
  id: string
  date: string // YYYY-MM-DD, local
  weightKg?: number
  skinfoldsMm?: Record<string, number>
  tape?: Record<string, number> // in the tape unit chosen at the time
  tapeUnit?: 'cm' | 'in'
}

type Stores = {
  programmes: StoredProgramme
  enrolments: Enrolment
  gyms: Gym
  machines: GymMachine
  sessions: Session
  sets: SetLog
  twinges: Twinge
  settings: Settings
  outbox: OutboxItem
  meta: Meta
  body: BodyEntry
}

export type SyncedStore = 'programmes' | 'enrolments' | 'gyms' | 'machines' | 'sessions' | 'sets' | 'twinges' | 'settings' | 'body'
export const SYNCED: SyncedStore[] = ['programmes', 'enrolments', 'gyms', 'machines', 'sessions', 'sets', 'twinges', 'settings', 'body']
export interface OutboxItem { id: string; store: SyncedStore; recordId: string; deleted: boolean; at: string }
export interface Meta { id: string; value: string }

let dbPromise: Promise<IDBPDatabase> | null = null
export function db() {
  dbPromise ??= openDB('nodeath', 3, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        for (const name of ['programmes', 'enrolments', 'gyms', 'machines', 'sessions', 'twinges', 'settings']) {
          d.createObjectStore(name, { keyPath: 'id' })
        }
        const sets = d.createObjectStore('sets', { keyPath: 'id' })
        sets.createIndex('bySession', 'sessionId')
        sets.createIndex('byMachine', 'machineId')
      }
      if (oldVersion < 2) {
        d.createObjectStore('outbox', { keyPath: 'id' })
        d.createObjectStore('meta', { keyPath: 'id' })
      }
      if (oldVersion < 3) d.createObjectStore('body', { keyPath: 'id' })
    },
  })
  return dbPromise
}

export const newId = () => crypto.randomUUID()

export async function getAll<K extends keyof Stores>(store: K): Promise<Stores[K][]> {
  return (await db()).getAll(store)
}
export async function get<K extends keyof Stores>(store: K, id: string): Promise<Stores[K] | undefined> {
  return (await db()).get(store, id)
}
const enqueue = async (store: string, recordId: string, deleted: boolean) => {
  if (!(SYNCED as string[]).includes(store)) return
  const item: OutboxItem = { id: `${store}:${recordId}`, store: store as SyncedStore, recordId, deleted, at: new Date().toISOString() }
  await (await db()).put('outbox', item)
  window.dispatchEvent(new Event('nodeath:outbox'))
}
/** Save a record on the phone (and queue it for backup unless it came from the backup). */
export async function put<K extends keyof Stores>(store: K, value: Stores[K], opts: { fromSync?: boolean } = {}) {
  await (await db()).put(store, value)
  if (!opts.fromSync) await enqueue(store, (value as { id: string }).id, false)
  window.dispatchEvent(new Event('nodeath:changed'))
}
export async function remove<K extends keyof Stores>(store: K, id: string, opts: { fromSync?: boolean } = {}) {
  await (await db()).delete(store, id)
  if (!opts.fromSync) await enqueue(store, id, true)
  window.dispatchEvent(new Event('nodeath:changed'))
}
export async function setsForSession(sessionId: string): Promise<SetLog[]> {
  return (await db()).getAllFromIndex('sets', 'bySession', sessionId)
}
export async function setsForMachine(machineId: string): Promise<SetLog[]> {
  return (await db()).getAllFromIndex('sets', 'byMachine', machineId)
}

export async function settings(): Promise<Settings> {
  return (await get('settings', 'me')) ?? { id: 'me', unit: 'kg', currentGymId: null, effortStyle: 'words' }
}
