import { useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import { Title } from '../../components/app/ui.jsx'
import { api } from '../../lib/api.js'
import { captionStyles } from '../../data/captionStyles.js'
import { LANGUAGES, MODELS } from '../../components/app/NewProjectForm.jsx'

export default function Settings({ user, health, setUser }) {
  const [message, setMessage] = useState({ text: '' })
  const d = user.settings
  const submit = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    try {
      setUser(await api('/me', { method: 'PATCH', json: { name: f.name, settings: f, password: f.password, new_password: f.new_password } }))
      setMessage({ text: 'Settings saved.' })
    } catch (err) { setMessage({ text: err.message, bad: true }) }
  }
  const tools = [['FFmpeg (video processing)', health.ffmpeg, 'Install FFmpeg and add it to PATH'], ['faster-whisper (speech to text)', health.whisper, 'pip install faster-whisper'], ['yt-dlp (YouTube import)', health.youtube, 'pip install yt-dlp'], ['Face detection', health.faces, 'pip install "opencv-python-headless<5"']]
  return (
    <>
      <Title>Settings</Title>
      <form onSubmit={submit} className="glass max-w-2xl space-y-4 rounded-2xl p-6">
        <label className="block text-sm">Name<input name="name" defaultValue={user.name} required maxLength={60} className="field mt-1.5" /></label>
        <div className="grid grid-cols-2 gap-4">
          <label className="text-sm">Default captions<select name="style" defaultValue={d.style || 'aesthetic'} className="field mt-1.5">{captionStyles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="text-sm">Default resolution<select name="resolution" defaultValue={d.resolution || 720} className="field mt-1.5"><option value="720">720p</option><option value="1080">1080p</option></select></label>
          <label className="text-sm">Shortest clip (s)<input name="min_len" type="number" min={5} max={120} defaultValue={d.min_len || 20} className="field mt-1.5" /></label>
          <label className="text-sm">Longest clip (s)<input name="max_len" type="number" min={10} max={180} defaultValue={d.max_len || 60} className="field mt-1.5" /></label>
          <label className="text-sm">Spoken language<select name="language" defaultValue={d.language || 'auto'} className="field mt-1.5">{LANGUAGES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <label className="text-sm">Speech model<select name="model" defaultValue={d.model || 'base'} className="field mt-1.5">{MODELS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <label className="text-sm">Current password<input name="password" type="password" autoComplete="current-password" className="field mt-1.5" /></label>
          <label className="text-sm">New password<input name="new_password" type="password" minLength={8} autoComplete="new-password" className="field mt-1.5" /></label>
        </div>
        <Button type="submit">Save settings</Button>
        {message.text && <p role="status" className={`text-sm ${message.bad ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>}
      </form>
      <h2 className="mt-10 mb-4 font-display text-xl">Processing tools on this server</h2>
      <ul className="max-w-2xl space-y-2">{tools.map(([name, ok, fix]) => <li key={name} className="glass flex flex-wrap justify-between gap-2 rounded-xl p-4 text-sm"><span>{name}</span><span className={ok ? 'text-emerald-300' : 'text-amber-200'}>{ok ? 'Available' : `Not found. ${fix}`}</span></li>)}</ul>
    </>
  )
}
