import { useEffect, useState } from 'react'
import { LuArrowLeft, LuDownload, LuClapperboard, LuSave, LuTrash2 } from 'react-icons/lu'
import Button from '../../components/ui/Button.jsx'
import LivePreview from '../../components/app/LivePreview.jsx'
import { ErrorNote, Loading, Progress, Title } from '../../components/app/ui.jsx'
import { api, upload } from '../../lib/api.js'
import { navigate } from '../../lib/router.js'
import { useLoad, isWorking } from '../../lib/useLoad.js'
import { captionStyles } from '../../data/captionStyles.js'

const Slider = ({ label, value, min, max, onChange }) => <label className="block text-sm"><span className="flex justify-between">{label}<span className="text-mist">{value}</span></span><input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
const Check = ({ label, checked, onChange }) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
const Panel = ({ title, children }) => <fieldset className="glass space-y-4 rounded-2xl p-5"><legend className="sr-only">{title}</legend><h2 className="font-display text-lg">{title}</h2>{children}</fieldset>

export default function ClipEditor({ id, health }) {
  const { data: clip, error, reload } = useLoad(`/clips/${id}`, (c) => isWorking(c.status))
  const [draft, setDraft] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState({ text: '', bad: false })
  const [template, setTemplate] = useState('')
  const [edits, setEdits] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (clip && !dirty) setDraft({ title: clip.title, start: clip.start, end: clip.end, style: clip.style, options: clip.options })
  }, [clip, dirty])
  if (!clip || !draft) return error ? <ErrorNote>{error}</ErrorNote> : <Loading />

  const working = isWorking(clip.status)
  const change = (patch) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true); setMessage({ text: '' }) }
  const style = (patch) => change({ style: { ...draft.style, ...patch } })
  const option = (patch) => change({ options: { ...draft.options, ...patch } })
  const attempt = async (job, done) => {
    try { await job(); setMessage({ text: done }) } catch (e) { setMessage({ text: e.message, bad: true }) }
  }
  const persist = async () => {
    if (Object.keys(edits).length) { await api(`/clips/${id}/transcript`, { method: 'PATCH', json: { edits } }); setEdits({}) }
    if (dirty) { await api(`/clips/${id}`, { method: 'PATCH', json: draft }); setDirty(false) }
  }
  const remove = () => attempt(async () => { await api(`/clips/${id}`, { method: 'DELETE' }); navigate(`/app/projects/${clip.project_id}`) }, 'Deleted.')
  const edit = (i, text) => { setEdits((e) => ({ ...e, [i]: text })); setDirty(true); setMessage({ text: '' }) }
  const words = clip.lines.flatMap((l) => l.words)
  const shown = { ...clip, lines: clip.lines.map((l) => ({ ...l, words: l.words.map((w) => ({ ...w, w: (edits[w.i] ?? w.w).trim() || w.w })) })) }
  const save = () => attempt(async () => { await persist(); reload() }, 'Saved.')
  const exportClip = () => attempt(async () => { await persist(); await api(`/clips/${id}/export`, { method: 'POST' }); reload() }, 'Export started.')
  const addMusic = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const form = new FormData()
    form.set('file', file)
    attempt(async () => { await persist(); await upload(`/clips/${id}/music`, form, () => {}); setDirty(false); reload() }, 'Music added. Export to hear it.')
  }
  const removeMusic = () => attempt(async () => { await persist(); await api(`/clips/${id}/music`, { method: 'DELETE' }); setDirty(false); reload() }, 'Music removed.')
  const saveTemplate = () => attempt(async () => { await api('/templates', { method: 'POST', json: { name: template, style: draft.style } }); setTemplate('') }, 'Template saved.')
  const s = draft.style, o = draft.options

  return (
    <>
      <button type="button" onClick={() => navigate(`/app/projects/${clip.project_id}`)} className="mb-4 flex items-center gap-2 text-sm text-mist hover:text-snow"><LuArrowLeft />{clip.project.title}</button>
      <Title sub="Adjust the clip, check the preview, then export.">Edit clip</Title>
      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <LivePreview clip={shown} style={s} options={o} presets={health.presets} />
          <div className="mx-auto max-w-[320px] space-y-3">
            <div className="flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={save} disabled={working || !dirty}><LuSave />Save</Button>
              <Button className="flex-1" onClick={exportClip} disabled={working}><LuClapperboard />Export MP4</Button>
            </div>
            {working && <Progress value={clip.progress} label={clip.status === 'queued' ? 'Waiting to export' : 'Exporting'} />}
            {message.text && <p role="status" className={`text-sm ${message.bad ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>}
            <ErrorNote>{clip.error}</ErrorNote>
            {confirmDelete
              ? <div className="flex flex-wrap items-center gap-2 text-sm">Delete this clip?<Button size="sm" onClick={remove} disabled={working}>Yes, delete</Button><Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Keep</Button></div>
              : <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)} disabled={working}><LuTrash2 />Delete clip</Button>}
            {clip.exported && !working && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                <p className="text-sm font-medium">Latest export{dirty || clip.status === 'draft' ? ' (older than your changes)' : ''}</p>
                <video key={clip.version} src={`/api/clips/${id}/video?v=${clip.version}`} controls playsInline preload="metadata" className="w-full rounded-2xl bg-black" />
                <a href={`/api/clips/${id}/video?download=1`} download className="btn-primary flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium"><LuDownload />Download MP4</a>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <Panel title="Clip">
            <label className="block text-sm">Title<input className="field mt-1.5" maxLength={70} value={draft.title} onChange={(e) => change({ title: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-4">
              {['start', 'end'].map((k) => <label key={k} className="text-sm capitalize">{k} (seconds)<input type="number" step="0.5" min={0} className="field mt-1.5" value={draft[k]} onChange={(e) => change({ [k]: e.target.value })} /></label>)}
            </div>
            <p className="text-xs text-mist">Changed times take effect in the preview after you save.</p>
          </Panel>
          <Panel title="Transcript">
            <p className="text-xs text-mist">Fix any word the speech model got wrong. One word per box. The preview updates as you type, and changes apply to the exported captions after you save.</p>
            <div className="flex max-h-64 flex-wrap gap-1.5 overflow-y-auto rounded-xl bg-black/20 p-3">
              {words.map((w) => (
                <input key={w.i} aria-label={`Word ${w.i}`} value={edits[w.i] ?? w.w} onChange={(e) => edit(w.i, e.target.value.replace(/\s/g, ''))} maxLength={40}
                  size={Math.max(2, (edits[w.i] ?? w.w).length)} className={`rounded-md border bg-transparent px-1.5 py-1 text-sm ${edits[w.i] !== undefined && edits[w.i] !== w.w ? 'border-violet' : 'border-white/10'}`} />
              ))}
            </div>
          </Panel>
          <Panel title="Captions">
            <Check label="Show captions" checked={o.captions} onChange={(v) => option({ captions: v })} />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Caption style">
              {captionStyles.map((p) => <button type="button" key={p.id} aria-pressed={s.preset === p.id} onClick={() => style({ preset: p.id, ...health.presets[p.id] })}
                className={`h-9 rounded-lg px-4 text-sm ${s.preset === p.id ? 'bg-snow font-medium text-ink' : 'btn-ghost text-mist'}`}>{p.name}</button>)}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm">Font<select className="field mt-1.5" value={s.font} onChange={(e) => style({ font: e.target.value })}>{health.fonts.map((f) => <option key={f}>{f}</option>)}</select></label>
              <label className="text-sm">Text colour<input type="color" className="field mt-1.5 p-1" value={s.color.toLowerCase()} onChange={(e) => style({ color: e.target.value.toUpperCase() })} /></label>
              <label className="text-sm">Highlight colour<input type="color" className="field mt-1.5 p-1" value={s.highlight.toLowerCase()} onChange={(e) => style({ highlight: e.target.value.toUpperCase() })} /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Slider label="Font size" min={40} max={220} value={s.size} onChange={(v) => style({ size: v })} />
              <Slider label="Height from bottom (%)" min={6} max={70} value={s.position} onChange={(v) => style({ position: v })} />
              <Slider label="Outline" min={0} max={20} value={s.outline} onChange={(v) => style({ outline: v })} />
              <Slider label="Shadow" min={0} max={12} value={s.shadow} onChange={(v) => style({ shadow: v })} />
            </div>
            <Check label="Uppercase" checked={s.uppercase} onChange={(v) => style({ uppercase: v })} />
            <div className="flex gap-2"><input className="field" placeholder="Template name" aria-label="Template name" maxLength={40} value={template} onChange={(e) => setTemplate(e.target.value)} /><Button variant="ghost" onClick={saveTemplate} disabled={!template.trim()}>Save as template</Button></div>
          </Panel>
          <Panel title="Video and audio">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm">Framing<select className="field mt-1.5" value={o.framing} onChange={(e) => option({ framing: e.target.value })}><option value="auto">Automatic</option><option value="track">Follow faces</option><option value="center">Centre crop</option><option value="blur">Full frame, blurred background</option></select></label>
              <label className="text-sm">Resolution<select className="field mt-1.5" value={o.resolution} onChange={(e) => option({ resolution: Number(e.target.value) })}><option value={720}>720 × 1280</option><option value={1080}>1080 × 1920</option></select></label>
              <label className="text-sm">Intro title (optional)<input className="field mt-1.5" maxLength={60} value={o.intro} onChange={(e) => option({ intro: e.target.value })} /></label>
              <label className="text-sm">Outro card (optional)<input className="field mt-1.5" maxLength={60} value={o.outro} onChange={(e) => option({ outro: e.target.value })} /></label>
            </div>
            <Check label="Zoom in on key words" checked={o.zoom} onChange={(v) => option({ zoom: v })} />
            <Check label="Normalise audio loudness" checked={o.normalize} onChange={(v) => option({ normalize: v })} />
            <div className="space-y-3 rounded-xl border border-white/10 p-4">
              <p className="text-sm font-medium">Background music</p>
              {o.music ? (
                <>
                  <Slider label="Music volume" min={2} max={100} value={o.music_volume} onChange={(v) => option({ music_volume: v })} />
                  <p className="text-xs text-mist">The music lowers automatically while someone is speaking. It is added when you export.</p>
                  <Button size="sm" variant="ghost" onClick={removeMusic} disabled={working}>Remove music</Button>
                </>
              ) : (
                <label className="block text-sm text-mist">Add a track (MP3, WAV, M4A, OGG or FLAC, up to 30 MB). Use music you have the right to use.
                  <input type="file" accept="audio/*" onChange={addMusic} disabled={working} className="mt-2 block text-xs" /></label>
              )}
            </div>
            <p className="text-xs text-mist">Each clip fades in and out. To join clips with transitions, use "Combine into one reel" on the project page.</p>
            {!health.faces && <p className="text-xs text-amber-200">Face detection is unavailable on this server, so automatic framing uses a centre crop.</p>}
          </Panel>
        </div>
      </div>
    </>
  )
}
