import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { House, MapPin, Pencil, Plus, Trash2, Zap } from 'lucide-react'
import { apiClient, errorMessage } from '../lib/api'
import { useApp } from '../context/AppContext'
import type { Home } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Field, Input } from '../components/ui/Field'
import { Modal } from '../components/ui/Modal'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'

export function HomesPage() {
  const { homes, selectedHomeId, setSelectedHomeId, refresh, loading } = useApp()
  const toast = useToast()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<Home | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleting, setDeleting] = useState<Home | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', address: '', electricityTariff: '0.25', currencyCode: 'USD' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const openCreate = () => {
    setEditing(null)
    setForm({ name: '', address: '', electricityTariff: '0.25', currencyCode: 'USD' })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (home: Home) => {
    setEditing(home)
    setForm({ name: home.name, address: home.address ?? '', electricityTariff: String(home.electricityTariff), currencyCode: home.currencyCode })
    setErrors({})
    setModalOpen(true)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (form.name.trim().length < 2) next.name = 'Home name must have at least 2 characters.'
    if (!Number.isFinite(Number(form.electricityTariff)) || Number(form.electricityTariff) < 0) next.electricityTariff = 'Enter a valid tariff.'
    if (form.currencyCode.trim().length !== 3) next.currencyCode = 'Use a 3-letter currency code.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      const payload = { name: form.name.trim(), address: form.address.trim() || null, electricityTariff: Number(form.electricityTariff), currencyCode: form.currencyCode.trim().toUpperCase() }
      const saved = editing
        ? await apiClient.put<Home>(`/homes/${editing.id}`, payload)
        : await apiClient.post<Home>('/homes', payload)
      toast.success(editing ? 'Home updated' : 'Home created', `${saved.name} is ready.`)
      if (!editing) setSelectedHomeId(saved.id)
      refresh()
      setModalOpen(false)
    } catch (err) {
      toast.error('Unable to save home', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      await apiClient.delete(`/homes/${deleting.id}`)
      toast.success('Home deleted', `${deleting.name} was removed.`)
      refresh()
      setDeleting(null)
    } catch (err) {
      toast.error('Unable to delete home', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading && homes.length === 0) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Workspace</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Your homes</h1><p className="mt-1 text-sm text-[var(--tc-muted)]">Each home is an independent virtual environment.</p></div>
        <Button onClick={openCreate} icon={<Plus size={17} />}>New home</Button>
      </div>

      {homes.length === 0 ? (
        <EmptyState icon={<House size={28} />} title="No homes yet" description="Create your first home to start building rooms and adding virtual devices." action={<Button onClick={openCreate}>Create your first home</Button>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {homes.map((h, i) => (
            <motion.div key={h.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, delay: i * 0.04 }}>
              <Card className={`h-full p-5 ${h.id === selectedHomeId ? 'border-[color:color-mix(in_srgb,var(--tc-accent)_45%,transparent)] shadow-glow' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-aqua-400/20 to-violet-500/20 text-[var(--tc-accent)]"><House size={22} /></div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(h)} className="rounded-lg p-2 text-[var(--tc-muted)] hover:bg-[var(--tc-accent-soft)] hover:text-[var(--tc-accent)]" title="Edit home"><Pencil size={15} /></button>
                    <button onClick={() => setDeleting(h)} className="rounded-lg p-2 text-[var(--tc-muted)] hover:bg-[rgba(251,113,133,.12)] hover:text-[var(--tc-danger)]" title="Delete home"><Trash2 size={15} /></button>
                  </div>
                </div>
                <h2 className="mt-4 truncate text-lg font-semibold text-[var(--tc-text)]">{h.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--tc-muted)]"><MapPin size={13} />{h.address || 'No address set'}</p>
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-bg)]/40 p-3 text-center">
                  <div><p className="text-lg font-bold tc-number text-[var(--tc-text)]">{h.roomCount}</p><p className="text-[10px] uppercase tracking-wider text-[var(--tc-muted)]">Rooms</p></div>
                  <div><p className="text-lg font-bold tc-number text-[var(--tc-text)]">{h.deviceCount}</p><p className="text-[10px] uppercase tracking-wider text-[var(--tc-muted)]">Devices</p></div>
                  <div><p className="text-lg font-bold tc-number text-[var(--tc-text)]">{h.currencyCode}</p><p className="text-[10px] uppercase tracking-wider text-[var(--tc-muted)]">Currency</p></div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <Badge tone={h.activeScenario ? 'accent' : 'muted'}>{h.activeScenario?.split('_').join(' ') ?? 'No scenario'}</Badge>
                  <span className="flex items-center gap-1 text-xs text-[var(--tc-muted)]"><Zap size={13} />{h.electricityTariff}/kWh</span>
                </div>
                <div className="mt-5 flex gap-2">
                  <Button variant={h.id === selectedHomeId ? 'primary' : 'ghost'} size="sm" className="flex-1" onClick={() => { setSelectedHomeId(h.id); toast.info('Home selected', `${h.name} is now the active home.`) }}>
                    {h.id === selectedHomeId ? 'Active home' : 'Select home'}
                  </Button>
                  <Button variant="ghost" size="sm" className="flex-1" onClick={() => navigate(`/app/homes/${h.id}`)}>Open</Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit home' : 'Create home'} description="Set up the basics. You can add rooms and devices next."
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={submit} loading={busy}>{editing ? 'Save changes' : 'Create home'}</Button></>}>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Home name" error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Lakeside Apartment" /></Field>
          <Field label="Address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Optional" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Electricity tariff / kWh" error={errors.electricityTariff}><Input type="number" step="0.01" min="0" value={form.electricityTariff} onChange={(e) => setForm({ ...form, electricityTariff: e.target.value })} /></Field>
            <Field label="Currency code" error={errors.currencyCode}><Input value={form.currencyCode} maxLength={3} onChange={(e) => setForm({ ...form, currencyCode: e.target.value.toUpperCase() })} /></Field>
          </div>
          <button type="submit" className="hidden" />
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} title={`Delete ${deleting?.name ?? 'home'}?`} description="All rooms, devices, rules and activity for this home will be removed." loading={busy} onClose={() => setDeleting(null)} onConfirm={() => void confirmDelete()} />
    </div>
  )
}
