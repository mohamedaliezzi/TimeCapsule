import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import type { Group, Mesh } from 'three'
import type { Device } from '../../types'
import { boolProp, colorFromProp, numProp, safeName } from './utils'

interface DeviceMeshesProps {
  devices: Device[]
  selectedDeviceId: number | null
  onSelectDevice: (id: number | null) => void
  onRequestDeviceControl?: (id: number) => void
  roomCenter: { x: number; z: number }
  getDevicePos: (device: Device) => { x: number; y: number; z: number }
  dark: boolean
}

export function DeviceMeshes({ devices, selectedDeviceId, onSelectDevice, onRequestDeviceControl, roomCenter, getDevicePos, dark }: DeviceMeshesProps) {
  // Budget real lights to max 10: prefer selected/active lights first.
  const lightBudgetIds = useMemo(() => {
    const candidates = devices
      .filter((d) => isLightDevice(d) && d.isOn)
      .sort((a, b) => (a.id === selectedDeviceId ? -1 : b.id === selectedDeviceId ? 1 : a.id - b.id))
      .slice(0, 10)
      .map((d) => d.id)
    return new Set(candidates)
  }, [devices, selectedDeviceId])

  return (
    <group>
      {devices.map((device) => (
        <DeviceNode
          key={device.id}
          device={device}
          position={getDevicePos(device)}
          selected={device.id === selectedDeviceId}
          onSelect={onSelectDevice}
          onRequestControl={onRequestDeviceControl}
          canEmitLight={lightBudgetIds.has(device.id)}
          dark={dark}
          roomCenter={roomCenter}
        />
      ))}
    </group>
  )
}

function isLightDevice(device: Device): boolean {
  const key = (device.deviceKey || '').toLowerCase()
  return key.includes('bulb') || key.includes('light') || key.includes('lamp') || key.includes('dimmer')
}

