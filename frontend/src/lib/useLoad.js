import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

// Loads a resource and keeps polling while `busy(data)` is true.
export function useLoad(path, busy) {
  const [state, setState] = useState({ data: null, error: '' })
  const busyRef = useRef(busy)
  busyRef.current = busy
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true, timer
    const load = async () => {
      try {
        const data = await api(path)
        if (!live) return
        setState({ data, error: '' })
        if (busyRef.current?.(data)) timer = setTimeout(load, 1500)
      } catch (e) {
        if (live) setState((s) => ({ ...s, error: e.message }))
      }
    }
    load()
    return () => { live = false; clearTimeout(timer) }
  }, [path, tick])
  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) }
}

export const isWorking = (status) => ['uploading', 'queued', 'processing', 'rendering'].includes(status)
