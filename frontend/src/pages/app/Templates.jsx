import { LuTrash2 } from 'react-icons/lu'
import Button from '../../components/ui/Button.jsx'
import ShortFrame from '../../components/video/ShortFrame.jsx'
import { ErrorNote, Title } from '../../components/app/ui.jsx'
import { api, savePendingStyle } from '../../lib/api.js'
import { navigate } from '../../lib/router.js'
import { useLoad } from '../../lib/useLoad.js'
import { useClock, prefersReducedMotion } from '../../lib/hooks.js'
import { captionStyles } from '../../data/captionStyles.js'
import { clips, loopLength } from '../../data/demo.js'

const use = (id) => { savePendingStyle(id); navigate('/app/new') }

export default function Templates() {
  const mine = useLoad('/templates')
  const [time] = useClock(loopLength(clips[0].lines), !prefersReducedMotion())
  const remove = async (id) => { await api(`/templates/${id}`, { method: 'DELETE' }).catch(() => {}); mine.reload() }
  return (
    <>
      <Title sub="Pick a caption style for your next project.">Templates</Title>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {captionStyles.map((s) => (
          <article key={s.id} className="glass flex flex-col rounded-2xl p-3">
            <ShortFrame clip={clips[0]} styleId={s.id} time={time} />
            <h2 className="mt-3 font-medium">{s.name}</h2><p className="mt-1 mb-3 text-sm text-mist">{s.note}</p>
            <Button size="sm" variant="ghost" className="mt-auto" onClick={() => use(s.id)}>Use this style</Button>
          </article>
        ))}
      </div>
      <h2 className="mt-12 mb-4 font-display text-xl">Your templates</h2>
      <ErrorNote>{mine.error}</ErrorNote>
      {mine.data?.length ? (
        <ul className="space-y-2">{mine.data.map((t) => (
          <li key={t.id} className="glass flex flex-wrap items-center gap-3 rounded-2xl p-4">
            <span className="mr-auto">{t.name} <span className="text-sm text-mist">({t.style.preset}, {t.style.font})</span></span>
            <Button size="sm" variant="ghost" onClick={() => use(`t${t.id}`)}>Use</Button>
            <Button size="sm" variant="ghost" aria-label={`Delete ${t.name}`} onClick={() => remove(t.id)}><LuTrash2 /></Button>
          </li>
        ))}</ul>
      ) : <p className="text-mist">Save a caption style from the clip editor and it will appear here.</p>}
    </>
  )
}
