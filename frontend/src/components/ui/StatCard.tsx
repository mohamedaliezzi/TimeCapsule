import type { ReactNode } from 'react'
import { Card } from './Card'

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'var(--tc-accent)',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon: ReactNode
  tone?: string
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--tc-muted)]">{label}</p>
          <div className="mt-3 text-2xl font-bold tracking-tight text-[var(--tc-text)] tc-number">{value}</div>
          {hint && <p className="mt-2 text-xs text-[var(--tc-muted)]">{hint}</p>}
        </div>
        <div
          className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl"
          style={{ color: tone, background: `color-mix(in srgb, ${tone} 14%, transparent)` }}
        >
          {icon}
        </div>
      </div>
    </Card>
  )
}
