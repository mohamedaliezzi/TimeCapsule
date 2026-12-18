import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CircleCheck, CircleX, Clock3, Pencil, Play, Plus, Trash2, Workflow } from 'lucide-react'
import { apiClient, errorMessage } from '../lib/api'
import { useApp } from '../context/AppContext'
import type { ActionType, AutomationAction, AutomationCondition, AutomationRule, ConditionTargetType, Device, DeviceProperties, Operator, RuleExecution } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Field, Input, Select } from '../components/ui/Field'
import { Modal } from '../components/ui/Modal'
import { PageSkeleton } from '../components/ui/Skeleton'
import { Toggle } from '../components/ui/Toggle'
import { useToast } from '../components/ui/Toast'

const operators: Operator[] = ['=', '!=', '>', '<', '>=', '<=']
const targetTypes: ConditionTargetType[] = ['DEVICE', 'ENVIRONMENT', 'TIME']
const actionTypes: ActionType[] = ['TURN_ON', 'TURN_OFF', 'SET_VALUE']

interface RuleForm {
  name: string
  description: string
  logicalOperator: 'AND' | 'OR'
  isActive: boolean
  conditions: AutomationCondition[]
  actions: AutomationAction[]
}

const blankRule = (): RuleForm => ({
  name: '', description: '', logicalOperator: 'AND', isActive: true,
  conditions: [{ targetType: 'DEVICE', targetId: null, fieldName: 'isOn', operator: '=', comparisonValue: 'true' }],
  actions: [{ targetDeviceId: 0, actionType: 'TURN_ON', actionValue: {} }],
})

function fieldOptions(target: ConditionTargetType): string[] {
  if (target === 'DEVICE') return ['isOn', 'brightness', 'targetTemperature', 'color', 'locked']
  if (target === 'ENVIRONMENT') return ['temperature', 'humidity', 'lux', 'motion', 'occupied', 'doorOpen']
  return ['hour', 'minute', 'dayOfWeek']
}

