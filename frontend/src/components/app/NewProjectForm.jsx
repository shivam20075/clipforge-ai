import { useState } from 'react'
import { LuSparkles, LuUpload } from 'react-icons/lu'
import Button from '../ui/Button.jsx'
import { ErrorNote, Progress } from './ui.jsx'
import { upload, takePendingStyle, takePendingUrl } from '../../lib/api.js'
import { useLoad } from '../../lib/useLoad.js'
import { navigate } from '../../lib/router.js'
import { parseYouTubeUrl } from '../../lib/youtube.js'
import { captionStyles } from '../../data/captionStyles.js'

export const LANGUAGES = [['auto', 'Detect automatically'], ['en', 'English'], ['hi', 'Hindi'], ['bn', 'Bengali'], ['ta', 'Tamil'], ['te', 'Telugu'], ['mr', 'Marathi'], ['gu', 'Gujarati'], ['pa', 'Punjabi'], ['ur', 'Urdu'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['pt', 'Portuguese'], ['ar', 'Arabic'], ['id', 'Indonesian']]
export const MODELS = [['tiny', 'Tiny (fastest, least accurate)'], ['base', 'Base (balanced)'], ['small', 'Small (more accurate, about 2 GB RAM)'], ['medium', 'Medium (best, about 5 GB RAM, slow)']]

export default function NewProjectForm({ user, health }) {
  const d = user.settings
  const templates = useLoad('/templates').data || []
  const [url, setUrl] = useState(takePendingUrl)
  const [file, setFile] = useState(null)
  const [style, setStyle] = useState(() => takePendingStyle() || user.settings.style || 'aesthetic')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const form = new FormData(e.target)
    if (!file && !url.trim()) return setError('Paste a YouTube link or choose a video file.')
    if (!file) {
      const parsed = parseYouTubeUrl(url)
      if (!parsed.ok) return setError(parsed.error)
      form.set('url', parsed.url)
    } else {
      if (file.size > health.maxUploadMb * 1024 * 1024) return setError(`Files are limited to ${health.maxUploadMb} MB.`)
      form.set('file', file)
      form.delete('url')
    }
    const template = templates.find((t) => `t${t.id}` === style)
    form.set('style', JSON.stringify(template ? template.style : { preset: style }))
    form.set('authorized', form.get('authorized') ? 'true' : 'false')
    setSent(0)
    try {
      const { id } = await upload('/projects', form, setSent)
      navigate(`/app/projects/${id}`)
    } catch (err) { setError(err.message); setSent(null) }
  }

  return (
    <form onSubmit={submit} className="edge glass space-y-5 rounded-3xl p-5 sm:p-7">
      <label className="block text-sm font-medium">YouTube link
        <input name="url" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!!file || !health.youtube} placeholder="https://www.youtube.com/watch?v=" className="field mt-1.5 disabled:opacity-50" />
        {!health.youtube && <span className="mt-1.5 block text-xs font-normal text-amber-200">YouTube import is off. Install yt-dlp on the server to enable it, or upload the file below.</span>}
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block cursor-pointer rounded-2xl border border-dashed border-white/20 p-4 text-sm transition hover:border-violet">
          <span className="flex items-center gap-2 font-medium"><LuUpload />Upload a video</span>
          <span className="mt-1 block text-mist">MP4, MOV, MKV, WebM or AVI, up to {health.maxUploadMb} MB</span>
          <input type="file" accept="video/*,.mkv" onChange={(e) => setFile(e.target.files[0] || null)} className="mt-3 w-full text-xs" />
        </label>
        <label className="block cursor-pointer rounded-2xl border border-dashed border-white/20 p-4 text-sm transition hover:border-violet">
          <span className="font-medium">Subtitle file {health.whisper ? '(optional)' : '(required)'}</span>
          <span className="mt-1 block text-mist">{health.whisper ? 'SRT or VTT. Without one, speech is transcribed for you.' : 'SRT or VTT. Install faster-whisper to transcribe automatically.'}</span>
          <input type="file" name="subtitles" accept=".srt,.vtt" className="mt-3 w-full text-xs" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Spoken language<select name="language" defaultValue={d.language || 'auto'} className="field mt-1.5">{LANGUAGES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label className="text-sm">Speech model<select name="model" defaultValue={d.model || 'base'} className="field mt-1.5">{MODELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <p className="text-xs text-mist sm:col-span-2">Both apply only when speech is transcribed here, not when you add a subtitle file. Hindi works best with Small or Medium. Clip picking understands English, Hindi and Hinglish.</p>
      </div>
      <label className="block text-sm">Project name (optional)<input name="title" maxLength={120} className="field mt-1.5" /></label>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <label className="text-sm">Shortest (s)<input name="min_len" type="number" min={5} max={120} defaultValue={d.min_len || 20} className="field mt-1.5" /></label>
        <label className="text-sm">Longest (s)<input name="max_len" type="number" min={10} max={180} defaultValue={d.max_len || 60} className="field mt-1.5" /></label>
        <label className="text-sm">Clips<input name="count" type="number" min={1} max={8} defaultValue={3} className="field mt-1.5" /></label>
        <label className="text-sm">Resolution<select name="resolution" defaultValue={d.resolution || 720} className="field mt-1.5"><option value="720">720p (lighter)</option><option value="1080">1080p</option></select></label>
        <label className="col-span-2 text-sm lg:col-span-1">Captions<select value={style} onChange={(e) => setStyle(e.target.value)} className="field mt-1.5">
          {captionStyles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          {templates.map((t) => <option key={t.id} value={`t${t.id}`}>{t.name} (yours)</option>)}
        </select></label>
      </div>
      <label className="flex gap-3 text-sm"><input type="checkbox" name="authorized" required className="mt-0.5" />I own this video or have permission to download and process it.</label>
      <ErrorNote>{error}</ErrorNote>
      {sent !== null && <Progress value={sent} label={file ? 'Uploading' : 'Sending'} />}
      <Button type="submit" size="lg" disabled={sent !== null}><LuSparkles />Generate Clips</Button>
    </form>
  )
}
