import type { LucideIcon } from 'lucide-react'
import {
  AirVent,
  Blinds,
  Camera,
  DoorOpen,
  Droplets,
  Fan,
  Heater,
  Lamp,
  Lightbulb,
  Lock,
  Monitor,
  Plug,
  Refrigerator,
  Router,
  Sun,
  Thermometer,
  Tv,
  Zap,
} from 'lucide-react'

interface Glyph {
  icon: LucideIcon
  color: string
  label: string
}

const map: Record<string, Glyph> = {
  bulb: { icon: Lightbulb, color: '#fbbf24', label: 'Bulb' },
  rgb_light: { icon: Lamp, color: '#a78bfa', label: 'RGB light' },
  dimmer: { icon: Sun, color: '#f59e0b', label: 'Dimmer' },
  tv: { icon: Tv, color: '#60a5fa', label: 'TV' },
  smart_tv: { icon: Monitor, color: '#38bdf8', label: 'Smart TV' },
  ac: { icon: AirVent, color: '#22d3ee', label: 'AC' },
  thermostat: { icon: Thermometer, color: '#fb7185', label: 'Thermostat' },
  heater: { icon: Heater, color: '#f97316', label: 'Heater' },
  fan: { icon: Fan, color: '#34d399', label: 'Fan' },
  refrigerator: { icon: Refrigerator, color: '#93c5fd', label: 'Fridge' },
  temp_sensor: { icon: Thermometer, color: '#fb923c', label: 'Temp sensor' },
  humidity_sensor: { icon: Droplets, color: '#38bdf8', label: 'Humidity sensor' },
  motion_sensor: { icon: Router, color: '#a3e635', label: 'Motion sensor' },
  door_sensor: { icon: DoorOpen, color: '#fbbf24', label: 'Door sensor' },
  smart_lock: { icon: Lock, color: '#c084fc', label: 'Smart lock' },
  smart_plug: { icon: Plug, color: '#34d399', label: 'Smart plug' },
  energy_meter: { icon: Zap, color: '#facc15', label: 'Energy meter' },
  camera: { icon: Camera, color: '#94a3b8', label: 'Camera' },
  computer: { icon: Monitor, color: '#818cf8', label: 'Computer' },
  blinds: { icon: Blinds, color: '#cbd5e1', label: 'Blinds' },
}

export function getDeviceGlyph(deviceKey: string | null | undefined): Glyph {
  if (deviceKey && map[deviceKey]) return map[deviceKey]
  return { icon: Zap, color: '#22d3ee', label: 'Device' }
}

export function DeviceGlyph({ deviceKey, size = 20, className = '' }: { deviceKey: string | null | undefined; size?: number; className?: string }) {
  const g = getDeviceGlyph(deviceKey)
  const Icon = g.icon
  return (
    <span
      className={`inline-flex items-center justify-center rounded-2xl ${className}`}
      style={{ color: g.color, background: `color-mix(in srgb, ${g.color} 14%, transparent)` }}
    >
      <Icon size={size} />
    </span>
  )
}