export function AutomationPage() {
  const { selectedHome, selectedHomeId, refresh } = useApp()
  const toast = useToast()
  const [rules, setRules] = useState<AutomationRule[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AutomationRule | null>(null)
  const [form, setForm] = useState<RuleForm>(blankRule())
  const [actionJson, setActionJson] = useState<string[]>(['{}'])
  const [executions, setExecutions] = useState<RuleExecution[]>([])
  const [execRule, setExecRule] = useState<AutomationRule | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<AutomationRule | null>(null)

  const load = useCallback(async () => {
    if (!selectedHomeId) { setRules([]); setDevices([]); setLoading(false); return }
    setLoading(true)
    try {
      const [r, d] = await Promise.all([
        apiClient.get<AutomationRule[]>(`/homes/${selectedHomeId}/automations`),
        apiClient.get<Device[]>(`/homes/${selectedHomeId}/devices`),
      ])
      setRules(r)
      setDevices(d)
    } catch (err) {
      toast.error('Could not load automations', errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [selectedHomeId, toast])

  useEffect(() => { void load() }, [load])

  const loadExecutions = async (rule: AutomationRule) => {
    setExecRule(rule)
    try { setExecutions(await apiClient.get<RuleExecution[]>(`/automations/${rule.id}/executions`)) }
    catch (err) { toast.error('Could not load executions', errorMessage(err)) }
  }

  const openRule = (rule: AutomationRule | null) => {
    setEditing(rule)
    if (rule) {
      setForm({
        name: rule.name, description: rule.description ?? '', logicalOperator: rule.logicalOperator,
        isActive: rule.isActive,
        conditions: rule.conditions.map((c) => ({ ...c })),
        actions: rule.actions.map((a) => ({ ...a, actionValue: { ...a.actionValue } })),
      })
      setActionJson(rule.actions.map((a) => JSON.stringify(a.actionValue ?? {})))
    } else {
      setForm(blankRule())
      setActionJson(['{}'])
    }
    setModalOpen(true)
  }

  const saveRule = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return toast.error('Name required', 'Give this rule a name.')
    if (form.conditions.length === 0) return toast.error('Condition required', 'Add at least one condition.')
    if (form.actions.length === 0) return toast.error('Action required', 'Add at least one action.')
    if (form.actions.some((a) => !a.targetDeviceId)) return toast.error('Device required', 'Select a target device for each action.')
    if (form.conditions.some((c) => c.targetType === 'DEVICE' && !c.targetId)) return toast.error('Device required', 'Select a target device for device conditions.')
    let parsedActions: DeviceProperties[]
    try {
      parsedActions = actionJson.map((raw) => {
        const parsed: unknown = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid')
        return parsed as DeviceProperties
      })
    } catch {
      return toast.error('Invalid properties', 'Action properties must be a valid JSON object.')
    }
    setBusy(true)
    try {
      const payload = {
        name: form.name.trim(), description: form.description.trim() || null,
        logicalOperator: form.logicalOperator, isActive: form.isActive,
        conditions: form.conditions.map((c) => ({ targetType: c.targetType, targetId: c.targetType === 'DEVICE' ? c.targetId : null, fieldName: c.fieldName, operator: c.operator, comparisonValue: c.comparisonValue })),
        actions: form.actions.map((a, i) => ({ targetDeviceId: a.targetDeviceId, actionType: a.actionType, actionValue: parsedActions[i] ?? {} })),
      }
      if (editing) await apiClient.put(`/automations/${editing.id}`, payload)
      else await apiClient.post(`/homes/${selectedHomeId}/automations`, payload)
      toast.success(editing ? 'Rule updated' : 'Rule created', `${form.name.trim()} was saved.`)
      refresh()
      await load()
      setModalOpen(false)
    } catch (err) {
      toast.error('Unable to save rule', errorMessage(err))
    } finally { setBusy(false) }
  }

  const toggleRule = async (rule: AutomationRule) => {
    try {
      const updated = await apiClient.post<AutomationRule>(`/automations/${rule.id}/toggle`, { isActive: !rule.isActive })
      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)))
      toast.success(updated.isActive ? 'Rule enabled' : 'Rule paused', updated.name)
      refresh()
    } catch (err) { toast.error('Unable to toggle rule', errorMessage(err)) }
  }

  const testRule = async (rule: AutomationRule) => {
    try {
      const result = await apiClient.post<{ fired: boolean; reason: string }>(`/automations/${rule.id}/test`)
      toast[result.fired ? 'success' : 'info'](result.fired ? 'Rule fired' : 'Rule did not fire', result.reason)
      await load()
    } catch (err) { toast.error('Test failed', errorMessage(err)) }
  }

  const removeRule = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      await apiClient.delete(`/automations/${deleting.id}`)
      toast.success('Rule deleted', deleting.name)
      refresh()
      await load()
      setDeleting(null)
    } catch (err) { toast.error('Unable to delete rule', errorMessage(err)) }
    finally { setBusy(false) }
  }

  if (!selectedHome) return <EmptyState icon={<Workflow size={28} />} title="No home selected" description="Select a home to manage its automation rules." />
  if (loading && rules.length === 0) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Intelligence</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Automation</h1><p className="mt-1 text-sm text-[var(--tc-muted)]">{rules.filter((r) => r.isActive).length} active rules · evaluated on every simulation tick</p></div>
        <Button onClick={() => openRule(null)} icon={<Plus size={17} />}>New rule</Button>
      </div>

      {rules.length === 0 ? (
        <EmptyState icon={<Workflow size={28} />} title="No automation rules" description="Create a rule to turn devices on or off automatically when conditions are met." action={<Button onClick={() => openRule(null)}>Create a rule</Button>} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {rules.map((rule) => (
            <Card key={rule.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="truncate text-base font-semibold text-[var(--tc-text)]">{rule.name}</h3><p className="mt-1 text-sm text-[var(--tc-muted)]">{rule.description ?? 'No description'}</p></div>
                <Toggle checked={rule.isActive} onChange={() => void toggleRule(rule)} label={`Toggle ${rule.name}`} />
              </div>
              <div className="mt-4 space-y-2">
                {rule.conditions.map((c, i) => (
                  <div key={c.id ?? i} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-bg)]/40 px-3 py-2 text-xs text-[var(--tc-muted)]">
                    <Badge tone="accent">IF</Badge>
                    <span>{c.targetType === 'DEVICE' ? (devices.find((d) => d.id === c.targetId)?.name ?? `Device ${c.targetId}`) : c.targetType}</span>
                    <span className="text-[var(--tc-text)]">{c.fieldName} {c.operator} {c.comparisonValue}</span>
                    {i < rule.conditions.length - 1 && <Badge tone="muted">{rule.logicalOperator}</Badge>}
                  </div>
                ))}
                {rule.actions.map((a, i) => (
                  <div key={a.id ?? i} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--tc-border)] bg-[var(--tc-bg)]/40 px-3 py-2 text-xs text-[var(--tc-muted)]">
                    <Badge tone="success">THEN</Badge>
                    <span>{devices.find((d) => d.id === a.targetDeviceId)?.name ?? `Device ${a.targetDeviceId}`}</span>
                    <span className="text-[var(--tc-text)]">{a.actionType.split('_').join(' ')}</span>
                    {Object.keys(a.actionValue ?? {}).length > 0 && <span className="text-[var(--tc-faint)]">{JSON.stringify(a.actionValue)}</span>}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--tc-border)] pt-3">
                <div className="flex items-center gap-3 text-xs text-[var(--tc-muted)]"><span className="flex items-center gap-1"><Play size={12} />{rule.fireCount} fires</span>{rule.lastResult && <Badge tone={rule.lastResult.toLowerCase().includes('fail') ? 'danger' : 'muted'}>{rule.lastResult}</Badge>}</div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => void testRule(rule)} icon={<Play size={13} />}>Test</Button>
                  <Button variant="ghost" size="sm" onClick={() => void loadExecutions(rule)} icon={<Clock3 size={13} />}>History</Button>
                  <button onClick={() => openRule(rule)} className="rounded-lg p-2 text-[var(--tc-muted)] hover:text-[var(--tc-accent)]" title="Edit rule"><Pencil size={15} /></button>
                  <button onClick={() => setDeleting(rule)} className="rounded-lg p-2 text-[var(--tc-muted)] hover:text-[var(--tc-danger)]" title="Delete rule"><Trash2 size={15} /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit rule' : 'New automation rule'} description="Define conditions and the actions to run when they match." wide
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={saveRule} loading={busy}>{editing ? 'Save rule' : 'Create rule'}</Button></>}>
        <form onSubmit={saveRule} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rule name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Lights on at sunset" /></Field>
            <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" /></Field>
          </div>
          <Field label="Match conditions">
            <Select value={form.logicalOperator} onChange={(e) => setForm({ ...form, logicalOperator: e.target.value as 'AND' | 'OR' })}><option value="AND">All conditions (AND)</option><option value="OR">Any condition (OR)</option></Select>
          </Field>

          <div className="space-y-3">
            <div className="flex items-center justify-between"><p className="tc-label mb-0">Conditions</p><Button type="button" size="sm" variant="ghost" onClick={() => setForm({ ...form, conditions: [...form.conditions, { targetType: 'DEVICE', targetId: devices[0]?.id ?? null, fieldName: 'isOn', operator: '=', comparisonValue: 'true' }] })} icon={<Plus size={14} />}>Add condition</Button></div>
            {form.conditions.map((c, i) => (
              <div key={i} className="grid gap-2 rounded-2xl border border-[var(--tc-border)] p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                <Select value={c.targetType} onChange={(e) => {
                  const t = e.target.value as ConditionTargetType
                  const next = [...form.conditions]; next[i] = { ...c, targetType: t, targetId: t === 'DEVICE' ? (devices[0]?.id ?? null) : null, fieldName: fieldOptions(t)[0] }; setForm({ ...form, conditions: next })
                }}>{targetTypes.map((t) => <option key={t}>{t}</option>)}</Select>
                {c.targetType === 'DEVICE' ? (
                  <Select value={c.targetId ?? ''} onChange={(e) => { const next = [...form.conditions]; next[i] = { ...c, targetId: Number(e.target.value) }; setForm({ ...form, conditions: next }) }}>
                    <option value="">Device…</option>{devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                ) : <div className="rounded-xl border border-[var(--tc-border)] px-3 py-2 text-xs text-[var(--tc-faint)]">No target needed</div>}
                <Select value={c.fieldName} onChange={(e) => { const next = [...form.conditions]; next[i] = { ...c, fieldName: e.target.value }; setForm({ ...form, conditions: next }) }}>{fieldOptions(c.targetType).map((f) => <option key={f}>{f}</option>)}</Select>
                <div className="grid grid-cols-2 gap-2">
                  <Select value={c.operator} onChange={(e) => { const next = [...form.conditions]; next[i] = { ...c, operator: e.target.value as Operator }; setForm({ ...form, conditions: next }) }}>{operators.map((o) => <option key={o}>{o}</option>)}</Select>
                  <Input value={c.comparisonValue} onChange={(e) => { const next = [...form.conditions]; next[i] = { ...c, comparisonValue: e.target.value }; setForm({ ...form, conditions: next }) }} />
                </div>
                <button type="button" onClick={() => setForm({ ...form, conditions: form.conditions.filter((_, idx) => idx !== i) })} className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--tc-muted)] hover:text-[var(--tc-danger)]" title="Remove condition"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between"><p className="tc-label mb-0">Actions</p><Button type="button" size="sm" variant="ghost" onClick={() => { setForm({ ...form, actions: [...form.actions, { targetDeviceId: devices[0]?.id ?? 0, actionType: 'TURN_ON', actionValue: {} }] }); setActionJson((prev) => [...prev, '{}']) }} icon={<Plus size={14} />}>Add action</Button></div>
            {form.actions.map((a, i) => (
              <div key={i} className="grid gap-2 rounded-2xl border border-[var(--tc-border)] p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <Select value={a.targetDeviceId || ''} onChange={(e) => { const next = [...form.actions]; next[i] = { ...a, targetDeviceId: Number(e.target.value) }; setForm({ ...form, actions: next }) }}>
                  <option value="">Device…</option>{devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
                <Select value={a.actionType} onChange={(e) => { const next = [...form.actions]; next[i] = { ...a, actionType: e.target.value as ActionType }; setForm({ ...form, actions: next }) }}>{actionTypes.map((t) => <option key={t}>{t}</option>)}</Select>
                <Input value={actionJson[i] ?? JSON.stringify(a.actionValue ?? {})} onChange={(e) => {
                  const raw = e.target.value
                  setActionJson((prev) => {
                    const next = [...prev]
                    next[i] = raw
                    return next
                  })
                  try {
                    const parsed: unknown = JSON.parse(raw)
                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                      const next = [...form.actions]
                      next[i] = { ...a, actionValue: parsed as DeviceProperties }
                      setForm({ ...form, actions: next })
                    }
                  } catch {
                    // keep typing; validation happens on save
                  }
                }} placeholder='{"brightness":80}' />
                <button type="button" onClick={() => { setForm({ ...form, actions: form.actions.filter((_, idx) => idx !== i) }); setActionJson((prev) => prev.filter((_, idx) => idx !== i)) }} className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--tc-muted)] hover:text-[var(--tc-danger)]" title="Remove action"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
          <button type="submit" className="hidden" />
        </form>
      </Modal>

      <Modal open={!!execRule} onClose={() => setExecRule(null)} title={`Execution history`} description={execRule?.name} wide footer={<Button variant="ghost" onClick={() => setExecRule(null)}>Close</Button>}>
        {executions.length === 0 ? <p className="py-10 text-center text-sm text-[var(--tc-muted)]">No executions recorded for this rule yet.</p> : (
          <div className="space-y-3">
            {executions.map((x) => (
              <div key={x.id} className="flex items-start gap-3 rounded-2xl border border-[var(--tc-border)] p-4">
                <div className={`mt-0.5 ${x.fired ? 'text-[var(--tc-success)]' : 'text-[var(--tc-muted)]'}`}>{x.fired ? <CircleCheck size={18} /> : <CircleX size={18} />}</div>
                <div className="min-w-0 flex-1"><p className="text-sm text-[var(--tc-text)]">{x.reason}</p><p className="mt-1 text-xs text-[var(--tc-faint)]">{new Date(x.createdAt).toLocaleString()}</p></div>
                <Badge tone={x.fired ? 'success' : 'muted'}>{x.fired ? 'Fired' : 'Skipped'}</Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleting} title={`Delete ${deleting?.name ?? 'rule'}?`} description="This automation will stop running immediately." loading={busy} onClose={() => setDeleting(null)} onConfirm={() => void removeRule()} />
    </div>
  )
}
