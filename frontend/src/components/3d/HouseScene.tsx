import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Device, Room } from '../../types'
import { buildHouseLayout, devicePosition, type RoomRect } from './layout'
import { RoomShell } from './HouseParts'
import { DeviceMeshes } from './DeviceMeshes'
import { clamp } from './utils'

export interface HouseSceneProps {
  rooms: Room[]
  devices: Device[]
  selectedRoomId: number | null
  selectedDeviceId: number | null
  viewMode: 'overview' | 'room'
  onSelectRoom: (id: number | null) => void
  onSelectDevice: (id: number | null) => void
  onRequestDeviceControl?: (id: number) => void
  dark?: boolean
}

export default function HouseScene(props: HouseSceneProps): JSX.Element {
  const {
    rooms,
    devices,
    selectedRoomId,
    selectedDeviceId,
    viewMode,
    onSelectRoom,
    onSelectDevice,
    onRequestDeviceControl,
    dark = false,
  } = props

  const safeRooms = Array.isArray(rooms) ? rooms : []
  const safeDevices = Array.isArray(devices) ? devices : []

  const layout = useMemo(() => buildHouseLayout(safeRooms), [safeRooms])
  const [hoveredRoomId, setHoveredRoomId] = useState<number | null>(null)

  const devicesByRoom = useMemo(() => {
    const map = new Map<number, Device[]>()
    for (const d of safeDevices) {
      if (!d || !Number.isFinite(d.roomId)) continue
      const list = map.get(d.roomId) ?? []
      list.push(d)
      map.set(d.roomId, list)
    }
    return map
  }, [safeDevices])

  const selectedRect = useMemo(
    () => layout.rooms.find((r) => r.room.id === selectedRoomId) ?? null,
    [layout.rooms, selectedRoomId],
  )

  const empty = safeRooms.length === 0

  const bg = dark ? '#07111f' : '#dbe7f3'
  const fogColor = dark ? '#07111f' : '#dbe7f3'

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onSelectRoom(null)
    onSelectDevice(null)
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', minHeight: 320 }}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [layout.bounds.centerX + 10, 10, layout.bounds.centerZ + 10], fov: 45, near: 0.1, far: 120 }}
        gl={{ antialias: true, alpha: false }}
        onPointerMissed={() => {
          // handled by ground plane; this is a safety net
        }}
      >
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[fogColor, 18, 55]} />
        <Suspense fallback={<LoadingFallback dark={dark} />}>
          <SceneLights dark={dark} />
          <CameraRig
            viewMode={viewMode}
            selectedRect={selectedRect}
            bounds={layout.bounds}
          />

          {/* Ground */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[layout.bounds.centerX, -0.01, layout.bounds.centerZ]}
            receiveShadow
            onClick={handleGroundClick}
          >
            <planeGeometry args={[Math.max(30, layout.bounds.width + 18), Math.max(30, layout.bounds.depth + 18)]} />
            <meshStandardMaterial color={dark ? '#0f1724' : '#cfd8e3'} roughness={1} metalness={0} />
          </mesh>

          {/* Subtle yard/plinth */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[layout.bounds.centerX, 0, layout.bounds.centerZ]} receiveShadow>
            <planeGeometry args={[layout.bounds.width + 1.6, layout.bounds.depth + 1.6]} />
            <meshStandardMaterial color={dark ? '#162033' : '#e8edf3'} roughness={0.95} />
          </mesh>

          <group>
            {layout.rooms.map((rect) => {
              const isSelected = rect.room.id === selectedRoomId
              const roomDevices = devicesByRoom.get(rect.room.id) ?? []
              return (
                <group key={rect.room.id}>
                  <RoomShell
                    rect={rect}
                    selected={isSelected}
                    hovered={hoveredRoomId === rect.room.id}
                    dark={dark}
                    onHover={setHoveredRoomId}
                    onSelect={(id) => onSelectRoom(id)}
                  />
                  <DeviceMeshes
                    devices={roomDevices}
                    selectedDeviceId={selectedDeviceId}
                    onSelectDevice={onSelectDevice}
                    onRequestDeviceControl={onRequestDeviceControl}
                    roomCenter={{ x: rect.centerX, z: rect.centerZ }}
                    getDevicePos={(d) => devicePosition(d, rect)}
                    dark={dark}
                  />
                </group>
              )
            })}
          </group>

          <Roof layout={layout} dark={dark} visible={viewMode === 'overview' && !selectedRect} />

          <ContactShadows
            position={[layout.bounds.centerX, 0.01, layout.bounds.centerZ]}
            opacity={dark ? 0.35 : 0.28}
            scale={Math.max(20, Math.max(layout.bounds.width, layout.bounds.depth) + 8)}
            blur={2.2}
            far={8}
            resolution={256}
          />

          {empty && <EmptyState3D dark={dark} center={[layout.bounds.centerX, 0, layout.bounds.centerZ]} />}
        </Suspense>
      </Canvas>

      <div
        style={{
          position: 'absolute',
          left: 12,
          bottom: 12,
          padding: '7px 10px',
          borderRadius: 10,
          fontSize: 11,
          lineHeight: 1.3,
          color: dark ? '#cbd5e1' : '#334155',
          background: dark ? 'rgba(8, 13, 24, 0.72)' : 'rgba(255,255,255,0.78)',
          border: dark ? '1px solid rgba(148,163,184,0.16)' : '1px solid rgba(15,23,42,0.1)',
          backdropFilter: 'blur(8px)',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        Drag to orbit · Scroll to zoom · Click a room · Double-click a device to control
      </div>

      {empty && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            padding: '8px 10px',
            borderRadius: 10,
            fontSize: 11,
            color: dark ? '#94a3b8' : '#64748b',
            background: dark ? 'rgba(8, 13, 24, 0.6)' : 'rgba(255,255,255,0.72)',
            border: dark ? '1px solid rgba(148,163,184,0.12)' : '1px solid rgba(15,23,42,0.08)',
            pointerEvents: 'none',
          }}
        >
          No rooms yet — showing a placeholder layout.
        </div>
      )}
    </div>
  )
}

