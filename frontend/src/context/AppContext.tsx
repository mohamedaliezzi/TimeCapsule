import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiClient } from '../lib/api'
import type { Home } from '../types'
import { useAuth } from './AuthContext'

interface AppContextValue {
  homes: Home[]
  selectedHome: Home | null
  selectedHomeId: number | null
  setSelectedHomeId(id: number): void
  refreshKey: number
  refresh(): void
  loading: boolean
}

const HOME_KEY = 'tc_home'
const AppContext = createContext<AppContextValue | undefined>(undefined)

export function AppProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [homes, setHomes] = useState<Home[]>([])
  const [selectedHomeId, setSelectedHomeIdState] = useState<number | null>(() => {
    const raw = localStorage.getItem(HOME_KEY)
    const n = raw ? Number(raw) : NaN
    return Number.isFinite(n) && n > 0 ? n : null
  })
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  const setSelectedHomeId = useCallback((id: number) => {
    setSelectedHomeIdState(id)
    localStorage.setItem(HOME_KEY, String(id))
  }, [])

  useEffect(() => {
    if (!user) {
      setHomes([])
      setLoading(false)
      return
    }
    let mounted = true
    setLoading(true)
    ;(async () => {
      try {
        const list = await apiClient.get<Home[]>('/homes')
        if (!mounted) return
        setHomes(list)
        setSelectedHomeIdState((current) => {
          // Keep an explicit choice, otherwise open the richest home (the
          // seeded demo home) instead of an empty duplicate created by a test.
          const preferred = [...list].sort(
            (a, b) => (b.roomCount ?? 0) - (a.roomCount ?? 0) || a.id - b.id,
          )[0]
          const valid = current && list.some((h) => h.id === current) ? current : preferred?.id ?? null
          if (valid) localStorage.setItem(HOME_KEY, String(valid))
          else localStorage.removeItem(HOME_KEY)
          return valid
        })
      } catch {
        if (mounted) setHomes([])
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => {
      mounted = false
    }
  }, [user, refreshKey])

  const selectedHome = useMemo(
    () => homes.find((h) => h.id === selectedHomeId) ?? null,
    [homes, selectedHomeId],
  )

  const value = useMemo(
    () => ({ homes, selectedHome, selectedHomeId, setSelectedHomeId, refreshKey, refresh, loading }),
    [homes, selectedHome, selectedHomeId, setSelectedHomeId, refreshKey, refresh, loading],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