function DeviceNode({
  device,
  position,
  selected,
  onSelect,
  onRequestControl,
  canEmitLight,
  dark,
  roomCenter,
}: {
  device: Device
  position: { x: number; y: number; z: number }
  selected: boolean
  onSelect: (id: number | null) => void
  onRequestControl?: (id: number) => void
  canEmitLight: boolean
  dark: boolean
  roomCenter: { x: number; z: number }
}) {
  const [hovered, setHovered] = useState(false)
  const key = (device.deviceKey || '').toLowerCase()

  const handleOver = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered(true) }
  const handleOut = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered(false) }
  const handleClick = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(device.id) }
  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onSelect(device.id)
    onRequestControl?.(device.id)
  }

  const common = {
    onPointerOver: handleOver,
    onPointerOut: handleOut,
    onClick: handleClick,
    onDoubleClick: handleDoubleClick,
  }

  return (
    <group position={[position.x, position.y, position.z]}>
      <DeviceVisual device={device} deviceKey={key} selected={selected} hovered={hovered} canEmitLight={canEmitLight} dark={dark} roomCenter={roomCenter} common={common} />
      {(hovered || selected) && (
        <Html position={[0, 0.55, 0]} center distanceFactor={14} style={{ pointerEvents: 'none' }}>
          <div
            style={{
              padding: '6px 10px',
              borderRadius: 10,
              background: dark ? 'rgba(8,13,24,0.92)' : 'rgba(255,255,255,0.95)',
              border: `1px solid ${selected ? '#22d3ee' : 'rgba(148,163,184,0.35)'}`,
              color: dark ? '#e6edf8' : '#1f2937',
              fontSize: 11,
              lineHeight: 1.25,
              boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
              whiteSpace: 'nowrap',
            }}
          >
            <div style={{ fontWeight: 700 }}>{safeName(device.name, device.deviceTypeName)}</div>
            <div style={{ opacity: 0.8, marginTop: 2 }}>
              {device.isOn ? 'On' : 'Off'}
              {formatStateHint(device)}
            </div>
          </div>
        </Html>
      )}
      {selected && (
        <mesh position={[0, -position.y + 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.28, 32]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  )
}

function formatStateHint(device: Device): string {
  const p = device.properties || {}
  const brightness = numProp(p.brightness, NaN)
  const temp = numProp(p.targetTemperature, NaN)
  const color = typeof p.color === 'string' ? p.color : null
  const bits: string[] = []
  if (Number.isFinite(brightness)) bits.push(` · ${Math.round(brightness)}%`)
  if (Number.isFinite(temp)) bits.push(` · ${temp}°C`)
  if (color) bits.push(` · ${color}`)
  return bits.join('')
}

type CommonHandlers = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => void
  onPointerOut: (e: ThreeEvent<PointerEvent>) => void
  onClick: (e: ThreeEvent<MouseEvent>) => void
  onDoubleClick: (e: ThreeEvent<MouseEvent>) => void
}

function DeviceVisual({
  device,
  deviceKey,
  selected,
  hovered,
  canEmitLight,
  dark,
  common,
}: {
  device: Device
  deviceKey: string
  selected: boolean
  hovered: boolean
  canEmitLight: boolean
  dark: boolean
  roomCenter: { x: number; z: number }
  common: CommonHandlers
}) {
  const p = device.properties || {}
  const on = !!device.isOn
  const glow = on ? 1 : 0
  const accent = selected ? '#22d3ee' : hovered ? '#7dd3fc' : '#94a3b8'
  const baseMat = dark ? '#475569' : '#94a3b8'

  if (deviceKey.includes('bulb') || (deviceKey.includes('light') && !deviceKey.includes('rgb'))) {
    const brightness = Math.max(0.15, Math.min(1, numProp(p.brightness, 80) / 100))
    const color = colorFromProp(p.color, '#ffd88a')
    const intensity = on ? 1.8 * brightness : 0
    return (
      <group {...common}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 0.08, 14]} />
          <meshStandardMaterial color={baseMat} metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.08, 0]} castShadow>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={on ? 2.2 * brightness : 0.05} roughness={0.25} metalness={0.1} />
        </mesh>
        {canEmitLight && on && <pointLight position={[0, -0.2, 0]} intensity={intensity} distance={6} decay={2} color={color} castShadow={false} />}
        <Halo active={on} color={color} scale={0.24} />
      </group>
    )
  }

  if (deviceKey.includes('rgb')) {
    const color = colorFromProp(p.color, '#a78bfa')
    const brightness = Math.max(0.15, Math.min(1, numProp(p.brightness, 90) / 100))
    return (
      <group {...common}>
        <mesh castShadow>
          <torusGeometry args={[0.16, 0.03, 12, 28]} />
          <meshStandardMaterial color={baseMat} metalness={0.6} roughness={0.25} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={on ? 2.4 * brightness : 0.05} />
        </mesh>
        {canEmitLight && on && <pointLight intensity={1.6 * brightness} distance={5} decay={2} color={color} />}
      </group>
    )
  }

  if (deviceKey.includes('dimmer')) {
    const brightness = Math.max(0.05, Math.min(1, numProp(p.brightness, 40) / 100))
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.18, 0.26, 0.05]} />
          <meshStandardMaterial color={dark ? '#1f2937' : '#e5e7eb'} roughness={0.5} metalness={0.1} />
        </mesh>
        <mesh position={[0, -0.02, 0.03]}>
          <boxGeometry args={[0.03, 0.14, 0.01]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.3 + brightness * glow} />
        </mesh>
        <mesh position={[0, -0.08 + brightness * 0.14, 0.035]}>
          <boxGeometry args={[0.08, 0.02, 0.01]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      </group>
    )
  }

  if (deviceKey.includes('tv') || deviceKey.includes('smart_tv')) {
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.9, 0.55, 0.05]} />
          <meshStandardMaterial color="#111827" metalness={0.4} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[0.82, 0.47]} />
          <meshStandardMaterial color={on ? '#1d4ed8' : '#020617'} emissive={on ? '#60a5fa' : '#000000'} emissiveIntensity={on ? 1.4 : 0} />
        </mesh>
        <mesh position={[0, -0.34, -0.02]} castShadow>
          <boxGeometry args={[0.22, 0.05, 0.16]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
      </group>
    )
  }

  if (deviceKey.includes('ac') || deviceKey.includes('thermostat')) {
    const target = numProp(p.targetTemperature, 22)
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.62, 0.24, 0.18]} />
          <meshStandardMaterial color={dark ? '#e5e7eb' : '#f8fafc'} roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh position={[0, -0.05, 0.095]}>
          <boxGeometry args={[0.54, 0.03, 0.01]} />
          <meshStandardMaterial color={on ? '#67e8f9' : '#94a3b8'} emissive={on ? '#67e8f9' : '#000'} emissiveIntensity={on ? 0.9 : 0} />
        </mesh>
        <FanBlades active={on} position={[0.18, 0.0, 0.1]} />
        <Html position={[0, 0.02, 0.11]} center distanceFactor={12} style={{ pointerEvents: 'none' }}>
          <div style={{ fontSize: 9, fontWeight: 800, color: on ? '#0891b2' : '#64748b', background: dark ? 'rgba(2,6,23,0.7)' : 'rgba(255,255,255,0.85)', padding: '1px 4px', borderRadius: 4 }}>
            {target}°C
          </div>
        </Html>
      </group>
    )
  }

  if (deviceKey.includes('heater')) {
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.5, 0.45, 0.12]} />
          <meshStandardMaterial color={dark ? '#64748b' : '#d4d4d8'} roughness={0.5} />
        </mesh>
        {Array.from({ length: 4 }).map((_, i) => (
          <mesh key={i} position={[-0.15 + i * 0.1, 0, 0.07]}>
            <boxGeometry args={[0.04, 0.32, 0.01]} />
            <meshStandardMaterial color={on ? '#fb923c' : '#94a3b8'} emissive={on ? '#f97316' : '#000'} emissiveIntensity={on ? 1.8 : 0} />
          </mesh>
        ))}
      </group>
    )
  }

  if (deviceKey.includes('fan')) {
    return (
      <group {...common}>
        <mesh castShadow>
          <cylinderGeometry args={[0.06, 0.08, 0.12, 12]} />
          <meshStandardMaterial color={baseMat} metalness={0.4} roughness={0.35} />
        </mesh>
        <FanBlades active={on} position={[0, -0.08, 0]} scale={1.2} />
      </group>
    )
  }

  if (deviceKey.includes('camera')) {
    return (
      <group {...common}>
        <mesh castShadow rotation={[0, -0.5, 0]}>
          <boxGeometry args={[0.16, 0.12, 0.22]} />
          <meshStandardMaterial color={dark ? '#e2e8f0' : '#f8fafc'} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 0.08, 14]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.2} />
        </mesh>
        <mesh position={[0.05, 0.04, 0.08]}>
          <sphereGeometry args={[0.015, 10, 10]} />
          <meshStandardMaterial color={on ? '#ef4444' : '#475569'} emissive={on ? '#ef4444' : '#000'} emissiveIntensity={on ? 2 : 0} />
        </mesh>
        {on && (
          <mesh position={[0, -0.15, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.35, 0.7, 20, 1, true]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.08} side={2} />
          </mesh>
        )}
      </group>
    )
  }

  if (deviceKey.includes('lock')) {
    const locked = on || boolProp(p.locked, true)
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.24, 0.08]} />
          <meshStandardMaterial color={dark ? '#94a3b8' : '#cbd5e1'} metalness={0.6} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.02, 0.05]}>
          <boxGeometry args={[0.1, 0.04, 0.02]} />
          <meshStandardMaterial color={locked ? '#10b981' : '#f59e0b'} emissive={locked ? '#10b981' : '#f59e0b'} emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[locked ? 0 : 0.03, -0.05, 0.05]}>
          <boxGeometry args={[0.03, 0.08, 0.02]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.2} />
        </mesh>
      </group>
    )
  }

  if (deviceKey.includes('door')) {
    const open = boolProp(p.open, on)
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.2, 0.28, 0.06]} />
          <meshStandardMaterial color={dark ? '#94a3b8' : '#e2e8f0'} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.16, 0.24, 0.01]} />
          <meshStandardMaterial color={open ? '#fb7185' : '#22c55e'} emissive={open ? '#fb7185' : '#22c55e'} emissiveIntensity={0.7} />
        </mesh>
      </group>
    )
  }

  if (deviceKey.includes('motion') || deviceKey.includes('sensor') || deviceKey.includes('temp') || deviceKey.includes('humidity') || deviceKey.includes('smoke')) {
    return <SensorNode device={device} deviceKey={deviceKey} on={on} selected={selected} hovered={hovered} common={common} dark={dark} />
  }

  if (deviceKey.includes('speaker')) {
    return (
      <group {...common}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.28, 18]} />
          <meshStandardMaterial color={dark ? '#334155' : '#475569'} roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.04, 0.11]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.06, 0.015, 10, 20]} />
          <meshStandardMaterial color={on ? '#22d3ee' : '#64748b'} emissive={on ? '#22d3ee' : '#000'} emissiveIntensity={on ? 1.2 : 0} />
        </mesh>
      </group>
    )
  }

  if (deviceKey.includes('refrigerator') || deviceKey.includes('fridge')) {
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.9, 0.42]} />
          <meshStandardMaterial color={dark ? '#d1d5db' : '#f8fafc'} metalness={0.25} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.08, 0.215]}>
          <boxGeometry args={[0.38, 0.01, 0.01]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
        <mesh position={[0.17, 0.18, 0.22]}>
          <boxGeometry args={[0.02, 0.22, 0.02]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
        <Indicator on={on} position={[0.14, 0.38, 0.22]} />
      </group>
    )
  }

  if (deviceKey.includes('blind') || deviceKey.includes('curtain')) {
    const open = boolProp(p.open, on)
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.8, 0.06, 0.06]} />
          <meshStandardMaterial color={baseMat} />
        </mesh>
        <mesh position={[0, open ? -0.15 : -0.45, 0]} castShadow>
          <boxGeometry args={[0.76, open ? 0.2 : 0.8, 0.02]} />
          <meshStandardMaterial color={dark ? '#cbd5e1' : '#e2e8f0'} roughness={0.85} />
        </mesh>
      </group>
    )
  }

  if (deviceKey.includes('plug') || deviceKey.includes('energy') || deviceKey.includes('meter')) {
    return (
      <group {...common}>
        <mesh castShadow>
          <boxGeometry args={[0.18, 0.18, 0.08]} />
          <meshStandardMaterial color={dark ? '#f8fafc' : '#ffffff'} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <boxGeometry args={[0.12, 0.08, 0.01]} />
          <meshStandardMaterial color={on ? '#052e2b' : '#1e293b'} emissive={on ? '#22c55e' : '#000'} emissiveIntensity={on ? 0.35 : 0} />
        </mesh>
        <Indicator on={on} position={[0.05, -0.05, 0.05]} />
      </group>
    )
  }

  if (deviceKey.includes('computer') || deviceKey.includes('pc')) {
    return (
      <group {...common}>
        <mesh castShadow position={[0, 0.1, 0]}>
          <boxGeometry args={[0.45, 0.3, 0.04]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[0, 0.1, 0.025]}>
          <planeGeometry args={[0.4, 0.25]} />
          <meshStandardMaterial color={on ? '#0f766e' : '#020617'} emissive={on ? '#2dd4bf' : '#000'} emissiveIntensity={on ? 1.0 : 0} />
        </mesh>
        <mesh position={[0, -0.08, -0.02]} castShadow>
          <boxGeometry args={[0.18, 0.03, 0.14]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
      </group>
    )
  }

  // Generic device
  return (
    <group {...common}>
      <mesh castShadow>
        <boxGeometry args={[0.28, 0.2, 0.2]} />
        <meshStandardMaterial color={dark ? '#64748b' : '#cbd5e1'} roughness={0.5} metalness={0.15} />
      </mesh>
      <Indicator on={on} position={[0.08, 0.05, 0.11]} />
    </group>
  )
}

