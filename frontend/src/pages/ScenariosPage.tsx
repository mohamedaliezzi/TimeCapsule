import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Home, Moon, Sparkles, Sun, TreePine, Zap } from 'lucide-react'
import { apiClient, errorMessage } from '../lib/api'
import { useApp } from '../context/AppContext'
import type { ScenarioDefinition } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'

const icons: Record<string, typeof Home> = {
  HOME: Home, AWAY: ArrowRight, NIGHT: Moon, ENERGY_SAVING: Zap, VACATION: TreePine,
}

export function ScenariosPage() {
  const { selectedHome, refresh } = useApp()
  const toast = useToast()
  const [scenarios, setScenarios] = useState<ScenarioDefinition[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [applying, setApplying] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!selectedHome) { setScenarios([]); setLoading(false); return }
    setLoading(true)
    try {
      const [list, dash] = await Promise.all([
        apiClient.get<ScenarioDefinition[]>('/scenarios'),
        apiClient.get<{ scenario: string | null }>(`/homes/${selectedHome.id}/dashboard`),
      ])
      setScenarios(list)
      setActive(dash.scenario)
    } catch (err) {
      toast.error('Could not load scenarios', errorMessage(err))
    } finally { setLoading(false) }
  }, [selectedHome, toast])

  useEffect(() => { void load() }, [load])

  const apply = async (scenario: ScenarioDefinition) => {
    if (!selectedHome) return
    setApplying(scenario.key)
    try {
      const result = await apiClient.post<{ scenario: string; affectedDevices: number }>(`/homes/${selectedHome.id}/scenarios/apply`, { scenario: scenario.key })
      setActive(result.scenario)
      toast.success(`${scenario.name} applied`, `${result.affectedDevices} virtual devices were updated.`)
      refresh()
    } catch (err) {
      toast.error('Unable to apply scenario', errorMessage(err))
    } finally { setApplying(null) }
  }

  if (!selectedHome) return <EmptyState icon={<Sparkles size={28} />} title="No home selected" description="Select a home to apply scenarios to its virtual devices." />
  if (loading && scenarios.length === 0) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Presets</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Scenarios</h1>
        <p className="mt-1 text-sm text-[var(--tc-muted)]">One-click moods for your entire virtual home.</p>
      </div>

      {active && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[color:color-mix(in_srgb,var(--tc-accent)_40%,transparent)] p-5">
          <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]"><Check size={20} /></div><div><p className="text-sm font-semibold text-[var(--tc-text)]">Currently active</p><p className="text-xs text-[var(--tc-muted)]">Your simulation is running the selected preset.</p></div></div>
          <Badge tone="accent">{active.split('_').join(' ')}</Badge>
        </Card>
      )}

      {scenarios.length === 0 ? (
        <EmptyState icon={<Sun size={28} />} title="No scenarios available" description="Scenario definitions could not be loaded from the server." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {scenarios.map((s, i) => {
            const Icon = icons[s.key] ?? Sparkles
            const isActive = active === s.key
            return (
              <motion.div key={s.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, delay: i * 0.04 }}>
                <Card className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: `linear-gradient(135deg, ${s.accent || '#22d3ee'}, #7c3aed)` }}><Icon size={22} /></div>
                    {isActive && <Badge tone="success">Active</Badge>}
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[var(--tc-text)]">{s.name}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--tc-muted)]">{s.description}</p>
                  <div className="mt-4 flex-1 space-y-1.5">
                    {(s.actions ?? []).map((a, idx) => <p key={idx} className="flex items-start gap-2 text-xs text-[var(--tc-muted)]"><Check size={13} className="mt-0.5 flex-none text-[var(--tc-success)]" />{a}</p>)}
                  </div>
                  <Button className="mt-5 w-full" variant={isActive ? 'ghost' : 'primary'} loading={applying === s.key} onClick={() => void apply(s)}>
                    {isActive ? 'Apply again' : 'Apply scenario'}
                  </Button>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
