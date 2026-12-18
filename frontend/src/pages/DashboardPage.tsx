import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity as ActivityIcon,
  Bolt,
  House,
  Lightbulb,
  Moon,
  Power,
  Sparkles,
  Sun,
  Thermometer,
  Waves,
  Zap,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiClient, errorMessage } from '../lib/api'
import { usePolling } from '../hooks/usePolling'
import { useApp } from '../context/AppContext'
import type { Activity, Dashboard } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageSkeleton } from '../components/ui/Skeleton'
import { StatCard } from '../components/ui/StatCard'
import { useToast } from '../components/ui/Toast'

const tooltipStyle = {
  contentStyle: { background: 'var(--tc-surface-strong)', border: '1px solid var(--tc-border)', borderRadius: 14, fontSize: 12, color: 'var(--tc-text)' },
  itemStyle: { color: 'var(--tc-accent)' },
} as const

export function DashboardPage() {
  const { selectedHome, selectedHomeId, refresh } = useApp()
  const toast = useToast()
  const navigate = useNavigate()
  const [data, setData] = useState<Dashboard | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (silent = false) => {
    if (!selectedHomeId) {
      setData(null)
      setLoading(false)
      return
    }
    if (!silent) setLoading(true)
    try {
      setData(await apiClient.get<Dashboard>(`/homes/${selectedHomeId}/dashboard`))
    } catch (err) {
      if (!silent) toast.error('Could not load dashboard', errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [selectedHomeId, toast])

  usePolling(() => load(true), 5000, !!selectedHomeId)

  const applyScenario = async (scenario: string) => {
    if (!selectedHomeId) return
    try {
      await apiClient.post(`/homes/${selectedHomeId}/scenarios/apply`, { scenario })
      toast.success('Scenario applied', `${scenario.split('_').join(' ')} is now active.`)
      refresh()
      await load()
    } catch (err) {
      toast.error('Unable to apply scenario', errorMessage(err))
    }
  }

  if (!selectedHome) {
    return <EmptyState icon={<House size={26} />} title="No home selected" description="Create a home to see your digital twin dashboard." action={<Button onClick={() => navigate('/app/homes')}>Create a home</Button>} />
  }

  if (loading && !data) return <PageSkeleton />
  if (!data) return <EmptyState icon={<ActivityIcon size={26} />} title="Dashboard unavailable" description="We could not load the dashboard data. Try refreshing the page." />

  const s = data.stats
  const scenarios = [
    { key: 'HOME', label: 'Home', icon: Sun },
    { key: 'AWAY', label: 'Away', icon: House },
    { key: 'NIGHT', label: 'Night', icon: Moon },
    { key: 'ENERGY_SAVING', label: 'Eco', icon: Bolt },
    { key: 'VACATION', label: 'Vacation', icon: Sparkles },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Overview</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">{selectedHome.name}</h1>
          <p className="mt-1 text-sm text-[var(--tc-muted)]">Live digital twin · {data.simulationRunning ? 'Simulation running' : 'Simulation paused'}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={data.scenario ? 'accent' : 'muted'}>{data.scenario ? data.scenario.split('_').join(' ') : 'No active scenario'}</Badge>
          <Button variant="ghost" size="sm" onClick={() => navigate('/app/homes/' + selectedHome.id)}>Open home</Button>
        </div>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Rooms" value={s.rooms} icon={<House size={20} />} hint="Configured spaces" />
        <StatCard label="Devices" value={s.devices} icon={<Lightbulb size={20} />} hint={`${s.activeDevices} currently active`} tone="var(--tc-violet)" />
        <StatCard label="Power now" value={`${s.currentWatts.toFixed(0)} W`} icon={<Zap size={20} />} hint={`${s.energyTodayKwh.toFixed(2)} kWh today`} tone="var(--tc-warning)" />
        <StatCard label="Comfort" value={`${s.avgTemperature.toFixed(1)}°C`} icon={<Thermometer size={20} />} hint={`${s.humidity.toFixed(0)}% humidity`} tone="var(--tc-success)" />
      </motion.div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div><h2 className="text-base font-semibold text-[var(--tc-text)]">Energy flow</h2><p className="text-xs text-[var(--tc-muted)]">Simulated consumption over time</p></div>
            <Badge tone="success">{s.activeRules} active rules</Badge>
          </div>
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.energySeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashEnergy" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} /><stop offset="100%" stopColor="#22d3ee" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 6" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
                <YAxis tickLine={false} axisLine={false} fontSize={11} width={52} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [`${Number(v).toFixed(3)} kWh`, 'Energy']} />
                <Area type="monotone" dataKey="kwh" stroke="#22d3ee" strokeWidth={2.5} fill="url(#dashEnergy)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[var(--tc-text)]">Device status</h2>
          <p className="text-xs text-[var(--tc-muted)]">Current state across the home</p>
          <div className="mt-2 flex flex-col items-center gap-2 sm:flex-row">
            <div className="h-52 w-full min-w-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.deviceStatus} dataKey="value" nameKey="label" innerRadius={52} outerRadius={76} paddingAngle={3} stroke="none">
                    {data.deviceStatus.map((_, i) => <Cell key={i} fill={['#22d3ee', '#8b5cf6', '#94a3b8', '#fbbf24', '#fb7185'][i % 5]} />)}
                  </Pie>
                  <Tooltip {...tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full space-y-2">
              {data.deviceStatus.map((d, i) => (
                <div key={d.label} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-[var(--tc-muted)]"><span className="h-2.5 w-2.5 rounded-full" style={{ background: ['#22d3ee', '#8b5cf6', '#94a3b8', '#fbbf24', '#fb7185'][i % 5] }} />{d.label}</span>
                  <span className="font-semibold tc-number text-[var(--tc-text)]">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-semibold text-[var(--tc-text)]">Rooms</h2><Link to={`/app/homes/${selectedHome.id}`} className="text-xs font-semibold text-[var(--tc-accent)]">Manage rooms →</Link></div>
          {data.rooms.length === 0 ? <p className="py-10 text-center text-sm text-[var(--tc-muted)]">No rooms configured yet.</p> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.rooms.slice(0, 6).map((r) => (
                <Link key={r.id} to={`/app/homes/${selectedHome.id}`} className="rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-bg)]/40 p-4 transition hover:border-[var(--tc-accent)]">
                  <div className="flex items-center justify-between"><p className="truncate text-sm font-semibold text-[var(--tc-text)]">{r.name}</p><Badge tone={r.state?.occupied ? 'success' : 'muted'}>{r.state?.occupied ? 'Occupied' : 'Empty'}</Badge></div>
                  <div className="mt-3 flex items-center gap-3 text-xs text-[var(--tc-muted)]"><span className="flex items-center gap-1"><Thermometer size={13} />{r.state?.temperature?.toFixed(1) ?? '—'}°</span><span className="flex items-center gap-1"><Waves size={13} />{r.state?.humidity?.toFixed(0) ?? '—'}%</span><span className="flex items-center gap-1"><Power size={13} />{r.deviceCount}</span></div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-semibold text-[var(--tc-text)]">Recent activity</h2><Link to="/app/activity" className="text-xs font-semibold text-[var(--tc-accent)]">View all →</Link></div>
          {data.recentActivities.length === 0 ? <p className="py-10 text-center text-sm text-[var(--tc-muted)]">Nothing has happened yet.</p> : (
            <div className="relative space-y-4 pl-5">
              <div className="absolute bottom-2 left-[6px] top-2 w-px bg-[var(--tc-border)]" />
              {data.recentActivities.slice(0, 6).map((a: Activity) => (
                <div key={a.id} className="relative">
                  <span className={`absolute -left-5 top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--tc-surface-strong)] ${a.severity === 'CRITICAL' ? 'bg-[var(--tc-danger)]' : a.severity === 'WARNING' ? 'bg-[var(--tc-warning)]' : a.severity === 'SUCCESS' ? 'bg-[var(--tc-success)]' : 'bg-[var(--tc-accent)]'}`} />
                  <p className="text-xs leading-relaxed text-[var(--tc-text)]">{a.message}</p>
                  <p className="mt-0.5 text-[10px] text-[var(--tc-faint)]">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="mb-4"><h2 className="text-base font-semibold text-[var(--tc-text)]">Quick scenarios</h2><p className="text-xs text-[var(--tc-muted)]">Apply a preset to every virtual device in this home.</p></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {scenarios.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => void applyScenario(key)} className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-semibold transition hover:border-[var(--tc-accent)] hover:bg-[var(--tc-accent-soft)] ${data.scenario === key ? 'border-[var(--tc-accent)] text-[var(--tc-accent)]' : 'border-[var(--tc-border)] text-[var(--tc-muted)]'}`}>
              <Icon size={20} />{label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
