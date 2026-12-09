import { useState } from 'react'
import { LuPause, LuPlay, LuZoomIn } from 'react-icons/lu'
import Scene from '../components/video/Scene.jsx'
import ShortFrame from '../components/video/ShortFrame.jsx'
import Reveal from '../components/ui/Reveal.jsx'
import { captionStyles } from '../data/captionStyles.js'
import { clips, formatTime, loopLength, sourceSeconds } from '../data/demo.js'
import { useClock, useInView, prefersReducedMotion } from '../lib/hooks.js'

const bars = Array.from({ length: 110 }, (_, i) => 18 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)) * 82)
const pct = (s) => (s / sourceSeconds) * 100

export default function ProductPreview() {
  const [clipId, setClipId] = useState(clips[0].id)
  const [styleId, setStyleId] = useState('aesthetic')
  const [zoom, setZoom] = useState(true)
  const [wanted, setWanted] = useState(() => !prefersReducedMotion())
  const [ref, inView] = useInView()
  const clip = clips.find((c) => c.id === clipId)
  const duration = loopLength(clip.lines)
  const [time, setTime] = useClock(duration, wanted && inView)
  const pick = (id) => { setClipId(id); setTime(0) }
  const position = clip.start + (time / duration) * clip.length
  const style = captionStyles.find((s) => s.id === styleId)

  return (
    <section id="preview" ref={ref} className="shell py-20 lg:py-28">
      <Reveal className="max-w-2xl">
        <h2 className="h-section">One recording in. Shorts that look edited.</h2>
        <p className="mt-4 text-lg text-mist">Try the controls. This is an interactive mock-up with sample data, showing how the editor is meant to behave.</p>
      </Reveal>
      <Reveal className="mt-12">
        <div className="edge glass rounded-3xl p-3 sm:p-5">
          <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
            <div className="flex min-w-0 flex-col gap-5">
              <figure>
                <figcaption className="mb-2 flex justify-between text-sm"><span className="font-medium">Original video</span><span className="text-mist tabular-nums">{formatTime(position)} / {formatTime(sourceSeconds)}</span></figcaption>
                <div className="relative aspect-video overflow-hidden rounded-2xl">
                  <Scene mouth={Math.floor(time / 140) % 2 === 0} speaker={clip.speaker} />
                  {/* 9:16 crop window that follows the active speaker */}
                  <div className="absolute top-[4.4%] w-[29.9%] rounded-lg border-2 border-ice shadow-[0_0_0_999px_rgb(7_6_13/.5)] transition-[left] duration-700 ease-[cubic-bezier(.6,0,.2,1)]"
                    style={{ left: clip.speaker === 'left' ? '10.7%' : '59.4%', bottom: '1.1%' }}>
                    <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-ice px-2 py-0.5 text-xs font-medium whitespace-nowrap text-ink">9:16 on speaker</span>
                  </div>
                </div>
              </figure>

              <div>
                <p className="mb-2 text-sm font-medium">Timeline</p>
                <div className="relative h-20 overflow-hidden rounded-xl bg-black/40">
                  <div className="absolute inset-0 flex items-center gap-px px-1" aria-hidden="true">
                    {bars.map((h, i) => <span key={i} className="flex-1 rounded-full bg-white/18" style={{ height: `${h}%` }} />)}
                  </div>
                  {clips.map((c) => (
                    <button type="button" key={c.id} onClick={() => pick(c.id)} aria-label={`Show clip: ${c.title}`} aria-pressed={c.id === clipId}
                      className={`absolute inset-y-1 rounded-lg border transition-colors ${c.id === clipId ? 'border-violet bg-violet/45' : 'border-volt/60 bg-volt/20 hover:bg-volt/40'}`}
                      style={{ left: `${pct(c.start)}%`, width: '8%' }} />
                  ))}
                  <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-snow" style={{ left: `${pct(clip.start) + (time / duration) * 8}%` }} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {clips.map((c) => (
                  <button type="button" key={c.id} onClick={() => pick(c.id)} aria-pressed={c.id === clipId}
                    className={`rounded-xl border p-3 text-left transition hover:-translate-y-0.5 ${c.id === clipId ? 'border-violet/80 bg-violet/12' : 'border-white/8 bg-white/3 hover:border-white/20'}`}>
                    <span className="block text-sm leading-snug font-medium">{c.title}</span>
                    <span className="mt-2 block text-xs text-mist tabular-nums">{formatTime(c.start)}, {c.length} seconds</span>
                    <span className="mt-1 block text-xs text-ice">{c.reason}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mx-auto w-full max-w-[290px]">
              <p className="mb-2 text-sm font-medium">Generated short</p>
              <ShortFrame clip={clip} styleId={styleId} time={time} zoom={zoom} />
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setWanted(!wanted)} className="btn-ghost flex h-9 flex-1 items-center justify-center gap-2 rounded-lg text-sm">{wanted ? <LuPause /> : <LuPlay />}{wanted ? 'Pause' : 'Play'}</button>
                <button type="button" onClick={() => setZoom(!zoom)} aria-pressed={zoom} className={`btn-ghost flex h-9 flex-1 items-center justify-center gap-2 rounded-lg text-sm ${zoom ? 'bg-violet/20' : ''}`}><LuZoomIn />Zoom {zoom ? 'on' : 'off'}</button>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-white/8 pt-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Caption style">
              {captionStyles.map((s) => (
                <button type="button" key={s.id} onClick={() => setStyleId(s.id)} aria-pressed={s.id === styleId}
                  className={`h-9 rounded-lg px-4 text-sm transition-colors ${s.id === styleId ? 'bg-snow font-medium text-ink' : 'btn-ghost text-mist'}`}>{s.name}</button>
              ))}
            </div>
            <p className="mt-3 text-sm text-mist">{style.note}.</p>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
