import { useEffect, useState } from 'react'
import { apiClient, errorMessage } from '../../lib/api'
import type { Device } from '../../types'
import { Button } from '../ui/Button'
import { Field, Input } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { Toggle } from '../ui/Toggle'
import { useToast } from '../ui/Toast'
import { DeviceGlyph, getDeviceGlyph } from './DeviceGlyph'

const COLORS = ['#22d3ee', '#a78bfa', '#f97316', '#34d399', '#f43f5e', '#facc15', '#60a5fa', '#ffffff']

export function DeviceControlModal({
  device,
  open,
  onClose,
  onSaved,
}: {
  device: Device | null
  open: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [isOn, setIsOn] = useState(false)
  const [brightness, setBrightness] = useState(80)
  const [color, setColor] = useState('#22d3ee')
  const [targetTemperature, setTargetTemperature] = useState(22)
  const [locked, setLocked] = useState(true)
  const [mode, setMode] = useState('COOL')
  const [value, setValue] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!device) return
    const p = device.properties || {}
    setIsOn(device.isOn)
    setBrightness(typeof p.brightness === 'number' ? p.brightness : 80)
    setColor(typeof p.color === 'string' ? p.color : '#22d3ee')
    setTargetTemperature(typeof p.targetTemperature === 'number' ? p.targetTemperature : 22)
    setLocked(typeof p.locked === 'boolean' ? p.locked : true)
    setMode(typeof p.mode === 'string' ? p.mode : 'COOL')
    setValue(typeof p.value === 'number' ? p.value : 0)
  }, [device])

  if (!device) return null
  const key = device.deviceKey || ''
  const isLight = ['bulb', 'rgb_light', 'dimmer'].includes(key)
  const isClimate = ['ac', 'thermostat', 'heater'].includes(key)
  const isLock = key === 'smart_lock'
  const isSensor = ['temp_sensor', 'humidity_sensor', 'motion_sensor', 'door_sensor', 'energy_meter'].includes(key)
  const glyph = getDeviceGlyph(key)

  const save = async () => {
    setSaving(true)
    try {
      const properties: Record<string, string | number | boolean> = { ...(device.properties as Record<string, string | number | boolean>) }
      if (isLight) {
        properties.brightness = brightness
        properties.color = color
      }
      if (isClimate) {
        properties.targetTemperature = targetTemperature
        properties.mode = mode
      }
      if (isLock) {
        properties.locked = locked
      }
      if (isSensor && typeof value === 'number') {
        properties.value = value
      }
      await apiClient.post(`/devices/${device.id}/control`, { isOn, properties })
      toast.success('Device updated', `${device.name} was updated successfully.`)
      onSaved()
      onClose()
    } catch (err) {
      toast.error('Unable to update device', errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={device.name}
      description={`${glyph.label} • ${device.powerWatts} W • ${device.category}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving}>Save changes</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-bg)]/40 p-4">
          <div className="flex items-center gap-3">
            <DeviceGlyph deviceKey={key} size={22} className="h-12 w-12" />
            <div>
              <p className="text-sm font-semibold text-[var(--tc-text)]">Power</p>
              <p className="text-xs text-[var(--tc-muted)]">{isOn ? 'Device is currently on' : 'Device is currently off'}</p>
            </div>
          </div>
          <Toggle checked={isOn} onChange={setIsOn} label="Power" />
        </div>

        {isLight && (
          <>
            <Field label={`Brightness (${brightness}%)`}>
              <input type="range" min={0} max={100} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-[var(--tc-accent)]" />
            </Field>
            <div>
              <p className="tc-label">Color</p>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="h-9 w-9 rounded-full border-2 transition"
                    style={{ background: c, borderColor: color === c ? 'var(--tc-accent)' : 'var(--tc-border)', boxShadow: color === c ? `0 0 0 3px var(--tc-accent-soft)` : 'none' }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 cursor-pointer rounded-lg border border-[var(--tc-border)] bg-transparent p-1" />
              </div>
            </div>
          </>
        )}

        {isClimate && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target temperature (°C)">
              <div className="flex items-center gap-2">
                <Button variant="ghost" type="button" onClick={() => setTargetTemperature((t) => Math.max(10, t - 1))}>-</Button>
                <Input type="number" value={targetTemperature} onChange={(e) => setTargetTemperature(Number(e.target.value))} />
                <Button variant="ghost" type="button" onClick={() => setTargetTemperature((t) => Math.min(35, t + 1))}>+</Button>
              </div>
            </Field>
            <Field label="Mode">
              <select className="tc-input" value={mode} onChange={(e) => setMode(e.target.value)}>
                {['COOL', 'HEAT', 'AUTO', 'ECO', 'DRY'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
          </div>
        )}

        {isLock && (
          <div className="flex items-center justify-between rounded-2xl border border-[var(--tc-border)] p-4">
            <div>
              <p className="text-sm font-semibold text-[var(--tc-text)]">Door lock</p>
              <p className="text-xs text-[var(--tc-muted)]">{locked ? 'Locked' : 'Unlocked'}</p>
            </div>
            <Toggle checked={locked} onChange={setLocked} label="Lock" />
          </div>
        )}

        {isSensor && (
          <Field label="Simulated value" hint="Sensors are virtual. You can adjust the reported value for testing.">
            <Input type="number" value={value} onChange={(e) => setValue(Number(e.target.value))} />
          </Field>
        )}

        {!isLight && !isClimate && !isLock && !isSensor && (
          <p className="rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-bg)]/40 p-4 text-sm text-[var(--tc-muted)]">
            This device supports power control. Use the toggle above to turn it on or off.
          </p>
        )}
      </div>
    </Modal>
  )
}
