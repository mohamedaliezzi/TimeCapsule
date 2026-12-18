export function ProgressBar({ value, max, tone = 'var(--tc-accent)', label }: { value: number; max: number; tone?: string; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--tc-muted)]">
          <span>{label}</span>
          <span className="tc-number">{pct.toFixed(0)}%</span>
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-[var(--tc-border)]">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: tone }} />
      </div>
    </div>
  )
}
