import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  ChevronDown,
  Menu,
  Moon,
  Pause,
  Play,
  Search,
  Sun,
} from 'lucide-react'
import type { Activity, Home, SimulationState } from '../../types'
import { Badge } from '../ui/Badge'

function clockLabel(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440
  const hh = String(Math.floor(m / 60)).padStart(2, '0')
  const mm = String(m % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

const quickLinks = [
  { label: 'Dashboard', to: '/app/dashboard', keys: 'dashboard home overview' },
  { label: 'Devices', to: '/app/devices', keys: 'devices lights switches' },
  { label: 'Automation', to: '/app/automation', keys: 'automation rules' },
  { label: 'Energy', to: '/app/energy', keys: 'energy power cost' },
  { label: 'Activity', to: '/app/activity', keys: 'activity notifications logs' },
]

export function Topbar({
  homes,
  selectedHome,
  onSelectHome,
  onOpenMenu,
  dark,
  onToggleTheme,
  simulation,
  onToggleSimulation,
  simLoading,
  notifications,
  onMarkRead,
  onMarkAllRead,
}: {
  homes: Home[]
  selectedHome: Home | null
  onSelectHome: (id: number) => void
  onOpenMenu: () => void
  dark: boolean
  onToggleTheme: () => void
  simulation: SimulationState | null
  onToggleSimulation: () => void
  simLoading: boolean
  notifications: Activity[]
  onMarkRead: (id: number) => void
  onMarkAllRead: () => void
}) {
  const navigate = useNavigate()
  const [homeOpen, setHomeOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [search, setSearch] = useState('')
  const unread = notifications.filter((n) => !n.isRead).length

  const results = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    return quickLinks.filter((l) => `${l.label} ${l.keys}`.toLowerCase().includes(q)).slice(0, 5)
  }, [search])

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('[data-popover]')) {
        setHomeOpen(false)
        setBellOpen(false)
      }
    }
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [])

  const go = (to: string) => {
    navigate(to)
    setSearch('')
  }

  return (
    <header className="sticky top-0 z-30 flex h-[70px] items-center gap-3 border-b border-[var(--tc-border)] bg-[var(--tc-surface)] px-4 backdrop-blur-xl sm:px-6">
      <button onClick={onOpenMenu} className="rounded-xl p-2 text-[var(--tc-muted)] hover:bg-[var(--tc-accent-soft)] lg:hidden" aria-label="Open menu">
        <Menu size={20} />
      </button>

      <div className="relative hidden sm:block" data-popover>
        <button
          onClick={() => setHomeOpen((v) => !v)}
          className="flex items-center gap-3 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-surface-strong)] px-3 py-2 text-left transition hover:border-[var(--tc-accent)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></svg>
          </span>
          <span className="min-w-0">
            <span className="block max-w-[150px] truncate text-sm font-semibold text-[var(--tc-text)]">{selectedHome?.name ?? 'Select home'}</span>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--tc-faint)]">Active home</span>
          </span>
          <ChevronDown size={14} className="text-[var(--tc-muted)]" />
        </button>
        <AnimatePresence>
          {homeOpen && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute left-0 top-12 z-50 w-64 rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-surface-strong)] p-2 shadow-panel">
              {homes.length === 0 && <p className="p-3 text-sm text-[var(--tc-muted)]">No homes yet.</p>}
              {homes.map((h) => (
                <button key={h.id} onClick={() => { onSelectHome(h.id); setHomeOpen(false) }} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--tc-accent-soft)] ${h.id === selectedHome?.id ? 'text-[var(--tc-accent)]' : 'text-[var(--tc-text)]'}`}>
                  <span className="truncate">{h.name}</span>
                  <span className="text-xs text-[var(--tc-muted)]">{h.deviceCount} devices</span>
                </button>
              ))}
              <button onClick={() => { navigate('/app/homes'); setHomeOpen(false) }} className="mt-1 w-full rounded-xl border-t border-[var(--tc-border)] px-3 py-2 text-left text-xs font-semibold text-[var(--tc-accent)] hover:bg-[var(--tc-accent-soft)]">Manage homes…</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative mx-auto hidden w-full max-w-sm md:block">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pages…"
          className="tc-input py-2 pl-9"
        />
        <AnimatePresence>
          {search && results.length > 0 && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-surface-strong)] p-2 shadow-panel">
              {results.map((r) => (
                <button key={r.to} onClick={() => go(r.to)} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-[var(--tc-text)] hover:bg-[var(--tc-accent-soft)]">
                  {r.label}<span className="text-xs text-[var(--tc-faint)]">↵</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <button
          onClick={onToggleSimulation}
          disabled={simLoading || !selectedHome}
          className="flex items-center gap-2 rounded-full border border-[var(--tc-border)] bg-[var(--tc-surface-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--tc-text)] transition hover:border-[var(--tc-accent)] disabled:opacity-50"
          title={simulation?.running ? 'Pause simulation' : 'Start simulation'}
        >
          <span className={`flex h-6 w-6 items-center justify-center rounded-full ${simulation?.running ? 'bg-[var(--tc-success)]/15 text-[var(--tc-success)]' : 'bg-[var(--tc-warning)]/15 text-[var(--tc-warning)]'}`}>
            {simulation?.running ? <Pause size={12} /> : <Play size={12} />}
          </span>
          <span className="hidden sm:inline">{simulation?.running ? 'Live simulation' : 'Simulation paused'}</span>
          <span className="tc-number hidden text-[var(--tc-muted)] lg:inline">{clockLabel(simulation?.simClockMinutes ?? 0)}</span>
        </button>

        <div className="relative" data-popover>
          <button onClick={() => setBellOpen((v) => !v)} className="relative rounded-xl p-2 text-[var(--tc-muted)] hover:bg-[var(--tc-accent-soft)] hover:text-[var(--tc-text)]" aria-label="Notifications">
            <Bell size={19} />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--tc-danger)] px-1 text-[10px] font-bold text-white">{unread}</span>}
          </button>
          <AnimatePresence>
            {bellOpen && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-surface-strong)] shadow-panel">
                <div className="flex items-center justify-between border-b border-[var(--tc-border)] px-4 py-3">
                  <p className="text-sm font-semibold text-[var(--tc-text)]">Notifications</p>
                  {unread > 0 && <button onClick={onMarkAllRead} className="text-xs font-semibold text-[var(--tc-accent)]">Mark all read</button>}
                </div>
                <div className="max-h-80 overflow-y-auto p-2">
                  {notifications.length === 0 && <p className="px-3 py-6 text-center text-sm text-[var(--tc-muted)]">No notifications yet.</p>}
                  {notifications.slice(0, 12).map((n) => (
                    <button key={n.id} onClick={() => onMarkRead(n.id)} className={`w-full rounded-xl px-3 py-2 text-left hover:bg-[var(--tc-accent-soft)] ${!n.isRead ? 'bg-[var(--tc-accent-soft)]/40' : ''}`}>
                      <div className="flex items-center gap-2"><Badge tone={n.severity === 'CRITICAL' ? 'danger' : n.severity === 'WARNING' ? 'warning' : 'muted'}>{n.type}</Badge><span className="text-[10px] text-[var(--tc-faint)]">{new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-[var(--tc-text)]">{n.message}</p>
                    </button>
                  ))}
                </div>
                <button onClick={() => { navigate('/app/activity'); setBellOpen(false) }} className="w-full rounded-b-2xl border-t border-[var(--tc-border)] py-3 text-center text-xs font-semibold text-[var(--tc-accent)] hover:bg-[var(--tc-accent-soft)]">View activity center</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button onClick={onToggleTheme} className="rounded-xl p-2 text-[var(--tc-muted)] hover:bg-[var(--tc-accent-soft)] hover:text-[var(--tc-text)]" aria-label="Toggle theme">
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </div>
    </header>
  )
}
