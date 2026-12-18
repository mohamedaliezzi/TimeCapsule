interface Option<T extends string> {
  value: T
  label: string
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: Option<T>[]
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-xl border border-[var(--tc-border)] bg-[var(--tc-surface)] p-1">
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${active ? 'bg-[var(--tc-accent-soft)] text-[var(--tc-accent)] shadow-sm' : 'text-[var(--tc-muted)] hover:text-[var(--tc-text)]'}`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
