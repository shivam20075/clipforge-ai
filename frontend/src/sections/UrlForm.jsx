import { useEffect, useState } from 'react'
import { LuLink, LuSparkles, LuCircleAlert } from 'react-icons/lu'
import Button from '../components/ui/Button.jsx'
import { parseYouTubeUrl } from '../lib/youtube.js'
import { prefersReducedMotion } from '../lib/hooks.js'
import { navigate } from '../lib/router.js'
import { savePendingUrl } from '../lib/api.js'

const samples = ['youtube.com/watch?v=your-podcast', 'youtu.be/your-livestream', 'youtube.com/watch?v=your-tutorial']

function useTypedPlaceholder() {
  const [text, setText] = useState(samples[0])
  useEffect(() => {
    if (prefersReducedMotion()) return
    let tick = 0, which = 0
    const id = setInterval(() => {
      tick += 1
      const s = samples[which]
      setText(s.slice(0, Math.min(tick, s.length)))
      if (tick > s.length + 24) { tick = 0; which = (which + 1) % samples.length }
    }, 70)
    return () => clearInterval(id)
  }, [])
  return text
}

export default function UrlForm() {
  const [value, setValue] = useState('')
  const [result, setResult] = useState(null)
  const placeholder = useTypedPlaceholder()
  const submit = (e) => {
    e.preventDefault()
    const parsed = parseYouTubeUrl(value)
    setResult(parsed)
    if (parsed.ok) { savePendingUrl(parsed.url); navigate('/app/new') }
  }

  return (
    <div className="w-full max-w-xl">
      <form onSubmit={submit} noValidate className="edge glass flex flex-col gap-2 rounded-2xl p-2 sm:flex-row">
        <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
          <LuLink className="shrink-0 text-ice" aria-hidden="true" />
          <span className="sr-only">YouTube video link</span>
          <input id="video-url" type="url" inputMode="url" value={value} placeholder={placeholder}
            onChange={(e) => { setValue(e.target.value); setResult(null) }}
            aria-invalid={result?.ok === false} aria-describedby="url-status"
            className="h-12 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-mist/60" />
        </label>
        <Button type="submit" size="lg" className="h-12"><LuSparkles aria-hidden="true" />Generate Clips</Button>
      </form>
      <div id="url-status" aria-live="polite" className="mt-3 min-h-16 text-sm">
        {result?.ok === false ? <p className="panel-in flex gap-2 text-rose-300"><LuCircleAlert className="mt-0.5 shrink-0" />{result.error}</p>
          : <p className="text-mist">Use videos you own or are authorised to process. You can also upload a file in the dashboard.</p>}
      </div>
    </div>
  )
}
