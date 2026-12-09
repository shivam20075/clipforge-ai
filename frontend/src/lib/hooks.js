import { useEffect, useRef, useState } from 'react'

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useInView({ once = false, threshold = 0.15 } = {}) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting)
      if (entry.isIntersecting && once) io.disconnect()
    }, { threshold })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [once, threshold])
  return [ref, inView]
}

// Demo playback clock in milliseconds. Runs only while `playing` is true.
export function useClock(duration, playing) {
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => setTime((t) => (t + 100) % duration), 100)
    return () => clearInterval(id)
  }, [duration, playing])
  return [time % duration, setTime]
}
