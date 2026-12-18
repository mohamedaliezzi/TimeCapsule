import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity,
  BellRing,
  Boxes,
  Home,
  House,
  LayoutDashboard,
  LogOut,
  PlugZap,
  Settings,
  Sparkles,
  Workflow,
  X,
  Zap,
} from 'lucide-react'
import type { User } from '../../types'

interface NavItem {
  to: string
  label: string
  icon: typeof Home
}

const mainNav: NavItem[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/homes', label: 'Homes', icon: House },
  { to: '/app/devices', label: 'Devices', icon: PlugZap },
  { to: '/app/automation', label: 'Automation', icon: Workflow },
]

const insightNav: NavItem[] = [
  { to: '/app/energy', label: 'Energy', icon: Zap },
  { to: '/app/scenarios', label: 'Scenarios', icon: Sparkles },
  { to: '/app/activity', label: 'Activity', icon: Activity },
]

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-aqua-400 to-violet-600 text-white shadow-glow">
        <Boxes size={21} />
      </div>
      <div>
        <div className="text-base font-extrabold tracking-tight text-[var(--tc-text)]">TimeCapsule</div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--tc-faint)]">Virtual Living</div>
      </div>
    </div>
  )
}

function NavGroup({ title, items }: { title: string; items: NavItem[] }) {
  return (
    <div>
      <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--tc-faint)]">{title}</p>
      <nav className="space-y-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'text-[var(--tc-accent)]' : 'text-[var(--tc-muted)] hover:bg-[var(--tc-surface)] hover:text-[var(--tc-text)]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-xl border border-[color:color-mix(in_srgb,var(--tc-accent)_22%,transparent)] bg-[var(--tc-accent-soft)]"
                    transition={{ duration: 0.22 }}
                  />
                )}
                <Icon size={18} className="relative z-10" />
                <span className="relative z-10">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export function Sidebar({
  user,
  open,
  onClose,
  onLogout,
}: {
  user: User | null
  open: boolean
  onClose: () => void
  onLogout: () => void
}) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-[#050813]/50 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-[var(--tc-border)] bg-[var(--tc-surface-strong)]/95 px-4 py-6 backdrop-blur-2xl transition-transform duration-300 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-2">
          <Logo />
          <button onClick={onClose} className="rounded-lg p-2 text-[var(--tc-muted)] lg:hidden" aria-label="Close menu"><X size={18} /></button>
        </div>

        <div className="mt-10 flex flex-1 flex-col gap-8 overflow-y-auto">
          <NavGroup title="Manage" items={mainNav} />
          <NavGroup title="Insights" items={insightNav} />
          <NavGroup title="Account" items={[{ to: '/app/profile', label: 'Profile', icon: Settings }]} />
        </div>

        <div className="mt-6 rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-accent-soft)]/40 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-gradient-to-br from-aqua-400 to-violet-600 text-sm font-bold text-white">
              {user?.fullName?.charAt(0).toUpperCase() || <BellRing size={16} />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[var(--tc-text)]">{user?.fullName ?? 'Guest'}</p>
              <p className="truncate text-xs text-[var(--tc-muted)]">{user?.email}</p>
            </div>
            <button onClick={onLogout} className="rounded-lg p-2 text-[var(--tc-muted)] hover:text-[var(--tc-danger)]" title="Sign out" aria-label="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-[var(--tc-faint)]">
          <Home size={12} /> Virtual home simulator
        </div>
      </aside>
    </>
  )
}
