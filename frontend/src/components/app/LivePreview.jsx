// Plays the original file with the clip's crop, zoom and captions drawn on top.
import { useEffect, useRef, useState } from 'react'
import { LuPause, LuPlay } from 'react-icons/lu'
import Captions from '../video/Captions.jsx'
import Button from '../ui/Button.jsx'

export default function LivePreview({ clip, style, options, presets }) {
  const video = useRef(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [broken, setBroken] = useState(false)
  const { project, start, end, framing } = clip

  useEffect(() => {
    let frame
    const tick = () => {
      const v = video.current
      if (v) {
        if (v.currentTime >= end || v.currentTime < start - 0.3) v.currentTime = start
        setTime(v.currentTime - start)
      }
      frame = requestAnimationFrame(tick)
    }
    if (playing) tick()
    return () => cancelAnimationFrame(frame)
  }, [playing, start, end])

  const toggle = () => {
    const v = video.current
    if (v.paused) v.play().catch(() => setBroken(true))
    else v.pause()
  }

  const line = [...clip.lines].reverse().find((l) => time >= l.words[0].s - 0.02)
  const showing = line && time < line.end
  const active = showing ? line.words.reduce((n, w, i) => (time >= w.s - 0.02 ? i : n), 0) : 0
  const mode = options.framing === 'auto' ? framing?.mode : options.framing
  const cx = mode === 'track' && framing?.mode === 'track' ? [...framing.keys].reverse().find(([t]) => time >= t)?.[1] ?? 0.5 : 0.5
  const visible = Math.min(0.999, (9 / 16) / ((project.width || 16) / (project.height || 9)))
  const [aspect, setAspect] = useState(16 / 9)
  const shown = Math.min(0.999, (9 / 16) / aspect) || visible
  const x = Math.min(1, Math.max(0, (cx - shown / 2) / (1 - shown))) * 100
  const zoomed = options.zoom && clip.zooms.some(([a, b]) => time >= a && time < b)
  const base = presets[style.preset]
  const tuned = style.outline !== base.outline || style.shadow !== base.shadow
  const vars = { '--c': style.color, '--h': style.highlight, '--f': `"${style.font}"`, '--k': style.size / base.size, '--ow': `${style.outline / 38}em`, '--sh': `${style.shadow / 60}em` }

  return (
    <div>
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-2xl bg-black">
        <video ref={video} src={`/api/projects/${project.id}/source#t=${start}`} playsInline preload="auto"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setBroken(true)}
          onLoadedMetadata={(e) => { setAspect(e.target.videoWidth / e.target.videoHeight); e.target.currentTime = start }}
          className={`h-full w-full transition-[object-position,transform] duration-500 ${mode === 'blur' ? 'object-contain' : 'object-cover'}`}
          style={{ objectPosition: `${x}% 50%`, transform: zoomed ? 'scale(1.09)' : 'none', transformOrigin: '50% 38%' }} />
        {style.preset === 'cinema' && <><div className="absolute inset-x-0 top-0 h-[8%] bg-black" /><div className="absolute inset-x-0 bottom-0 h-[8%] bg-black" /></>}
        {options.captions && showing && (
          <Captions words={line.words.map((w, i) => ({ text: w.w, key: line.keys.includes(i) }))} active={active} styleId={style.preset} bottom={`${style.position}%`}
            wordMs={Math.max(150, Math.round((line.words[active].e - line.words[active].s) * 1000))} vars={vars}
            extra={`${style.uppercase ? 'upper' : 'mixed'} ${tuned ? 'tuned' : ''}`} />
        )}
        {options.intro && time < 2.5 && <p className="absolute inset-x-4 top-[12%] text-center text-lg font-semibold [text-shadow:0_2px_6px_#000]">{options.intro}</p>}
      </div>
      <div className="mt-3 flex justify-center gap-3">
        <Button size="sm" variant="ghost" onClick={toggle} disabled={broken}>{playing ? <LuPause /> : <LuPlay />}{playing ? 'Pause' : 'Play preview'}</Button>
      </div>
      <p className="mx-auto mt-2 max-w-[320px] text-center text-xs text-mist">
        {broken ? 'Your browser cannot play this source format. Export the clip to view it.' : `Live preview. The exported MP4 can differ slightly${mode === 'blur' ? ' and adds a blurred background' : ''}.`}
      </p>
    </div>
  )
}
