import type { ReactNode } from 'react'

type Tone = 'accent' | 'success' | 'warning' | 'danger' | 'muted'

const tones: Record<Tone, string> = {
  accent: 'text-[var(--tc-accent)] bg-[var(--tc-accent-soft)] border-[color:color-mix(in_srgb,var(--tc-accent)_30%,transparent)]',
  success: 'text-[var(--tc-success)] bg-[color:color-mix(in_srgb,var(--tc-success)_12%,transparent)] border-[color:color-mix(in_srgb,var(--tc-success)_30%,transparent)]',
  warning: 'text-[var(--tc-warning)] bg-[color:color-mix(in_srgb,var(--tc-warning)_12%,transparent)] border-[color:color-mix(in_srgb,var(--tc-warning)_30%,transparent)]',
  danger: 'text-[var(--tc-danger)] bg-[color:color-mix(in_srgb,var(--tc-danger)_12%,transparent)] border-[color:color-mix(in_srgb,var(--tc-danger)_30%,transparent)]',
  muted: 'text-[var(--tc-muted)] bg-[rgba(148,163,184,.08)] border-[var(--tc-border)]',
}

export function Badge({ children, tone = 'accent', className = '' }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tones[tone]} ${className}`}>{children}</span>
}
