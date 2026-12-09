import { navigate } from '../../lib/router.js'
import { isWorking } from '../../lib/useLoad.js'

export const Title = ({ children, sub }) => (
  <header className="mb-8"><h1 className="font-display text-3xl tracking-tight">{children}</h1>{sub && <p className="mt-2 text-mist">{sub}</p>}</header>
)
export const ErrorNote = ({ children }) => children ? <p role="alert" className="panel-in rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{children}</p> : null
export const Loading = () => <div className="grid gap-4 sm:grid-cols-3" aria-label="Loading">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-32" />)}</div>

export function Progress({ value, label }) {
  const percent = Math.round(value * 100)
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-mist"><span>{label}</span><span className="tabular-nums">{percent}%</span></div>
      <div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 overflow-hidden rounded-full bg-white/8">
        <div className="h-full rounded-full bg-gradient-to-r from-violet to-volt transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

const tones = { ready: 'text-emerald-300 border-emerald-300/30', failed: 'text-rose-300 border-rose-300/30', draft: 'text-mist border-white/15' }
export const Status = ({ value }) => <span className={`rounded-full border px-2.5 py-0.5 text-xs capitalize ${tones[value] || 'text-ice border-ice/30'}`}>{value === 'draft' ? 'not exported' : value}</span>

export function ProjectList({ projects, empty }) {
  if (!projects.length) return <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-mist">{empty}</p>
  return (
    <ul className="grid gap-3">
      {projects.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => navigate(`/app/projects/${p.id}`)} className="glass w-full rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-violet/50">
            <span className="flex gap-4">
              {p.thumb_clip && <img src={`/api/clips/${p.thumb_clip}/thumb?v=${p.thumb_version}`} alt="" className="h-20 w-12 shrink-0 rounded-lg object-cover" />}
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-3"><span className="truncate font-medium">{p.title}</span><Status value={p.status} /></span>
                <span className="mt-1 block text-sm text-mist">{new Date(p.created * 1000).toLocaleDateString()}, {p.clip_count} clips</span>
                {isWorking(p.status) && <span className="mt-3 block"><Progress value={p.progress} label={p.stage} /></span>}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
