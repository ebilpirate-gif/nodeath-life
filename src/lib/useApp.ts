import { useCallback, useEffect, useState } from 'react'
import { flattenDays, type PlanDay } from './plan'
import { get, getAll, put, settings as loadSettings, type Enrolment, type Gym, type Session, type Settings, type StoredProgramme } from './store'

export interface AppState {
  loading: boolean
  settings: Settings
  enrolment: Enrolment | null
  programme: StoredProgramme | null
  days: PlanDay[]
  today: PlanDay | null
  gym: Gym | null
  session: Session | null // open session for today's day, if started
}

const empty: AppState = {
  loading: true,
  settings: { id: 'me', unit: 'kg', currentGymId: null, effortStyle: 'words' },
  enrolment: null,
  programme: null,
  days: [],
  today: null,
  gym: null,
  session: null,
}

export function useApp(): AppState & { refresh: () => void } {
  const [state, setState] = useState<AppState>(empty)

  const refresh = useCallback(async () => {
    const settings = await loadSettings()
    const enrolment = (await getAll('enrolments'))[0] ?? null
    const programme = enrolment ? ((await get('programmes', enrolment.programmeId)) ?? null) : null
    const days = programme ? flattenDays(programme.programme) : []
    const today = enrolment ? (days[enrolment.dayIndex] ?? null) : null
    const gym = settings.currentGymId ? ((await get('gyms', settings.currentGymId)) ?? null) : null
    const session =
      (await getAll('sessions')).find((s) => enrolment && s.enrolmentId === enrolment.id && s.dayIndex === enrolment.dayIndex && !s.finishedAt) ?? null
    setState({ loading: false, settings, enrolment, programme, days, today, gym, session })
  }, [])

  useEffect(() => {
    refresh()
    const on = () => refresh()
    window.addEventListener('nodeath:changed', on)
    return () => window.removeEventListener('nodeath:changed', on)
  }, [refresh])

  return { ...state, refresh }
}

export async function saveSettings(patch: Partial<Settings>) {
  await put('settings', { ...(await loadSettings()), ...patch })
}
