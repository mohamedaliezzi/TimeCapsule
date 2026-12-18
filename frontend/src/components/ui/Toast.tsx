import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'

type ToastTone = 'success' | 'error' | 'info' | 'warning'

interface ToastItem {
  id: number
  tone: ToastTone
  title: string
  message?: string
}

interface ToastContextValue {
  push: (tone: ToastTone, title: string, message?: string) => void
  success: (title: string, message?: string) => void
  error: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
  warning: (title: string, message?: string) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: TriangleAlert,
}

const tones: Record<ToastTone, string> = {
  success: 'text-[var(--tc-success)]',
  error: 'text-[var(--tc-danger)]',
  info: 'text-[var(--tc-accent)]',
  warning: 'text-[var(--tc-warning)]',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const remove = useCallback((id: number) => setItems((prev) => prev.filter((t) => t.id !== id)), [])
  const push = useCallback((tone: ToastTone, title: string, message?: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setItems((prev) => [...prev.slice(-3), { id, tone, title, message }])
    window.setTimeout(() => remove(id), 3800)
  }, [remove])

  const value = useMemo(
    () => ({
      push,
      success: (title: string, message?: string) => push('success', title, message),
      error: (title: string, message?: string) => push('error', title, message),
      info: (title: string, message?: string) => push('info', title, message),
      warning: (title: string, message?: string) => push('warning', title, message),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon = icons[item.tone]
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                className="pointer-events-auto overflow-hidden rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-surface-strong)] p-4 shadow-panel"
              >
                <div className="flex items-start gap-3">
                  <Icon size={18} className={`mt-0.5 ${tones[item.tone]}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--tc-text)]">{item.title}</p>
                    {item.message && <p className="mt-1 text-xs leading-relaxed text-[var(--tc-muted)]">{item.message}</p>}
                  </div>
                  <button onClick={() => remove(item.id)} className="rounded-lg p-1 text-[var(--tc-muted)] hover:bg-[var(--tc-accent-soft)] hover:text-[var(--tc-text)]">
                    <X size={14} />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
