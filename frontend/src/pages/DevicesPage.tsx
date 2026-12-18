import { useCallback, useMemo, useState } from 'react'
import { House, PlugZap, Plus, Search } from 'lucide-react'
import { apiClient, errorMessage } from '../lib/api'
import { usePolling } from '../hooks/usePolling'
import { useApp } from '../context/AppContext'
import type { Device, DeviceType, Room } from '../types'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/Field'
import { PageSkeleton } from '../components/ui/Skeleton'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { useToast } from '../components/ui/Toast'
import { AddDeviceModal } from '../components/devices/AddDeviceModal'
import { DeviceCard } from '../components/devices/DeviceCard'
import { DeviceControlModal } from '../components/devices/DeviceControlModal'

type StatusFilter = 'all' | 'on' | 'off'

export function DevicesPage() {
  const { selectedHome, selectedHomeId, refresh } = useApp()
  const toast = useToast()
  const [devices, setDevices] = useState<Device[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [types, setTypes] = useState<DeviceType[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [roomFilter, setRoomFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [controlDevice, setControlDevice] = useState<Device | null>(null)
  const [deleteDevice, setDeleteDevice] = useState<Device | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!selectedHomeId) {
      setDevices([])
      setRooms([])
      setLoading(false)
      return
    }
    if (!silent) setLoading(true)
    try {
      const [d, r] = await Promise.all([
        apiClient.get<Device[]>(`/homes/${selectedHomeId}/devices`),
        apiClient.get<Room[]>(`/homes/${selectedHomeId}/rooms`),
      ])
      setDevices(d)
      setRooms(r)
    } catch (err) {
      if (!silent) toast.error('Could not load devices', errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [selectedHomeId, toast])

  usePolling(() => load(true), 5000, !!selectedHomeId)
  usePolling(async () => {
    try { setTypes(await apiClient.get<DeviceType[]>('/device-types')) } catch { /* optional */ }
  }, 60000)

  const categories = useMemo(() => Array.from(new Set(devices.map((d) => d.category).filter(Boolean))).sort(), [devices])
  const roomName = (id: number) => rooms.find((r) => r.id === id)?.name ?? 'Room'

  const filtered = useMemo(() => devices.filter((d) => {
    const q = query.trim().toLowerCase()
    if (q && !`${d.name} ${d.deviceTypeName} ${d.category} ${roomName(d.roomId)}`.toLowerCase().includes(q)) return false
    if (roomFilter !== 'all' && d.roomId !== Number(roomFilter)) return false
    if (categoryFilter !== 'all' && d.category !== categoryFilter) return false
    if (status === 'on' && !d.isOn) return false
    if (status === 'off' && d.isOn) return false
    return true
  }), [devices, query, roomFilter, categoryFilter, status, rooms])

  const quickToggle = async (device: Device, on: boolean) => {
    try {
      await apiClient.post(`/devices/${device.id}/control`, { isOn: on })
      setDevices((prev) => prev.map((d) => (d.id === device.id ? { ...d, isOn: on } : d)))
      toast.success(`${device.name} turned ${on ? 'on' : 'off'}`)
      refresh()
    } catch (err) {
      toast.error('Unable to control device', errorMessage(err))
    }
  }

  const confirmDelete = async () => {
    if (!deleteDevice) return
    setBusy(true)
    try {
      await apiClient.delete(`/devices/${deleteDevice.id}`)
      toast.success('Device deleted', `${deleteDevice.name} was removed.`)
      refresh()
      await load(true)
      setDeleteDevice(null)
    } catch (err) {
      toast.error('Unable to delete device', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!selectedHome) {
    return <EmptyState icon={<House size={28} />} title="No home selected" description="Select or create a home before managing devices." />
  }
  if (loading && devices.length === 0) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Control center</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Devices</h1><p className="mt-1 text-sm text-[var(--tc-muted)]">{devices.length} virtual devices · {devices.filter((d) => d.isOn).length} currently on</p></div>
        <Button onClick={() => setAddOpen(true)} icon={<Plus size={17} />}>Add device</Button>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
          <div className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search devices…" className="pl-10" /></div>
          <Select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}><option value="all">All rooms</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
          <SegmentedControl value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={<PlugZap size={28} />} title={devices.length === 0 ? 'No devices yet' : 'No matching devices'} description={devices.length === 0 ? 'Add a virtual device to a room to start controlling it.' : 'Try adjusting your filters or search term.'} action={devices.length === 0 ? <Button onClick={() => setAddOpen(true)}>Add a device</Button> : undefined} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((d) => (
            <div key={d.id}>
              <DeviceCard device={d} onToggle={(device, on) => void quickToggle(device, on)} onControl={setControlDevice} onDelete={setDeleteDevice} />
              <p className="mt-1.5 pl-1 text-[11px] text-[var(--tc-faint)]">{roomName(d.roomId)}</p>
            </div>
          ))}
        </div>
      )}

      <AddDeviceModal open={addOpen} onClose={() => setAddOpen(false)} rooms={rooms} deviceTypes={types} onSaved={() => { refresh(); void load(true) }} />
      <DeviceControlModal device={controlDevice} open={!!controlDevice} onClose={() => setControlDevice(null)} onSaved={() => { refresh(); void load(true) }} />
      <ConfirmDialog open={!!deleteDevice} title={`Delete ${deleteDevice?.name ?? 'device'}?`} description="This virtual device will be removed from its room." loading={busy} onClose={() => setDeleteDevice(null)} onConfirm={() => void confirmDelete()} />
    </div>
  )
}
