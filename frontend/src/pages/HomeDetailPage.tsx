import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Box, Boxes, Cuboid, Droplets, House, MapPin, Pencil, Plus, Ruler, Thermometer, Trash2 } from 'lucide-react'
import HouseScene, { type HouseSceneProps } from '../components/3d/HouseScene'
import { apiClient, errorMessage } from '../lib/api'
import { usePolling } from '../hooks/usePolling'
import { useApp } from '../context/AppContext'
import type { Device, Room, RoomType } from '../types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Field, Input, Select } from '../components/ui/Field'
import { Modal } from '../components/ui/Modal'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import { DeviceControlModal } from '../components/devices/DeviceControlModal'

type Tab = 'twin' | 'rooms'

const roomTypes: RoomType[] = ['LIVING_ROOM', 'BEDROOM', 'KITCHEN', 'BATHROOM', 'OFFICE', 'OUTDOOR', 'HALLWAY', 'OTHER']

export function HomeDetailPage() {
  const { homeId: rawId } = useParams()
  const homeId = Number(rawId)
  const { homes, selectedHomeId, setSelectedHomeId, refresh } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('twin')
  const [rooms, setRooms] = useState<Room[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null)
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null)
  const [viewMode, setViewMode] = useState<'overview' | 'room'>('overview')
  const [controlDevice, setControlDevice] = useState<Device | null>(null)
  const [roomModal, setRoomModal] = useState(false)
  const [editingRoom, setEditingRoom] = useState<Room | null>(null)
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', roomType: 'LIVING_ROOM' as RoomType, width: '5', depth: '4', positionX: '0', positionZ: '0', temperature: '22', humidity: '45' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [envRoom, setEnvRoom] = useState<Room | null>(null)
  const [env, setEnv] = useState({ temperature: '22', humidity: '45', lux: '300', motion: false, occupied: false, doorOpen: false })

  const home = homes.find((h) => h.id === homeId) ?? null

  useEffect(() => {
    if (Number.isFinite(homeId) && homeId > 0 && selectedHomeId !== homeId) setSelectedHomeId(homeId)
  }, [homeId, selectedHomeId, setSelectedHomeId])

  const load = useCallback(async (silent = false) => {
    if (!Number.isFinite(homeId) || homeId <= 0) return
    if (!silent) setLoading(true)
    try {
      const [r, d] = await Promise.all([
        apiClient.get<Room[]>(`/homes/${homeId}/rooms`),
        apiClient.get<Device[]>(`/homes/${homeId}/devices`),
      ])
      setRooms(r)
      setDevices(d)
      setSelectedRoomId((cur) => (cur && r.some((x) => x.id === cur) ? cur : r[0]?.id ?? null))
      setSelectedDeviceId((cur) => (cur && d.some((x) => x.id === cur) ? cur : null))
    } catch (err) {
      if (!silent) toast.error('Could not load home', errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [homeId, toast])

  usePolling(() => load(true), 5000, !!homeId)

  const openRoom = (room: Room | null) => {
    setEditingRoom(room)
    setForm(room ? {
      name: room.name, roomType: (roomTypes.includes(room.roomType as RoomType) ? room.roomType : 'OTHER') as RoomType,
      width: String(room.width), depth: String(room.depth), positionX: String(room.positionX), positionZ: String(room.positionZ),
      temperature: String(room.state?.temperature ?? room.initialTemperature), humidity: String(room.state?.humidity ?? room.initialHumidity),
    } : { name: '', roomType: 'LIVING_ROOM', width: '5', depth: '4', positionX: '0', positionZ: '0', temperature: '22', humidity: '45' })
    setErrors({})
    setRoomModal(true)
  }

  const saveRoom = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (form.name.trim().length < 2) next.name = 'Enter a room name.'
    const nums = [form.width, form.depth, form.positionX, form.positionZ].map(Number)
    if (nums.some((n) => !Number.isFinite(n))) next.size = 'Dimensions and positions must be numbers.'
    else if (nums[0] <= 0 || nums[1] <= 0) next.size = 'Width and depth must be positive.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      const payload = {
        name: form.name.trim(), roomType: form.roomType,
        width: Number(form.width), depth: Number(form.depth), positionX: Number(form.positionX), positionZ: Number(form.positionZ),
        temperature: Number(form.temperature), humidity: Number(form.humidity),
      }
      if (editingRoom) await apiClient.put(`/rooms/${editingRoom.id}`, payload)
      else await apiClient.post(`/homes/${homeId}/rooms`, payload)
      toast.success(editingRoom ? 'Room updated' : 'Room added', `${form.name.trim()} saved.`)
      refresh()
      await load()
      setRoomModal(false)
    } catch (err) {
      toast.error('Unable to save room', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const deleteRoom = async () => {
    if (!deletingRoom) return
    setBusy(true)
    try {
      await apiClient.delete(`/rooms/${deletingRoom.id}`)
      toast.success('Room deleted', `${deletingRoom.name} was removed.`)
      refresh()
      await load()
      setDeletingRoom(null)
    } catch (err) {
      toast.error('Unable to delete room', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const openEnv = (room: Room) => {
    setEnvRoom(room)
    setEnv({
      temperature: String(room.state?.temperature ?? 22),
      humidity: String(room.state?.humidity ?? 45),
      lux: String(room.state?.lux ?? 300),
      motion: !!room.state?.motion,
      occupied: !!room.state?.occupied,
      doorOpen: !!room.state?.doorOpen,
    })
  }

  const saveEnv = async () => {
    if (!envRoom) return
    setBusy(true)
    try {
      await apiClient.put(`/rooms/${envRoom.id}/environment`, {
        temperature: Number(env.temperature), humidity: Number(env.humidity), lux: Number(env.lux),
        motion: env.motion, occupied: env.occupied, doorOpen: env.doorOpen,
      })
      toast.success('Environment updated', `${envRoom.name} sensors were updated.`)
      refresh()
      await load()
      setEnvRoom(null)
    } catch (err) {
      toast.error('Unable to update environment', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const sceneProps: HouseSceneProps = {
    rooms, devices, selectedRoomId, selectedDeviceId, viewMode,
    onSelectRoom: (id) => { setSelectedRoomId(id); if (id) setViewMode('room') },
    onSelectDevice: setSelectedDeviceId,
    onRequestDeviceControl: (id) => {
      const d = devices.find((x) => x.id === id)
      if (d) setControlDevice(d)
    },
  }

  if (!Number.isFinite(homeId) || homeId <= 0) return <EmptyState icon={<House size={26} />} title="Invalid home" description="This home link is not valid." />
  if (!home && !loading) return <EmptyState icon={<House size={26} />} title="Home not found" description="This home may have been deleted." />
  if (loading && rooms.length === 0) return <PageSkeleton />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Digital twin</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">{home?.name ?? 'Home'}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-[var(--tc-muted)]"><MapPin size={14} />{home?.address || 'No address set'} <span className="text-[var(--tc-faint)]">•</span> {rooms.length} rooms · {devices.length} devices</p>
        </div>
        <SegmentedControl value={tab} onChange={setTab} options={[{ value: 'twin', label: '3D Twin' }, { value: 'rooms', label: 'Rooms' }]} />
      </div>

      {tab === 'twin' ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tc-border)] px-5 py-4">
              <div><h2 className="text-base font-semibold text-[var(--tc-text)]">Interactive house model</h2><p className="text-xs text-[var(--tc-muted)]">Click rooms and devices to inspect them. Double-click a device to control it.</p></div>
              <SegmentedControl value={viewMode} onChange={setViewMode} options={[{ value: 'overview', label: 'Overview' }, { value: 'room', label: 'Room view' }]} />
            </div>
            <div className="h-[420px] w-full bg-[var(--tc-bg-2)] sm:h-[560px]">
              <HouseScene {...sceneProps} dark={document.documentElement.classList.contains('dark')} />
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--tc-border)] px-5 py-3 text-xs text-[var(--tc-muted)]">
              <Badge tone="warning">Virtual devices</Badge><span>Everything in this scene is simulated — no physical hardware is connected.</span>
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-[var(--tc-text)]">Rooms</h3>
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {rooms.length === 0 && <p className="text-xs text-[var(--tc-muted)]">No rooms yet.</p>}
                {rooms.map((r) => (
                  <button key={r.id} onClick={() => { setSelectedRoomId(r.id); setViewMode('room') }} className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${selectedRoomId === r.id ? 'border-[var(--tc-accent)] bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]' : 'border-[var(--tc-border)] text-[var(--tc-text)] hover:border-[var(--tc-accent)]'}`}>
                    <span className="truncate">{r.name}</span><span className="text-xs text-[var(--tc-muted)]">{r.deviceCount}</span>
                  </button>
                ))}
              </div>
            </Card>
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-[var(--tc-text)]">Selected devices</h3>
              <div className="mt-3 space-y-2">
                {devices.filter((d) => !selectedRoomId || d.roomId === selectedRoomId).slice(0, 8).map((d) => (
                  <button key={d.id} onClick={() => setControlDevice(d)} className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${selectedDeviceId === d.id ? 'border-[var(--tc-accent)] text-[var(--tc-accent)]' : 'border-[var(--tc-border)] text-[var(--tc-text)] hover:border-[var(--tc-accent)]'}`}>
                    <span className="truncate">{d.name}</span><Badge tone={d.isOn ? 'success' : 'muted'}>{d.isOn ? 'On' : 'Off'}</Badge>
                  </button>
                ))}
                {devices.length === 0 && <p className="text-xs text-[var(--tc-muted)]">No devices yet.</p>}
              </div>
            </Card>
            <div className="rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-accent-soft)]/40 p-4 text-xs leading-relaxed text-[var(--tc-muted)]">
              <p className="font-semibold text-[var(--tc-text)]">How it works</p>
              <p className="mt-1">Room dimensions and device positions come from your saved layout. Temperature, color and brightness update from virtual device state.</p>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-4 flex justify-end"><Button onClick={() => openRoom(null)} icon={<Plus size={16} />}>Add room</Button></div>
          {rooms.length === 0 ? (
            <EmptyState icon={<Cuboid size={28} />} title="No rooms yet" description="Add rooms to build your virtual floor plan and place devices inside them." action={<Button onClick={() => openRoom(null)}>Add a room</Button>} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {rooms.map((r, i) => (
                <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: i * 0.03 }}>
                  <Card className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--tc-accent-soft)] text-[var(--tc-accent)]"><Box size={20} /></div>
                        <div><h3 className="text-sm font-semibold text-[var(--tc-text)]">{r.name}</h3><p className="text-xs text-[var(--tc-muted)]">{r.roomType.split('_').join(' ')}</p></div>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => openRoom(r)} className="rounded-lg p-2 text-[var(--tc-muted)] hover:text-[var(--tc-accent)]" title="Edit room"><Pencil size={14} /></button>
                        <button onClick={() => setDeletingRoom(r)} className="rounded-lg p-2 text-[var(--tc-muted)] hover:text-[var(--tc-danger)]" title="Delete room"><Trash2 size={14} /></button>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[var(--tc-border)] p-3"><p className="flex items-center gap-1 text-xs text-[var(--tc-muted)]"><Thermometer size={13} />Temperature</p><p className="mt-1 text-lg font-bold tc-number text-[var(--tc-text)]">{r.state?.temperature?.toFixed(1) ?? '—'}°C</p></div>
                      <div className="rounded-xl border border-[var(--tc-border)] p-3"><p className="flex items-center gap-1 text-xs text-[var(--tc-muted)]"><Droplets size={13} />Humidity</p><p className="mt-1 text-lg font-bold tc-number text-[var(--tc-text)]">{r.state?.humidity?.toFixed(0) ?? '—'}%</p></div>
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--tc-muted)]"><Ruler size={13} />{r.width} × {r.depth} m <span className="mx-1 text-[var(--tc-faint)]">•</span> {r.deviceCount} devices</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge tone={r.state?.occupied ? 'success' : 'muted'}>{r.state?.occupied ? 'Occupied' : 'Empty'}</Badge>
                      <Badge tone={r.state?.motion ? 'warning' : 'muted'}>{r.state?.motion ? 'Motion' : 'Still'}</Badge>
                      <Badge tone={r.state?.doorOpen ? 'danger' : 'muted'}>{r.state?.doorOpen ? 'Door open' : 'Door closed'}</Badge>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <Button size="sm" variant="ghost" className="flex-1" onClick={() => openEnv(r)}>Environment</Button>
                      <Button size="sm" variant="ghost" className="flex-1" onClick={() => { setSelectedRoomId(r.id); setViewMode('room'); setTab('twin') }}><Boxes size={14} /> 3D view</Button>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={roomModal} onClose={() => setRoomModal(false)} title={editingRoom ? 'Edit room' : 'Add room'} description="Dimensions and positions define this room in the 3D twin."
        footer={<><Button variant="ghost" onClick={() => setRoomModal(false)}>Cancel</Button><Button onClick={saveRoom} loading={busy}>{editingRoom ? 'Save changes' : 'Add room'}</Button></>}>
        <form onSubmit={saveRoom} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Room name" error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Living room" /></Field>
            <Field label="Type"><Select value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value as RoomType })}>{roomTypes.map((t) => <option key={t} value={t}>{t.split('_').join(' ')}</option>)}</Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(['width', 'depth', 'positionX', 'positionZ'] as const).map((k) => (
              <Field key={k} label={k === 'positionX' ? 'Position X' : k === 'positionZ' ? 'Position Z' : k}>
                <Input type="number" step="0.1" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </Field>
            ))}
          </div>
          {errors.size && <p className="text-xs text-[var(--tc-danger)]">{errors.size}</p>}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Initial temperature"><Input type="number" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} /></Field>
            <Field label="Initial humidity"><Input type="number" value={form.humidity} onChange={(e) => setForm({ ...form, humidity: e.target.value })} /></Field>
          </div>
          <button type="submit" className="hidden" />
        </form>
      </Modal>

      <Modal open={!!envRoom} onClose={() => setEnvRoom(null)} title={`${envRoom?.name ?? ''} environment`} description="Manually adjust simulated sensor values."
        footer={<><Button variant="ghost" onClick={() => setEnvRoom(null)}>Cancel</Button><Button onClick={saveEnv} loading={busy}>Save values</Button></>}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Temperature (°C)"><Input type="number" step="0.1" value={env.temperature} onChange={(e) => setEnv({ ...env, temperature: e.target.value })} /></Field>
          <Field label="Humidity (%)"><Input type="number" value={env.humidity} onChange={(e) => setEnv({ ...env, humidity: e.target.value })} /></Field>
          <Field label="Light (lux)"><Input type="number" value={env.lux} onChange={(e) => setEnv({ ...env, lux: e.target.value })} /></Field>
        </div>
        <div className="mt-5 space-y-3">
          {(['motion', 'occupied', 'doorOpen'] as const).map((k) => (
            <label key={k} className="flex items-center justify-between rounded-xl border border-[var(--tc-border)] px-4 py-3 text-sm text-[var(--tc-text)]">
              {k === 'doorOpen' ? 'Door open' : k.charAt(0).toUpperCase() + k.slice(1)}
              <input type="checkbox" checked={env[k]} onChange={(e) => setEnv({ ...env, [k]: e.target.checked })} className="h-4 w-4 accent-[var(--tc-accent)]" />
            </label>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-[var(--tc-muted)]"><Boxes size={13} /> Changes are simulated and stored in the database.</p>
      </Modal>

      <DeviceControlModal device={controlDevice} open={!!controlDevice} onClose={() => setControlDevice(null)} onSaved={() => { refresh(); void load(true) }} />
      <ConfirmDialog open={!!deletingRoom} title={`Delete ${deletingRoom?.name ?? 'room'}?`} description="Devices in this room will be removed as well." loading={busy} onClose={() => setDeletingRoom(null)} onConfirm={() => void deleteRoom()} />
    </div>
  )
}
