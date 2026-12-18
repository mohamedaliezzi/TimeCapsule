import { Html } from '@react-three/drei'
import { useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import type { RoomRect } from './layout'
import { safeName } from './utils'

interface RoomShellProps {
  rect: RoomRect
  selected: boolean
  hovered: boolean
  dark: boolean
  onHover: (id: number | null) => void
  onSelect: (id: number) => void
}

const ROOM_PALETTE: Record<string, { floor: string; floorDark: string; accent: string }> = {
  LIVING_ROOM: { floor: '#d8c7ad', floorDark: '#3a3128', accent: '#f59e0b' },
  BEDROOM: { floor: '#d6dbe7', floorDark: '#2e3442', accent: '#a78bfa' },
  KITCHEN: { floor: '#dbe4ea', floorDark: '#2a333a', accent: '#34d399' },
  BATHROOM: { floor: '#d9eef2', floorDark: '#24343a', accent: '#22d3ee' },
  OFFICE: { floor: '#d8ddea', floorDark: '#2c3140', accent: '#60a5fa' },
  OUTDOOR: { floor: '#7fa86a', floorDark: '#314a2d', accent: '#86efac' },
  HALLWAY: { floor: '#d8d2c8', floorDark: '#34302b', accent: '#fbbf24' },
  OTHER: { floor: '#d6d6d6', floorDark: '#32343a', accent: '#22d3ee' },
}

export function RoomShell({ rect, selected, hovered, dark, onHover, onSelect }: RoomShellProps) {
  const type = (rect.room.roomType || 'OTHER').toUpperCase()
  const pal = ROOM_PALETTE[type] ?? ROOM_PALETTE.OTHER
  const isOutdoor = type === 'OUTDOOR'
  const floorColor = dark ? pal.floorDark : pal.floor
  const wallH = isOutdoor ? 0.35 : 2.6
  const wallT = 0.12
  const floorY = 0.02

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    onHover(rect.room.id)
  }
  const handleOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    onHover(null)
  }
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onSelect(rect.room.id)
  }

  const labelY = isOutdoor ? 0.8 : 2.9
  const floorMat = useMemo(() => ({ color: floorColor, roughness: isOutdoor ? 1 : 0.82, metalness: isOutdoor ? 0 : 0.05 }), [floorColor, isOutdoor])

  return (
    <group position={[0, 0, 0]}>
      {/* Floor */}
      <mesh
        position={[rect.centerX, floorY, rect.centerZ]}
        receiveShadow
        onPointerOver={handleOver}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <boxGeometry args={[rect.width, 0.08, rect.depth]} />
        <meshStandardMaterial {...floorMat} />
      </mesh>

      {/* Floor trim / rug hint */}
      {!isOutdoor && (
        <mesh position={[rect.centerX, floorY + 0.045, rect.centerZ]} receiveShadow>
          <boxGeometry args={[Math.max(0.5, rect.width - 0.25), 0.01, Math.max(0.5, rect.depth - 0.25)]} />
          <meshStandardMaterial color={dark ? '#1f2633' : '#f3eee8'} roughness={0.95} metalness={0.02} transparent opacity={0.45} />
        </mesh>
      )}

      {/* Walls with doorway gaps */}
      {!isOutdoor && (
        <group>
          {/* Back wall (minZ) */}
          <WallSegment x={rect.centerX} z={rect.z} w={rect.width} d={wallT} h={wallH} dark={dark} gap={rect.width > 3 ? Math.min(1.1, rect.width * 0.28) : 0} gapOffset={0} />
          {/* Front wall (maxZ) */}
          <WallSegment x={rect.centerX} z={rect.z + rect.depth} w={rect.width} d={wallT} h={wallH} dark={dark} gap={rect.width > 3.2 ? Math.min(1.2, rect.width * 0.3) : 0} gapOffset={rect.width * 0.1} />
          {/* Left wall */}
          <WallSegment x={rect.x} z={rect.centerZ} w={wallT} d={rect.depth} h={wallH} dark={dark} gap={rect.depth > 3.2 ? Math.min(1.0, rect.depth * 0.28) : 0} gapOffset={-rect.depth * 0.1} />
          {/* Right wall */}
          <WallSegment x={rect.x + rect.width} z={rect.centerZ} w={wallT} d={rect.depth} h={wallH} dark={dark} gap={0} gapOffset={0} />
        </group>
      )}

      {/* Outdoor fence */}
      {isOutdoor && <Fence rect={rect} dark={dark} />}

      {/* Selection/hover outline */}
      {(selected || hovered) && (
        <mesh position={[rect.centerX, floorY + 0.07, rect.centerZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.min(rect.width, rect.depth) * 0.08, Math.min(rect.width, rect.depth) * 0.1, 48]} />
          <meshBasicMaterial color={selected ? pal.accent : '#7dd3fc'} transparent opacity={selected ? 0.9 : 0.55} />
        </mesh>
      )}
      {selected && (
        <mesh position={[rect.centerX, 0.09, rect.centerZ]}>
          <boxGeometry args={[rect.width + 0.08, 0.02, rect.depth + 0.08]} />
          <meshBasicMaterial color={pal.accent} transparent opacity={0.16} />
        </mesh>
      )}

      {/* Room label */}
      <Html position={[rect.centerX, labelY, rect.centerZ]} center distanceFactor={18} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.2,
            color: dark ? '#e6edf8' : '#1f2937',
            background: dark ? 'rgba(10,16,30,0.72)' : 'rgba(255,255,255,0.82)',
            border: `1px solid ${selected ? pal.accent : 'rgba(148,163,184,0.28)'}`,
            boxShadow: selected ? `0 0 0 1px ${pal.accent}55, 0 8px 18px rgba(0,0,0,0.25)` : '0 6px 16px rgba(0,0,0,0.15)',
            whiteSpace: 'nowrap',
            backdropFilter: 'blur(6px)',
          }}
        >
          {safeName(rect.room.name, type.replace(/_/g, ' '))}
        </div>
      </Html>

      {/* Furniture */}
      <group position={[rect.x, 0, rect.z]}>
        <RoomFurniture type={type} w={rect.width} d={rect.depth} dark={dark} />
      </group>
    </group>
  )
}

