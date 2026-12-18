import { useCallback, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import { apiClient, errorMessage } from '../../lib/api'
import { usePolling } from '../../hooks/usePolling'
import type { Activity, SimulationState } from '../../types'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../ui/Toast'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppShell() {
  const { user, logout } = useAuth()
  const { homes, selectedHome, selectedHomeId, setSelectedHomeId, refresh } = useApp()
  const toast = useToast()
  const [drawer, setDrawer] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('tc_theme') !== 'light')
  const [simulation, setSimulation] = useState<SimulationState | null>(null)
  const [simLoading, setSimLoading] = useState(false)
  const [notifications, setNotifications] = useState<Activity[]>([])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('tc_theme', dark ? 'dark' : 'light')
  }, [dark])

  const loadSimulation = useCallback(async () => {
    if (!selectedHomeId) {
      setSimulation(null)
      return
    }
    try {
      const state = await apiClient.get<SimulationState>(`/homes/${selectedHomeId}/simulation`)
      setSimulation(state)
    } catch {
      setSimulation(null)
    }
  }, [selectedHomeId])

  const loadNotifications = useCallback(async () => {
    if (!selectedHomeId) {
      setNotifications([])
      return
    }
    try {
      const list = await apiClient.get<Activity[]>(`/homes/${selectedHomeId}/notifications`, { limit: 50 })
      setNotifications(list)
    } catch {
      setNotifications([])
    }
  }, [selectedHomeId])

  useEffect(() => {
    void loadSimulation()
    void loadNotifications()
  }, [loadSimulation, loadNotifications])

  usePolling(loadSimulation, 5000, !!selectedHomeId)
  usePolling(loadNotifications, 15000, !!selectedHomeId)

  const toggleSimulation = async () => {
    if (!selectedHomeId) {
      toast.warning('No home selected', 'Create or select a home first.')
      return
    }
    setSimLoading(true)
    try {
      const endpoint = simulation?.running ? 'pause' : 'start'
      const state = await apiClient.post<SimulationState>(`/homes/${selectedHomeId}/simulation/${endpoint}`, {})
      setSimulation(state)
      toast.success(state.running ? 'Simulation running' : 'Simulation paused')
      refresh()
    } catch (err) {
      toast.error('Simulation error', errorMessage(err))
    } finally {
      setSimLoading(false)
    }
  }

  const markRead = async (id: number) => {
    try {
      await apiClient.post(`/notifications/${id}/read`)
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
    } catch (err) {
      toast.error('Unable to update notification', errorMessage(err))
    }
  }

  const markAllRead = async () => {
    if (!selectedHomeId) return
    try {
      await apiClient.post(`/homes/${selectedHomeId}/notifications/read-all`)
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      toast.success('Notifications marked as read')
    } catch (err) {
      toast.error('Unable to update notifications', errorMessage(err))
    }
  }

  return (
    <div className="tc-app-bg tc-grid-bg min-h-screen bg-[var(--tc-bg)]">
      <Sidebar user={user} open={drawer} onClose={() => setDrawer(false)} onLogout={logout} />
      <div className="lg:pl-[264px]">
        <Topbar
          homes={homes}
          selectedHome={selectedHome}
          onSelectHome={setSelectedHomeId}
          onOpenMenu={() => setDrawer(true)}
          dark={dark}
          onToggleTheme={() => setDark((v) => !v)}
          simulation={simulation}
          onToggleSimulation={() => void toggleSimulation()}
          simLoading={simLoading}
          notifications={notifications}
          onMarkRead={(id) => void markRead(id)}
          onMarkAllRead={() => void markAllRead()}
        />
        <motion.main
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          <Outlet />
        </motion.main>
      </div>
    </div>
  )
}
