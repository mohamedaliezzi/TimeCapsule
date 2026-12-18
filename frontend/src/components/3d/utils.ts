export type Vec3 = [number, number, number]

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function colorFromProp(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())) {
    return value.trim()
  }
  if (typeof value === 'string') {
    const named: Record<string, string> = {
      warm: '#ffcc7a',
      cool: '#9fd7ff',
      red: '#ff5f6d',
      green: '#4ade80',
      blue: '#60a5fa',
      purple: '#c084fc',
      orange: '#fb923c',
      white: '#f8fafc',
    }
    const key = value.trim().toLowerCase()
    if (named[key]) return named[key]
  }
  return fallback
}

export function numProp(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return fallback
}

export function boolProp(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    if (value.toLowerCase() === 'true') return true
    if (value.toLowerCase() === 'false') return false
  }
  if (typeof value === 'number') return value !== 0
  return fallback
}

export function safeName(name: string | undefined, fallback: string): string {
  const trimmed = (name ?? '').trim()
  return trimmed.length > 0 ? trimmed : fallback
}
