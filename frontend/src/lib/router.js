// Minimal hash router. Routes look like #/login.
import { useSyncExternalStore } from 'react'

const read = () => (window.location.hash.startsWith('#/') ? window.location.hash.slice(1) : '/')
const subscribe = (fn) => {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}

export const useRoute = () => useSyncExternalStore(subscribe, read)
export const navigate = (to) => { window.location.hash = to }

export function goToSection(id) {
  const scroll = () => document.getElementById(id)?.scrollIntoView()
  if (read() === '/') return scroll()
  navigate('/')
  setTimeout(scroll, 80)
}