function SceneLights({ dark }: { dark: boolean }) {
  return (
    <group>
      <hemisphereLight args={[dark ? '#9ec5ff' : '#ffffff', dark ? '#1a2235' : '#d7c9a8', dark ? 0.35 : 0.75]} />
      <directionalLight
        position={[10, 16, 8]}
        intensity={dark ? 1.1 : 1.35}
        color={dark ? '#dbeafe' : '#fff7ed'}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-bias={-0.0003}
      />
      <directionalLight position={[-8, 6, -6]} intensity={dark ? 0.25 : 0.35} color={dark ? '#7dd3fc' : '#bfdbfe'} />
      {dark && <pointLight position={[0, 5, 0]} intensity={0.25} color="#67e8f9" distance={30} />}
    </group>
  )
}

interface Bounds {
  minX: number; maxX: number; minZ: number; maxZ: number; width: number; depth: number; centerX: number; centerZ: number
}

function CameraRig({
  viewMode,
  selectedRect,
  bounds,
}: {
  viewMode: 'overview' | 'room'
  selectedRect: RoomRect | null
  bounds: Bounds
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null)
  const { camera } = useThree()
  const target = useRef(new THREE.Vector3(bounds.centerX, 0.5, bounds.centerZ))
  const desiredPos = useRef(new THREE.Vector3(bounds.centerX + 10, 10, bounds.centerZ + 10))

  useEffect(() => {
    if (viewMode === 'room' && selectedRect) {
      target.current.set(selectedRect.centerX, 0.8, selectedRect.centerZ)
      const offset = Math.max(3.5, Math.max(selectedRect.width, selectedRect.depth) * 1.4)
      desiredPos.current.set(selectedRect.centerX + offset * 0.7, Math.max(3.2, offset * 0.9), selectedRect.centerZ + offset * 0.7)
    } else {
      target.current.set(bounds.centerX, 0.6, bounds.centerZ)
      const span = Math.max(bounds.width, bounds.depth, 8)
      desiredPos.current.set(bounds.centerX + span * 0.85, Math.max(8, span * 0.85), bounds.centerZ + span * 0.85)
    }
  }, [viewMode, selectedRect, bounds])

  useFrame((_, delta) => {
    const d = clamp(delta, 0.001, 0.05)
    const alpha = 1 - Math.pow(0.06, d)
    camera.position.lerp(desiredPos.current, alpha)
    if (controlsRef.current) {
      const ct = controlsRef.current.target as THREE.Vector3
      ct.lerp(target.current, alpha)
      controlsRef.current.update()
    } else {
      camera.lookAt(target.current)
    }
  })

  const maxDist = Math.max(18, Math.max(bounds.width, bounds.depth) * 2.2)
  const minDist = viewMode === 'room' ? 2.5 : 5

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.05}
      minPolarAngle={0.35}
      minDistance={minDist}
      maxDistance={maxDist}
      enablePan={viewMode === 'overview'}
    />
  )
}

function Roof({ layout, dark, visible }: { layout: { rooms: RoomRect[]; bounds: Bounds }; dark: boolean; visible: boolean }) {
  const opacity = visible ? 0.16 : 0.0
  if (!visible) return null
  const { bounds } = layout
  return (
    <group position={[bounds.centerX, 2.85, bounds.centerZ]}>
      <mesh castShadow={false} receiveShadow>
        <boxGeometry args={[bounds.width + 0.8, 0.08, bounds.depth + 0.8]} />
        <meshStandardMaterial color={dark ? '#334155' : '#94a3b8'} transparent opacity={opacity} roughness={0.8} />
      </mesh>
    </group>
  )
}

function LoadingFallback({ dark }: { dark: boolean }) {
  return (
    <mesh position={[0, 0.5, 0]}>
      <boxGeometry args={[0.5, 0.5, 0.5]} />
      <meshStandardMaterial color={dark ? '#22d3ee' : '#0891b2'} wireframe />
    </mesh>
  )
}

function EmptyState3D({ dark, center }: { dark: boolean; center: [number, number, number] }) {
  return (
    <group position={center}>
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[1.6, 0.8, 1.2]} />
        <meshStandardMaterial color={dark ? '#334155' : '#cbd5e1'} transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <coneGeometry args={[1.1, 0.7, 4]} />
        <meshStandardMaterial color={dark ? '#475569' : '#94a3b8'} transparent opacity={0.3} />
      </mesh>
    </group>
  )
}
