import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { syncState, type SyncState } from './sync'

export function useAccount() {
  const [email, setEmail] = useState<string | null>(null)
  const [sync, setSync] = useState<SyncState>(syncState())
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setEmail(session?.user.email ?? null))
    const on = (e: Event) => setSync((e as CustomEvent<SyncState>).detail)
    window.addEventListener('nodeath:sync', on)
    return () => {
      data.subscription.unsubscribe()
      window.removeEventListener('nodeath:sync', on)
    }
  }, [])
  return { email, sync }
}

export const syncWords: Record<SyncState, string> = {
  'signed-out': 'Not backed up',
  syncing: 'Backing up…',
  'up-to-date': 'Backed up',
  waiting: 'Will back up when online',
  error: "Backup didn't work — will retry",
}
