import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, Bell, Check, ClipboardList, Inbox, ShieldAlert } from 'lucide-react'
import { apiClient, errorMessage } from '../lib/api'
import { useApp } from '../context/AppContext'
import type { Activity, ActivityType, AutomationRule, RuleExecution } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { Select } from '../components/ui/Field'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'

type Tab = 'activity' | 'notifications' | 'logs'
const types: ActivityType[] = ['DEVICE', 'AUTOMATION', 'ENERGY', 'SECURITY', 'ENVIRONMENT', 'SCENARIO', 'SYSTEM']

export function ActivityPage() {
  const { selectedHome } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('activity')
  const [activities, setActivities] = useState<Activity[]>([])
  const [notifications, setNotifications] = useState<Activity[]>([])
  const [logs, setLogs] = useState<RuleExecution[]>([])
  const [rules, setRules] = useState<AutomationRule[]>([])
  const [typeFilter, setTypeFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!selectedHome) { setActivities([]); setNotifications([]); setLoading(false); return }
    setLoading(true)
    try {
      const [a, n, r] = await Promise.all([
        apiClient.get<Activity[]>(`/homes/${selectedHome.id}/activities`, { limit: 100, type: typeFilter === 'all' ? undefined : typeFilter }),
        apiClient.get<Activity[]>(`/homes/${selectedHome.id}/notifications`, { limit: 50 }),
        apiClient.get<AutomationRule[]>(`/homes/${selectedHome.id}/automations`),
      ])
      setActivities(a); setNotifications(n); setRules(r)
      const results = await Promise.all(r.map((rule) => apiClient.get<RuleExecution[]>(`/automations/${rule.id}/executions`).catch(() => [] as RuleExecution[])))
      setLogs(results.flat().sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()).slice(0, 100))
    } catch (err) {
      toast.error('Could not load activity', errorMessage(err))
    } finally { setLoading(false) }
  }, [selectedHome, typeFilter, toast])

  useEffect(() => { void load() }, [load])
  const reload = useCallback(() => { void load() }, [load])

  const markRead = async (id: number) => {
    try {
      await apiClient.post(`/notifications/${id}/read`)
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
      setActivities((prev) => prev.map((a) => (a.id === id ? { ...a, isRead: true } : a)))
    } catch (err) { toast.error('Unable to mark as read', errorMessage(err)) }
  }

  const markAll = async () => {
    if (!selectedHome) return
    try {
      await apiClient.post(`/homes/${selectedHome.id}/notifications/read-all`)
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setActivities((prev) => prev.map((n) => ({ ...n, isRead: true })))
      toast.success('All notifications marked as read')
    } catch (err) { toast.error('Unable to update notifications', errorMessage(err)) }
  }

  const severityTone = (severity: string) => severity === 'CRITICAL' ? 'danger' : severity === 'WARNING' ? 'warning' : severity === 'SUCCESS' ? 'success' : 'muted' as const
  const severityDot = (severity: string) => severity === 'CRITICAL' ? 'bg-[var(--tc-danger)]' : severity === 'WARNING' ? 'bg-[var(--tc-warning)]' : severity === 'SUCCESS' ? 'bg-[var(--tc-success)]' : 'bg-[var(--tc-accent)]'

  const items = tab === 'activity' ? activities : notifications

  if (!selectedHome) return <EmptyState icon={<ClipboardList size={28} />} title="No home selected" description="Select a home to view its activity timeline." />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">History</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Activity center</h1><p className="mt-1 text-sm text-[var(--tc-muted)]">Every simulated event, notification and rule execution.</p></div>
        {tab === 'notifications' && notifications.some((n) => !n.isRead) && <Button variant="ghost" size="sm" onClick={() => void markAll()} icon={<Check size={15} />}>Mark all read</Button>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl value={tab} onChange={setTab} options={[{ value: 'activity', label: 'Activity' }, { value: 'notifications', label: 'Notifications' }, { value: 'logs', label: 'Automation logs' }]} />
        {tab !== 'logs' && <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-44"><option value="all">All types</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</Select>}
      </div>

      {loading ? <PageSkeleton /> : tab === 'logs' ? (
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-base font-semibold text-[var(--tc-text)]">Rule executions</h2>
          {logs.length === 0 ? <p className="py-10 text-center text-sm text-[var(--tc-muted)]">No automation rules have run yet.</p> : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--tc-border)] p-4">
                  <div className="flex items-start gap-3"><div className={`mt-1 h-2.5 w-2.5 flex-none rounded-full ${log.fired ? 'bg-[var(--tc-success)]' : 'bg-[var(--tc-faint)]'}`} /><div><p className="text-sm text-[var(--tc-text)]">{log.reason}</p><p className="mt-1 text-xs text-[var(--tc-faint)]">{rules.find((r) => r.id === log.ruleId)?.name ?? `Rule #${log.ruleId}`} · {new Date(log.createdAt).toLocaleString()}</p></div></div>
                  <Badge tone={log.fired ? 'success' : 'muted'}>{log.fired ? 'Fired' : 'Skipped'}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : items.length === 0 ? (
        <EmptyState icon={tab === 'notifications' ? <Bell size={28} /> : <Inbox size={28} />} title={tab === 'notifications' ? 'No notifications' : 'No activity yet'} description="Events will appear here as your simulation runs." />
      ) : (
        <Card className="p-5 sm:p-6">
          <div className="relative space-y-5 pl-6">
            <div className="absolute bottom-3 left-[9px] top-3 w-px bg-[var(--tc-border)]" />
            {items.map((a, i) => (
              <motion.div key={a.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18, delay: i * 0.02 }} className="relative">
                <span className={`absolute -left-6 top-1.5 h-3 w-3 rounded-full ring-4 ring-[var(--tc-surface-strong)] ${severityDot(a.severity)}`} />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><Badge tone={severityTone(a.severity)}>{a.type}</Badge>{a.severity === 'CRITICAL' && <ShieldAlert size={14} className="text-[var(--tc-danger)]" />}{a.severity === 'WARNING' && <AlertTriangle size={14} className="text-[var(--tc-warning)]" />}{!a.isRead && <span className="h-1.5 w-1.5 rounded-full bg-[var(--tc-accent)]" />}</div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--tc-text)]">{a.message}</p>
                    <p className="mt-1 text-xs text-[var(--tc-faint)]">{new Date(a.createdAt).toLocaleString()}</p>
                  </div>
                  {!a.isRead && <Button variant="ghost" size="sm" onClick={() => void markRead(a.id)} icon={<Check size={13} />}>Mark read</Button>}
                </div>
              </motion.div>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="mt-6 w-full" onClick={() => void reload()}>Refresh timeline</Button>
        </Card>
      )}
    </div>
  )
}
