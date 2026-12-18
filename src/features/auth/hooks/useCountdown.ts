import { useCallback, useEffect, useState } from 'react'

/** Seconds countdown for "Resend in 24s". start(n) restarts it. */
export function useCountdown() {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (seconds <= 0) return
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])

  const start = useCallback((value: number) => setSeconds(Math.max(0, Math.ceil(value))), [])

  return { seconds, start }
}
