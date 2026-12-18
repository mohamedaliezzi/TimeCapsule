import { motion } from 'framer-motion'
import { Settings2, Trash2 } from 'lucide-react'
import type { Device } from '../../types'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'
import { Toggle } from '../ui/Toggle'
import { DeviceGlyph } from './DeviceGlyph'

interface Props {
  device: Device
  onToggle: (device: Device, on: boolean) => void
  onControl: (device: Device) => void
  onDelete?: (device: Device) => void
}

function formatProp(device: Device): string {
  const p = device.properties || {}
  if (device.deviceKey === 'ac' || device.deviceKey === 'thermostat' || device.deviceKey === 'heater') {
    const t = p.targetTemperature
    if (typeof t === 'number') return `${t}° target`
  }
  if (device.deviceKey === 'rgb_light' || device.deviceKey === 'dimmer' || device.deviceKey === 'bulb') {
    const b = p.brightness
    if (typeof b === 'number') return `${b}% brightness`
  }
  if (device.deviceKey === 'smart_lock') return p.locked ? 'Locked' : 'Unlocked'
  if (typeof p.value === 'number') return `Value ${p.value}`
  return device.category
}

export function DeviceCard({ device, onToggle, onControl, onDelete }: Props) {
  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <DeviceGlyph deviceKey={device.deviceKey} size={20} className="h-11 w-11 flex-none" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-[var(--tc-text)]">{device.name}</h3>
                <Badge tone={device.isOn ? 'success' : 'muted'}>{device.isOn ? 'On' : 'Off'}</Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--tc-muted)]">{formatProp(device)}</p>
            </div>
          </div>
          <Toggle checked={device.isOn} onChange={(v) => onToggle(device, v)} label={`Toggle ${device.name}`} />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--tc-border)] pt-3">
          <div className="text-xs text-[var(--tc-muted)]">
            <span className="tc-number text-[var(--tc-text)]">{device.powerWatts}</span> W
            <span className="mx-2 text-[var(--tc-faint)]">•</span>
            <span className="tc-number">{device.energyTodayKwh.toFixed(3)}</span> kWh today
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onControl(device)}
              className="rounded-lg p-2 text-[var(--tc-muted)] hover:bg-[var(--tc-accent-soft)] hover:text-[var(--tc-accent)]"
              aria-label={`Control ${device.name}`}
              title="Control"
            >
              <Settings2 size={16} />
            </button>
            {onDelete && (
              <button
                onClick={() => onDelete(device)}
                className="rounded-lg p-2 text-[var(--tc-muted)] hover:bg-[rgba(251,113,133,.12)] hover:text-[var(--tc-danger)]"
                aria-label={`Delete ${device.name}`}
                title="Delete"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  )
}
