import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

export function Field({ label, error, hint, children }: { label?: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      {label && <span className="tc-label">{label}</span>}
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-[var(--tc-faint)]">{hint}</p>}
      {error && <p className="mt-1.5 text-xs text-[var(--tc-danger)]">{error}</p>}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`tc-input ${props.className ?? ''}`} />
}

export function Select({ children, className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select {...props} className={`tc-input ${className}`}>
      {children}
    </select>
  )
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`tc-input min-h-[96px] ${props.className ?? ''}`} />
}
