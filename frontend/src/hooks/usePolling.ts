import { useEffect, useRef } from 'react'

export function usePolling(callback: () => void | Promise<void>, intervalMs: number, enabled = true): void {
  const saved = useRef(callback)
  const running = useRef(false)

  useEffect(() => {
    saved.current = callback
  }, [callback])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false

    const tick = async () => {
      if (running.current || cancelled) return
      running.current = true
      try {
        await saved.current()
      } catch {
        // pages handle their own errors; polling should never crash the app
      } finally {
        running.current = false
      }
    }

    void tick()
    const id = window.setInterval(() => void tick(), intervalMs)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [intervalMs, enabled])
}