function Indicator({ on, position }: { on: boolean; position: [number, number, number] }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.018, 10, 10]} />
      <meshStandardMaterial color={on ? '#22c55e' : '#64748b'} emissive={on ? '#22c55e' : '#000000'} emissiveIntensity={on ? 1.8 : 0} />
    </mesh>
  )
}

function Halo({ active, color, scale = 0.2 }: { active: boolean; color: string; scale?: number }) {
  if (!active) return null
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
      <ringGeometry args={[scale * 0.4, scale, 24]} />
      <meshBasicMaterial color={color} transparent opacity={0.18} />
    </mesh>
  )
}

function FanBlades({ active, position = [0, 0, 0], scale = 1 }: { active: boolean; position?: [number, number, number]; scale?: number }) {
  const ref = useRef<Group>(null)
  useFrame((_, delta) => {
    if (ref.current && active) ref.current.rotation.z += delta * 6
  })
  return (
    <group ref={ref} position={position} scale={scale}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, (i * Math.PI * 2) / 3]}>
          <boxGeometry args={[0.22, 0.015, 0.05]} />
          <meshStandardMaterial color={active ? '#93c5fd' : '#94a3b8'} metalness={0.2} roughness={0.5} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.02, 10]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
    </group>
  )
}

function SensorNode({
  device,
  deviceKey,
  on,
  common,
  dark,
}: {
  device: Device
  deviceKey: string
  on: boolean
  selected: boolean
  hovered: boolean
  common: CommonHandlers
  dark: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  const p = device.properties || {}
  const isMotion = deviceKey.includes('motion')
  const isDoor = deviceKey.includes('door')
  const isSmoke = deviceKey.includes('smoke')
  const active = on || boolProp(p.motion, false) || boolProp(p.open, false) || boolProp(p.smoke, false)
  const color = isSmoke ? '#f97316' : isDoor ? '#f43f5e' : isMotion ? '#22d3ee' : '#a78bfa'

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const t = clock.getElapsedTime()
      const pulse = active ? 0.85 + Math.sin(t * 3) * 0.25 : 0.7
      ringRef.current.scale.setScalar(pulse)
      const mat = ringRef.current.material as { opacity?: number }
      if (typeof mat.opacity === 'number') mat.opacity = active ? 0.25 + (Math.sin(t * 3) * 0.5 + 0.5) * 0.25 : 0.08
    }
  })

  const readout = getSensorReadout(device)

  return (
    <group {...common}>
      <mesh castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.05, 18]} />
        <meshStandardMaterial color={dark ? '#e2e8f0' : '#f8fafc'} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.035, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 2 : 0.15} />
      </mesh>
      <mesh ref={ringRef} position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.13, 0.17, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.12} />
      </mesh>
      {readout && (
        <Html position={[0, 0.18, 0]} center distanceFactor={12} style={{ pointerEvents: 'none' }}>
          <span style={{
            fontSize: 9, fontWeight: 700, whiteSpace: 'nowrap',
            color: dark ? '#cbd5e1' : '#475569',
            background: dark ? 'rgba(10,16,30,.78)' : 'rgba(255,255,255,.86)',
            padding: '2px 6px', borderRadius: 999,
            border: `1px solid ${dark ? 'rgba(148,163,184,.25)' : 'rgba(15,23,42,.12)'}`,
          }}>{readout}</span>
        </Html>
      )}
    </group>
  )
}

function getSensorReadout(device: Device): string | null {
  const p = device.properties || {}
  const key = (device.deviceKey || '').toLowerCase()
  const temp = numProp(p.temperature, NaN)
  const humidity = numProp(p.humidity, NaN)
  if (key.includes('temp') && Number.isFinite(temp)) return `${temp.toFixed(1)}°`
  if (key.includes('humidity') && Number.isFinite(humidity)) return `${Math.round(humidity)}%`
  if (key.includes('motion')) return device.isOn ? 'motion' : 'idle'
  if (key.includes('door')) return device.isOn ? 'open' : 'closed'
  if (Number.isFinite(temp)) return `${temp.toFixed(1)}°`
  if (Number.isFinite(humidity)) return `${Math.round(humidity)}%`
  return null
}