function WallSegment({ x, z, w, d, h, dark, gap, gapOffset }: { x: number; z: number; w: number; d: number; h: number; dark: boolean; gap: number; gapOffset: number }) {
  const color = dark ? '#4a5568' : '#eef2f7'
  const topColor = dark ? '#5a667d' : '#f8fafc'
  const isHorizontal = w >= d
  const length = isHorizontal ? w : d
  const thickness = isHorizontal ? d : w

  if (gap <= 0 || gap >= length - 0.4) {
    return (
      <group position={[x, h / 2 + 0.06, z]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={color} roughness={0.85} metalness={0.03} />
        </mesh>
        <mesh position={[0, h / 2 - 0.03, 0]} castShadow>
          <boxGeometry args={[w + 0.02, 0.06, d + 0.02]} />
          <meshStandardMaterial color={topColor} roughness={0.7} />
        </mesh>
      </group>
    )
  }

  const gapHalf = gap / 2
  const centerOffset = gapOffset
  const start = -length / 2
  const end = length / 2
  const g1 = Math.max(start + 0.2, centerOffset - gapHalf)
  const g2 = Math.min(end - 0.2, centerOffset + gapHalf)
  const segments: Array<{ pos: number; len: number }> = []
  if (g1 - start > 0.15) segments.push({ pos: start + (g1 - start) / 2, len: g1 - start })
  if (end - g2 > 0.15) segments.push({ pos: g2 + (end - g2) / 2, len: end - g2 })

  return (
    <group position={[x, 0, z]}>
      {segments.map((s, i) => (
        <group key={i} position={isHorizontal ? [s.pos, h / 2 + 0.06, 0] : [0, h / 2 + 0.06, s.pos]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={isHorizontal ? [s.len, h, thickness] : [thickness, h, s.len]} />
            <meshStandardMaterial color={color} roughness={0.85} metalness={0.03} />
          </mesh>
          <mesh position={[0, h / 2 - 0.03, 0]} castShadow>
            <boxGeometry args={isHorizontal ? [s.len + 0.02, 0.06, thickness + 0.02] : [thickness + 0.02, 0.06, s.len + 0.02]} />
            <meshStandardMaterial color={topColor} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Fence({ rect, dark }: { rect: RoomRect; dark: boolean }) {
  const postColor = dark ? '#6b7280' : '#94a3b8'
  const railColor = dark ? '#475569' : '#cbd5e1'
  const posts: Array<[number, number]> = []
  const step = 1.2
  for (let x = 0; x <= rect.width; x += step) posts.push([x, 0])
  for (let x = 0; x <= rect.width; x += step) posts.push([x, rect.depth])
  for (let z = step; z < rect.depth; z += step) { posts.push([0, z]); posts.push([rect.width, z]) }
  return (
    <group position={[rect.x, 0, rect.z]}>
      {posts.map((p, i) => (
        <mesh key={i} position={[p[0], 0.28, p[1]]} castShadow>
          <boxGeometry args={[0.06, 0.56, 0.06]} />
          <meshStandardMaterial color={postColor} roughness={0.7} />
        </mesh>
      ))}
      {/* rails */}
      <mesh position={[rect.width / 2, 0.42, 0]} castShadow><boxGeometry args={[rect.width, 0.04, 0.04]} /><meshStandardMaterial color={railColor} /></mesh>
      <mesh position={[rect.width / 2, 0.42, rect.depth]} castShadow><boxGeometry args={[rect.width, 0.04, 0.04]} /><meshStandardMaterial color={railColor} /></mesh>
      <mesh position={[0, 0.42, rect.depth / 2]} castShadow><boxGeometry args={[0.04, 0.04, rect.depth]} /><meshStandardMaterial color={railColor} /></mesh>
      <mesh position={[rect.width, 0.42, rect.depth / 2]} castShadow><boxGeometry args={[0.04, 0.04, rect.depth]} /><meshStandardMaterial color={railColor} /></mesh>
    </group>
  )
}

function RoomFurniture({ type, w, d, dark }: { type: string; w: number; d: number; dark: boolean }) {
  const baseY = 0.06
  const wood = dark ? '#6b4f3a' : '#b08968'
  const fabric = dark ? '#44506a' : '#8b9dc3'
  const fabric2 = dark ? '#5b647a' : '#cbd5e1'
  const metal = dark ? '#8a93a3' : '#94a3b8'
  const white = dark ? '#d7dde7' : '#f8fafc'
  const darkMat = dark ? '#2a2f3a' : '#334155'

  switch (type) {
    case 'LIVING_ROOM':
      return (
        <group>
          {/* Rug */}
          <mesh position={[w * 0.5, baseY + 0.005, d * 0.55]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[Math.min(2.6, w * 0.55), Math.min(1.8, d * 0.4)]} />
            <meshStandardMaterial color={dark ? '#4c3f5f' : '#dbeafe'} roughness={1} />
          </mesh>
          {/* Sofa */}
          <Box p={[w * 0.5, baseY + 0.22, d * 0.75]} s={[Math.min(2.2, w * 0.55), 0.32, 0.8]} color={fabric} />
          <Box p={[w * 0.5, baseY + 0.5, d * 0.9]} s={[Math.min(2.2, w * 0.55), 0.35, 0.2]} color={fabric} />
          <Box p={[w * 0.5 - Math.min(2.2, w * 0.55) / 2 + 0.12, baseY + 0.42, d * 0.75]} s={[0.24, 0.35, 0.8]} color={fabric} />
          <Box p={[w * 0.5 + Math.min(2.2, w * 0.55) / 2 - 0.12, baseY + 0.42, d * 0.75]} s={[0.24, 0.35, 0.8]} color={fabric} />
          {/* Coffee table */}
          <Box p={[w * 0.5, baseY + 0.18, d * 0.48]} s={[1.0, 0.06, 0.6]} color={wood} />
          <Cyl p={[w * 0.5 - 0.4, baseY + 0.09, d * 0.48 - 0.2]} r={0.03} h={0.18} color={metal} />
          <Cyl p={[w * 0.5 + 0.4, baseY + 0.09, d * 0.48 - 0.2]} r={0.03} h={0.18} color={metal} />
          <Cyl p={[w * 0.5 - 0.4, baseY + 0.09, d * 0.48 + 0.2]} r={0.03} h={0.18} color={metal} />
          <Cyl p={[w * 0.5 + 0.4, baseY + 0.09, d * 0.48 + 0.2]} r={0.03} h={0.18} color={metal} />
          {/* TV console */}
          <Box p={[w * 0.5, baseY + 0.22, d * 0.16]} s={[1.4, 0.35, 0.35]} color={dark ? '#3a2f2a' : '#7c5a45'} />
          <Box p={[w * 0.5, baseY + 0.62, d * 0.14]} s={[1.1, 0.62, 0.06]} color={darkMat} />
          <Box p={[w * 0.5, baseY + 0.62, d * 0.16]} s={[1.02, 0.54, 0.02]} color={dark ? '#0f172a' : '#1e293b'} />
        </group>
      )
    case 'BEDROOM':
      return (
        <group>
          {/* Bed */}
          <Box p={[w * 0.5, baseY + 0.18, d * 0.55]} s={[Math.min(1.8, w * 0.55), 0.22, Math.min(2.1, d * 0.55)]} color={dark ? '#6b7280' : '#cbd5e1'} />
          <Box p={[w * 0.5, baseY + 0.34, d * 0.55]} s={[Math.min(1.7, w * 0.52), 0.14, Math.min(2.0, d * 0.5)]} color={dark ? '#93a7c7' : '#e0f2fe'} />
          <Box p={[w * 0.5, baseY + 0.62, d * 0.15]} s={[Math.min(1.85, w * 0.58), 0.9, 0.12]} color={wood} />
          <Box p={[w * 0.35, baseY + 0.42, d * 0.28]} s={[0.45, 0.08, 0.3]} color={white} />
          <Box p={[w * 0.65, baseY + 0.42, d * 0.28]} s={[0.45, 0.08, 0.3]} color={white} />
          {/* Nightstands */}
          <Box p={[w * 0.18, baseY + 0.2, d * 0.28]} s={[0.45, 0.4, 0.4]} color={wood} />
          <Box p={[w * 0.82, baseY + 0.2, d * 0.28]} s={[0.45, 0.4, 0.4]} color={wood} />
          {/* Wardrobe */}
          <Box p={[w * 0.85, baseY + 0.9, d * 0.75]} s={[0.7, 1.8, 0.55]} color={dark ? '#475569' : '#cbd5e1'} />
          <Box p={[w * 0.85, baseY + 0.9, d * 0.47]} s={[0.02, 1.6, 0.01]} color={metal} />
        </group>
      )
    case 'KITCHEN':
      return (
        <group>
          {/* Counter run */}
          <Box p={[w * 0.5, baseY + 0.42, d * 0.18]} s={[Math.min(2.6, w * 0.8), 0.84, 0.62]} color={dark ? '#4b5563' : '#e5e7eb'} />
          <Box p={[w * 0.5, baseY + 0.86, d * 0.18]} s={[Math.min(2.7, w * 0.82), 0.06, 0.68]} color={dark ? '#94a3b8' : '#f8fafc'} />
          {/* Sink */}
          <Box p={[w * 0.55, baseY + 0.87, d * 0.18]} s={[0.45, 0.04, 0.32]} color={metal} />
          {/* Fridge */}
          <Box p={[w * 0.86, baseY + 0.9, d * 0.25]} s={[0.7, 1.8, 0.7]} color={dark ? '#cbd5e1' : '#f1f5f9'} />
          <Box p={[w * 0.86, baseY + 0.45, d * 0.61]} s={[0.62, 0.02, 0.02]} color={metal} />
          {/* Island / stools */}
          <Box p={[w * 0.35, baseY + 0.35, d * 0.62]} s={[1.0, 0.7, 0.6]} color={dark ? '#6b7280' : '#d1d5db'} />
          <Cyl p={[w * 0.18, baseY + 0.28, d * 0.85]} r={0.16} h={0.56} color={dark ? '#7c5a45' : '#a16207'} />
          <Cyl p={[w * 0.45, baseY + 0.28, d * 0.85]} r={0.16} h={0.56} color={dark ? '#7c5a45' : '#a16207'} />
        </group>
      )
    case 'BATHROOM':
      return (
        <group>
          {/* Tub */}
          <Box p={[w * 0.3, baseY + 0.28, d * 0.35]} s={[Math.min(1.4, w * 0.5), 0.5, Math.min(0.8, d * 0.4)]} color={white} />
          <Box p={[w * 0.3, baseY + 0.42, d * 0.35]} s={[Math.min(1.25, w * 0.45), 0.22, Math.min(0.65, d * 0.33)]} color={dark ? '#93c5fd' : '#bfdbfe'} />
          {/* Sink vanity */}
          <Box p={[w * 0.78, baseY + 0.4, d * 0.22]} s={[0.9, 0.7, 0.45]} color={dark ? '#64748b' : '#e2e8f0'} />
          <Cyl p={[w * 0.78, baseY + 0.78, d * 0.22]} r={0.18} h={0.06} color={white} />
          {/* Mirror */}
          <Box p={[w * 0.78, baseY + 1.25, d * 0.03]} s={[0.7, 0.6, 0.04]} color={dark ? '#93c5fd' : '#bfdbfe'} />
          {/* Toilet */}
          <Box p={[w * 0.78, baseY + 0.2, d * 0.72]} s={[0.34, 0.35, 0.5]} color={white} />
          <Box p={[w * 0.78, baseY + 0.42, d * 0.88]} s={[0.36, 0.45, 0.16]} color={white} />
          {/* Mat */}
          <mesh position={[w * 0.55, baseY + 0.01, d * 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[0.7, 0.45]} />
            <meshStandardMaterial color={dark ? '#164e63' : '#a5f3fc'} roughness={1} />
          </mesh>
        </group>
      )
    case 'OFFICE':
      return (
        <group>
          {/* Desk */}
          <Box p={[w * 0.5, baseY + 0.38, d * 0.28]} s={[Math.min(1.8, w * 0.7), 0.06, 0.75]} color={wood} />
          <Cyl p={[w * 0.5 - 0.7, baseY + 0.19, d * 0.18]} r={0.03} h={0.38} color={metal} />
          <Cyl p={[w * 0.5 + 0.7, baseY + 0.19, d * 0.18]} r={0.03} h={0.38} color={metal} />
          <Cyl p={[w * 0.5 - 0.7, baseY + 0.19, d * 0.42]} r={0.03} h={0.38} color={metal} />
          <Cyl p={[w * 0.5 + 0.7, baseY + 0.19, d * 0.42]} r={0.03} h={0.38} color={metal} />
          {/* Monitor */}
          <Box p={[w * 0.5, baseY + 0.75, d * 0.2]} s={[0.75, 0.45, 0.04]} color={darkMat} />
          <Box p={[w * 0.5, baseY + 0.75, d * 0.215]} s={[0.68, 0.38, 0.02]} color={dark ? '#0ea5e9' : '#38bdf8'} />
          <Box p={[w * 0.5, baseY + 0.52, d * 0.22]} s={[0.08, 0.18, 0.08]} color={metal} />
          {/* Chair */}
          <Box p={[w * 0.5, baseY + 0.26, d * 0.62]} s={[0.45, 0.08, 0.45]} color={fabric2} />
          <Box p={[w * 0.5, baseY + 0.52, d * 0.8]} s={[0.42, 0.5, 0.08]} color={fabric2} />
          <Cyl p={[w * 0.5, baseY + 0.12, d * 0.62]} r={0.04} h={0.24} color={metal} />
          {/* Shelf */}
          <Box p={[w * 0.15, baseY + 0.85, d * 0.75]} s={[0.35, 1.3, 0.8]} color={dark ? '#475569' : '#cbd5e1'} />
          <Box p={[w * 0.15, baseY + 0.55, d * 0.36]} s={[0.28, 0.02, 0.75]} color={dark ? '#64748b' : '#e2e8f0'} />
          <Box p={[w * 0.15, baseY + 0.95, d * 0.36]} s={[0.28, 0.02, 0.75]} color={dark ? '#64748b' : '#e2e8f0'} />
        </group>
      )
    case 'OUTDOOR':
      return (
        <group>
          {/* Patio */}
          <mesh position={[w * 0.55, baseY + 0.01, d * 0.55]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[Math.min(3.2, w * 0.45), Math.min(2.0, d * 0.7)]} />
            <meshStandardMaterial color={dark ? '#6b7280' : '#d6d3d1'} roughness={1} />
          </mesh>
          {/* Table */}
          <Cyl p={[w * 0.55, baseY + 0.36, d * 0.55]} r={0.55} h={0.05} color={dark ? '#94a3b8' : '#e7e5e4'} />
          <Cyl p={[w * 0.55, baseY + 0.18, d * 0.55]} r={0.06} h={0.36} color={metal} />
          {/* Chairs */}
          <Box p={[w * 0.28, baseY + 0.2, d * 0.55]} s={[0.35, 0.35, 0.35]} color={wood} />
          <Box p={[w * 0.82, baseY + 0.2, d * 0.55]} s={[0.35, 0.35, 0.35]} color={wood} />
          {/* Plants */}
          <Plant x={w * 0.1} z={d * 0.2} dark={dark} />
          <Plant x={w * 0.12} z={d * 0.82} dark={dark} />
          <Plant x={w * 0.9} z={d * 0.78} dark={dark} />
        </group>
      )
    case 'HALLWAY':
      return (
        <group>
          {/* Console */}
          <Box p={[w * 0.5, baseY + 0.35, d * 0.2]} s={[Math.min(1.2, w * 0.6), 0.7, 0.3]} color={wood} />
          {/* Runner */}
          <mesh position={[w * 0.5, baseY + 0.01, d * 0.55]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[Math.min(0.9, w * 0.45), Math.min(2.0, d * 0.7)]} />
            <meshStandardMaterial color={dark ? '#374151' : '#e5e7eb'} roughness={1} />
          </mesh>
          <Plant x={w * 0.2} z={d * 0.8} dark={dark} />
        </group>
      )
    default:
      return (
        <group>
          <Box p={[w * 0.5, baseY + 0.25, d * 0.5]} s={[0.8, 0.5, 0.5]} color={wood} />
          <Plant x={w * 0.2} z={d * 0.2} dark={dark} />
        </group>
      )
  }
}

function Box({ p, s, color }: { p: [number, number, number]; s: [number, number, number]; color: string }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={color} roughness={0.8} metalness={0.05} />
    </mesh>
  )
}

function Cyl({ p, r, h, color }: { p: [number, number, number]; r: number; h: number; color: string }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, h, 16]} />
      <meshStandardMaterial color={color} roughness={0.75} metalness={0.1} />
    </mesh>
  )
}

function Plant({ x, z, dark }: { x: number; z: number; dark: boolean }) {
  return (
    <group position={[x, 0.06, z]}>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.09, 0.28, 12]} />
        <meshStandardMaterial color={dark ? '#78350f' : '#b45309'} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color={dark ? '#4d7c4f' : '#6ea96f'} roughness={1} />
      </mesh>
      <mesh position={[0.08, 0.52, 0.04]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color={dark ? '#5f9361' : '#86c98a'} roughness={1} />
      </mesh>
    </group>
  )
}
