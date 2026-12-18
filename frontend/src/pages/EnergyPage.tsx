import { useCallback, useState } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, CircleDollarSign, Lightbulb, TrendingDown, Zap } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiClient, errorMessage } from '../lib/api'
import { usePolling } from '../hooks/usePolling'
import { useApp } from '../context/AppContext'
import type { EnergySummary } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ProgressBar } from '../components/ui/ProgressBar'
import { PageSkeleton } from '../components/ui/Skeleton'
import { StatCard } from '../components/ui/StatCard'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { useToast } from '../components/ui/Toast'

type Range = 'day' | 'week' | 'month'

const tooltipStyle = {
  contentStyle: { background: 'var(--tc-surface-strong)', border: '1px solid var(--tc-border)', borderRadius: 14, fontSize: 12, color: 'var(--tc-text)' },
} as const

export function EnergyPage() {
  const { selectedHome } = useApp()
  const toast = useToast()
  const [range, setRange] = useState<Range>('day')
  const [data, setData] = useState<EnergySummary | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (silent = false) => {
    if (!selectedHome) { setData(null); setLoading(false); return }
    if (!silent) setLoading(true)
    try {
      setData(await apiClient.get<EnergySummary>(`/homes/${selectedHome.id}/energy`, { range }))
    } catch (err) {
      if (!silent) toast.error('Could not load energy data', errorMessage(err))
    } finally { setLoading(false) }
  }, [selectedHome, range, toast])

  usePolling(() => load(true), 10000, !!selectedHome)

  if (!selectedHome) return <EmptyState icon={<Zap size={28} />} title="No home selected" description="Select a home to view its simulated energy analytics." />
  if (loading && !data) return <PageSkeleton />
  if (!data) return <EmptyState icon={<BarChart3 size={28} />} title="Energy data unavailable" description="We could not load energy information for this home." />

  const currency = data.currencyCode
  const fmt = (n: number, digits = 2) => `${currency} ${n.toFixed(digits)}`
  const totalRoom = data.byRoom.reduce((s, r) => s + r.kwh, 0)
  const totalDevice = data.byDevice.reduce((s, d) => s + d.kwh, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Analytics</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Energy</h1><p className="mt-1 text-sm text-[var(--tc-muted)]">Simulated consumption · tariff {data.tariff}/{currency} per kWh</p></div>
        <SegmentedControl value={range} onChange={setRange} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Current load" value={`${data.currentWatts.toFixed(0)} W`} icon={<Zap size={20} />} hint="Live simulated draw" />
        <StatCard label="Today" value={`${data.todayKwh.toFixed(2)} kWh`} icon={<BarChart3 size={20} />} tone="var(--tc-violet)" />
        <StatCard label="This week" value={`${data.weekKwh.toFixed(1)} kWh`} icon={<TrendingDown size={20} />} tone="var(--tc-success)" />
        <StatCard label="This month" value={`${data.monthKwh.toFixed(1)} kWh`} icon={<BarChart3 size={20} />} tone="var(--tc-warning)" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-base font-semibold text-[var(--tc-text)]">Consumption</h2><p className="text-xs text-[var(--tc-muted)]">kWh over the selected range</p></div><Badge tone="accent">{range}</Badge></div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs><linearGradient id="energyArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.45} /><stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="4 6" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
                <YAxis tickLine={false} axisLine={false} fontSize={11} width={50} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [`${Number(v).toFixed(3)} kWh`, 'Energy']} />
                <Area type="monotone" dataKey="kwh" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#energyArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-5"><h2 className="text-base font-semibold text-[var(--tc-text)]">Cost estimate</h2><p className="text-xs text-[var(--tc-muted)]">Based on your configured tariff</p></div>
          <div className="rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-accent-soft)]/40 p-6 text-center">
            <CircleDollarSign size={24} className="mx-auto text-[var(--tc-accent)]" />
            <p className="mt-3 text-3xl font-bold tc-number text-[var(--tc-text)]">{fmt(data.estimatedCost)}</p>
            <p className="mt-1 text-xs text-[var(--tc-muted)]">Estimated cost for this range</p>
          </div>
          <div className="mt-5 space-y-3">
            <ProgressBar label="Room consumption coverage" value={totalRoom} max={Math.max(totalRoom, 0.001)} />
            <ProgressBar label="Device consumption coverage" value={totalDevice} max={Math.max(totalDevice, 0.001)} tone="var(--tc-violet)" />
          </div>
          <Button variant="ghost" className="mt-5 w-full" onClick={() => toast.info('Tariff settings', `Edit the tariff on the home card in Homes. Current: ${data.tariff} ${currency}/kWh.`)}>Manage tariff</Button>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--tc-text)]">Cost by interval</h2>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="4 6" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
              <YAxis tickLine={false} axisLine={false} fontSize={11} width={50} />
              <Tooltip {...tooltipStyle} formatter={(v: number) => [fmt(Number(v)), 'Cost']} />
              <Bar dataKey="cost" radius={[6, 6, 0, 0]}>{data.series.map((_, i) => <Cell key={i} fill={i % 2 === 0 ? '#22d3ee' : '#8b5cf6'} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[var(--tc-text)]">By room</h2>
          <div className="mt-4 space-y-4">
            {data.byRoom.length === 0 && <p className="text-sm text-[var(--tc-muted)]">No room consumption recorded.</p>}
            {data.byRoom.map((r, i) => <div key={r.id}><ProgressBar label={`${r.name} · ${fmt(r.cost)}`} value={r.kwh} max={Math.max(...data.byRoom.map((x) => x.kwh), 0.001)} tone={['#22d3ee', '#8b5cf6', '#34d399', '#fbbf24', '#fb7185'][i % 5]} /><p className="mt-1 text-right text-[11px] text-[var(--tc-faint)]">{r.kwh.toFixed(3)} kWh</p></div>)}
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[var(--tc-text)]">Top devices</h2>
          <div className="mt-4 space-y-4">
            {data.byDevice.length === 0 && <p className="text-sm text-[var(--tc-muted)]">No device consumption recorded.</p>}
            {data.byDevice.slice(0, 8).map((d, i) => <div key={d.id}><ProgressBar label={`${d.name} · ${fmt(d.cost)}`} value={d.kwh} max={Math.max(...data.byDevice.map((x) => x.kwh), 0.001)} tone={i % 2 === 0 ? '#8b5cf6' : '#22d3ee'} /><p className="mt-1 text-right text-[11px] text-[var(--tc-faint)]">{d.kwh.toFixed(3)} kWh</p></div>)}
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2"><Lightbulb size={18} className="text-[var(--tc-warning)]" /><h2 className="text-base font-semibold text-[var(--tc-text)]">Recommendations</h2></div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.recommendations.length === 0 && <p className="text-sm text-[var(--tc-muted)]">No recommendations available yet.</p>}
          {data.recommendations.map((r, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: i * 0.04 }} className="rounded-2xl border border-[var(--tc-border)] p-4">
              <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold text-[var(--tc-text)]">{r.title}</p><Badge tone="success">{r.impact}</Badge></div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--tc-muted)]">{r.description}</p>
            </motion.div>
          ))}
        </div>
      </Card>
    </div>
  )
}
