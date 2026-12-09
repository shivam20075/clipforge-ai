import { useInView } from '../../lib/hooks.js'

export default function Reveal({ children, className = '', delay = 0 }) {
  const [ref, inView] = useInView({ once: true, threshold: 0.08 })
  return <div ref={ref} className={`reveal ${inView ? 'is-visible' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>
}
