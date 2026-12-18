import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiClient, getToken, setToken } from '../lib/api'
import type { User } from '../types'

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  login(email: string, password: string): Promise<void>
  register(fullName: string, email: string, password: string): Promise<void>
  logout(): void
  refreshUser(): Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setTokenState] = useState<string | null>(getToken())
  const [loading, setLoading] = useState(true)

  const refreshUser = async () => {
    if (!getToken()) {
      setUser(null)
      setLoading(false)
      return
    }
    const data = await apiClient.get<{ user: User }>('/auth/me')
    setUser(data.user)
  }

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        if (getToken()) {
          const data = await apiClient.get<{ user: User }>('/auth/me')
          if (mounted) setUser(data.user)
        }
      } catch {
        setToken(null)
        if (mounted) {
          setTokenState(null)
          setUser(null)
        }
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  const login = async (email: string, password: string) => {
    const data = await apiClient.post<{ user: User; token: string }>('/auth/login', { email, password })
    setToken(data.token)
    setTokenState(data.token)
    setUser(data.user)
  }

  const register = async (fullName: string, email: string, password: string) => {
    const data = await apiClient.post<{ user: User; token: string }>('/auth/register', { fullName, email, password })
    setToken(data.token)
    setTokenState(data.token)
    setUser(data.user)
  }

  const logout = () => {
    void apiClient.post('/auth/logout', {}).catch(() => undefined)
    setToken(null)
    setTokenState(null)
    setUser(null)
  }

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, refreshUser }),
    [user, token, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
