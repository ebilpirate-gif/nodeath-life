// Backup and sync. The phone always saves first; this copies changes up when there's signal
// and brings down changes made on other devices (e.g. the laptop).

import { supabase } from './supabase'
import { db, get, put, remove, SYNCED, type OutboxItem, type SyncedStore } from './store'

export type SyncState = 'signed-out' | 'syncing' | 'up-to-date' | 'waiting' | 'error'
let state: SyncState = 'signed-out'
const setState = (s: SyncState) => {
  state = s
  window.dispatchEvent(new CustomEvent('nodeath:sync', { detail: s }))
}
export const syncState = () => state

export async function pendingCount() {
  return (await db()).count('outbox')
}

async function push(userId: string) {
  const d = await db()
  const items: OutboxItem[] = await d.getAll('outbox')
  if (!items.length) return
  for (let i = 0; i < items.length; i += 200) {
    const batch = items.slice(i, i + 200)
    const rows = await Promise.all(
      batch.map(async (it) => ({
        user_id: userId,
        store: it.store,
        id: it.recordId,
        deleted: it.deleted,
        data: it.deleted ? null : ((await get(it.store, it.recordId)) ?? null),
      })),
    )
    const { error } = await supabase.from('user_records').upsert(rows, { onConflict: 'user_id,store,id' })
    if (error) throw error
    const tx = d.transaction('outbox', 'readwrite')
    for (const it of batch) {
      const current: OutboxItem | undefined = await tx.store.get(it.id)
      if (current && current.at === it.at) await tx.store.delete(it.id) // unchanged since we read it
    }
    await tx.done
  }
}

async function pull() {
  const d = await db()
  const since = ((await d.get('meta', 'lastPull')) as { value: string } | undefined)?.value ?? '1970-01-01T00:00:00Z'
  let latest = since
  for (;;) {
    const { data, error } = await supabase
      .from('user_records')
      .select('store,id,data,deleted,updated_at')
      .gt('updated_at', latest)
      .order('updated_at', { ascending: true })
      .limit(500)
    if (error) throw error
    if (!data?.length) break
    for (const row of data) {
      if (!(SYNCED as string[]).includes(row.store)) continue
      const pending = await d.get('outbox', `${row.store}:${row.id}`)
      if (pending) continue // a newer change on this phone is waiting to go up
      if (row.deleted) await remove(row.store as SyncedStore, row.id, { fromSync: true })
      else if (row.data) await put(row.store as SyncedStore, row.data as never, { fromSync: true })
      latest = row.updated_at
    }
    if (data.length < 500) break
  }
  await d.put('meta', { id: 'lastPull', value: latest })
}

let running = false
let again = false
export async function syncNow() {
  if (running) {
    again = true
    return
  }
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) return setState('signed-out')
  if (!navigator.onLine) return setState('waiting')
  running = true
  setState('syncing')
  try {
    await push(userId)
    await pull()
    setState((await pendingCount()) ? 'waiting' : 'up-to-date')
  } catch (e) {
    console.error('sync failed', e)
    setState('error')
  } finally {
    running = false
    if (again) {
      again = false
      void syncNow()
    }
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
const soon = () => {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), 2000)
}

export function startSync() {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') setState('signed-out')
    else soon()
  })
  window.addEventListener('online', soon)
  window.addEventListener('nodeath:outbox', soon)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && soon())
  setInterval(() => void syncNow(), 60_000)
  soon()
}
