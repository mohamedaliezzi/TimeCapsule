import type { Device, Room } from '../../types'
import { clamp } from './utils'

export interface RoomRect {
  room: Room
  x: number
  z: number
  width: number
  depth: number
  centerX: number
  centerZ: number
}

export interface HouseLayout {
  rooms: RoomRect[]
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; width: number; depth: number; centerX: number; centerZ: number }
}

const DEFAULT_SLOTS: Array<{ type: string; x: number; z: number; w: number; d: number }> = [
  { type: 'LIVING_ROOM', x: 0, z: 0, w: 5.2, d: 4.2 },
  { type: 'KITCHEN', x: 5.4, z: 0, w: 3.8, d: 4.2 },
  { type: 'HALLWAY', x: 9.4, z: 0, w: 2.6, d: 4.2 },
  { type: 'BEDROOM', x: 0, z: 4.6, w: 4.2, d: 4.0 },
  { type: 'BATHROOM', x: 4.4, z: 4.6, w: 3.0, d: 4.0 },
  { type: 'OFFICE', x: 7.6, z: 4.6, w: 4.4, d: 4.0 },
  { type: 'OUTDOOR', x: 0, z: -3.2, w: 12.0, d: 2.8 },
]

function normalizeType(room: Room): string {
  return (room.roomType || 'OTHER').toUpperCase()
}

function hasMeaningfulPositions(rooms: Room[]): boolean {
  return rooms.some((r) => Math.abs(r.positionX) > 0.001 || Math.abs(r.positionZ) > 0.001)
}

export function buildHouseLayout(rooms: Room[]): HouseLayout {
  const safeRooms = rooms.filter(Boolean)
  const useDefaults = !hasMeaningfulPositions(safeRooms)

  const used = new Set<number>()
  const rects: RoomRect[] = safeRooms.map((room, index) => {
    const type = normalizeType(room)
    let width = Number.isFinite(room.width) && room.width > 0 ? room.width : 4
    let depth = Number.isFinite(room.depth) && room.depth > 0 ? room.depth : 4
    width = clamp(width, 2.4, 12)
    depth = clamp(depth, 2.4, 12)

    let x = Number.isFinite(room.positionX) ? room.positionX : 0
    let z = Number.isFinite(room.positionZ) ? room.positionZ : 0

    if (useDefaults) {
      let slotIndex = DEFAULT_SLOTS.findIndex((s, i) => s.type === type && !used.has(i))
      if (slotIndex < 0) slotIndex = DEFAULT_SLOTS.findIndex((_, i) => !used.has(i))
      if (slotIndex < 0) {
        // overflow: place in a new row
        const row = Math.floor(index / 3)
        const col = index % 3
        x = col * 4.6
        z = 9 + row * 4.6
      } else {
        used.add(slotIndex)
        const slot = DEFAULT_SLOTS[slotIndex]
        x = slot.x
        z = slot.z
        width = Number.isFinite(room.width) && room.width > 0 ? clamp(room.width, 2.4, 12) : slot.w
        depth = Number.isFinite(room.depth) && room.depth > 0 ? clamp(room.depth, 2.4, 12) : slot.d
      }
    }

    return {
      room,
      x,
      z,
      width,
      depth,
      centerX: x + width / 2,
      centerZ: z + depth / 2,
    }
  })

  if (rects.length === 0) {
    const fallback: RoomRect = {
      room: {
        id: -1, homeId: 0, name: 'Home', roomType: 'OTHER', width: 8, depth: 6, positionX: 0, positionZ: 0,
        initialTemperature: 22, initialHumidity: 45, createdAt: '', deviceCount: 0,
        state: { roomId: -1, temperature: 22, humidity: 45, lux: 200, motion: false, occupied: false, doorOpen: false, motionSince: null, updatedAt: '' },
      },
      x: 0, z: 0, width: 8, depth: 6, centerX: 4, centerZ: 3,
    }
    rects.push(fallback)
  }

  const minX = Math.min(...rects.map((r) => r.x))
  const maxX = Math.max(...rects.map((r) => r.x + r.width))
  const minZ = Math.min(...rects.map((r) => r.z))
  const maxZ = Math.max(...rects.map((r) => r.z + r.depth))
  return {
    rooms: rects,
    bounds: {
      minX, maxX, minZ, maxZ,
      width: maxX - minX,
      depth: maxZ - minZ,
      centerX: (minX + maxX) / 2,
      centerZ: (minZ + maxZ) / 2,
    },
  }
}

export function devicePosition(device: Device, rect: RoomRect): { x: number; y: number; z: number } {
  const key = (device.deviceKey || '').toLowerCase()
  const fallback = defaultDeviceAnchor(key)
  const hasPos = Math.abs(device.positionX) > 0.001 || Math.abs(device.positionZ) > 0.001 || Math.abs(device.positionY) > 0.001

  const localX = hasPos ? device.positionX : fallback.x * rect.width
  const localZ = hasPos ? device.positionZ : fallback.z * rect.depth
  const localY = hasPos ? device.positionY : fallback.y

  // Interpret positions as relative to room center when they look centered-ish (small or negative)
  // and as room-local offsets when in [0,width]. Heuristic: if within room bounds around origin treat as center-relative.
  const centered = Math.abs(localX) <= rect.width / 2 + 0.2 && Math.abs(localZ) <= rect.depth / 2 + 0.2 && (localX < 0 || localZ < 0 || hasPos)
  const x = centered ? rect.centerX + localX : rect.x + localX
  const z = centered ? rect.centerZ + localZ : rect.z + localZ
  const y = clamp(localY, 0.05, 3.2)

  return { x, y, z }
}

function defaultDeviceAnchor(deviceKey: string): { x: number; y: number; z: number } {
  // normalized offsets relative to room size (x,z) and absolute y
  if (deviceKey.includes('camera')) return { x: 0.88, y: 2.2, z: 0.15 }
  if (deviceKey.includes('motion')) return { x: 0.15, y: 2.1, z: 0.15 }
  if (deviceKey.includes('smoke')) return { x: 0.5, y: 2.45, z: 0.5 }
  if (deviceKey.includes('door')) return { x: 0.5, y: 1.1, z: 0.02 }
  if (deviceKey.includes('lock')) return { x: 0.52, y: 1.1, z: 0.02 }
  if (deviceKey.includes('bulb') || deviceKey.includes('light') || deviceKey.includes('dimmer')) return { x: 0.5, y: 2.35, z: 0.5 }
  if (deviceKey.includes('ac') || deviceKey.includes('thermostat')) return { x: 0.85, y: 1.9, z: 0.5 }
  if (deviceKey.includes('heater')) return { x: 0.12, y: 0.35, z: 0.82 }
  if (deviceKey.includes('tv')) return { x: 0.5, y: 0.9, z: 0.18 }
  if (deviceKey.includes('speaker')) return { x: 0.2, y: 0.7, z: 0.2 }
  if (deviceKey.includes('fridge') || deviceKey.includes('refrigerator')) return { x: 0.85, y: 0.9, z: 0.2 }
  if (deviceKey.includes('blind') || deviceKey.includes('curtain')) return { x: 0.5, y: 1.5, z: 0.98 }
  if (deviceKey.includes('plug') || deviceKey.includes('energy')) return { x: 0.15, y: 0.35, z: 0.85 }
  if (deviceKey.includes('fan')) return { x: 0.5, y: 2.35, z: 0.5 }
  if (deviceKey.includes('sensor') || deviceKey.includes('temp') || deviceKey.includes('humidity')) return { x: 0.18, y: 1.2, z: 0.18 }
  return { x: 0.5, y: 0.7, z: 0.5 }
}
