import { useEffect, useState } from 'react'
import { apiClient, errorMessage } from '../../lib/api'
import type { Device, DeviceType, Room } from '../../types'
import { Button } from '../ui/Button'
import { Field, Input, Select } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { useToast } from '../ui/Toast'

export function AddDeviceModal({
  open,
  onClose,
  rooms,
  deviceTypes,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  rooms: Room[]
  deviceTypes: DeviceType[]
  onSaved: () => void
}) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [roomId, setRoomId] = useState<number | ''>('')
  const [deviceKey, setDeviceKey] = useState('')
  const [powerWatts, setPowerWatts] = useState(60)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName('')
      setRoomId(rooms[0]?.id ?? '')
      const first = deviceTypes[0]
      setDeviceKey(first?.deviceKey ?? '')
      setPowerWatts(first?.defaultPowerWatts ?? 60)
    }
  }, [open, rooms, deviceTypes])

  const selectedType = deviceTypes.find((t) => t.deviceKey === deviceKey)

  const submit = async () => {
    if (!roomId) return toast.error('Room required', 'Select a room for this device.')
    if (!deviceKey) return toast.error('Type required', 'Select a device type.')
    if (!name.trim()) return toast.error('Name required', 'Enter a device name.')
    setSaving(true)
    try {
      await apiClient.post<Device>(`/rooms/${roomId}/devices`, {
        deviceKey,
        name: name.trim(),
        powerWatts,
        isOn: false,
        properties: {},
        positionX: 1.2 + Math.random() * 1.2,
        positionY: 0.5,
        positionZ: 1.2 + Math.random() * 1.2,
      })
      toast.success('Device added', `${name.trim()} was added to the room.`)
      onSaved()
      onClose()
    } catch (err) {
      toast.error('Could not add device', errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add device"
      description="Create a new virtual device inside a room. All behavior is simulated."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>Add device</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Device name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Living room ceiling light" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Room">
            <Select value={roomId} onChange={(e) => setRoomId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Select room</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          <Field label="Device type">
            <Select
              value={deviceKey}
              onChange={(e) => {
                const key = e.target.value
                setDeviceKey(key)
                const t = deviceTypes.find((d) => d.deviceKey === key)
                if (t) setPowerWatts(t.defaultPowerWatts)
              }}
            >
              <option value="">Select type</option>
              {deviceTypes.map((t) => (
                <option key={t.deviceKey ?? t.id} value={t.deviceKey ?? ''}>{t.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Power (watts)" hint={selectedType?.description ?? undefined}>
          <Input type="number" min={0} value={powerWatts} onChange={(e) => setPowerWatts(Number(e.target.value))} />
        </Field>
      </div>
    </Modal>
  )
}
