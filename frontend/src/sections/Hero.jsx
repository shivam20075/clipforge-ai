import { useState } from 'react'
import { LuPause, LuPlay } from 'react-icons/lu'
import UrlForm from './UrlForm.jsx'
import ShortFrame from '../components/video/ShortFrame.jsx'
import { clips, loopLength } from '../data/demo.js'
import { useClock, useInView, prefersReducedMotion } from '../lib/hooks.js'

function FloatingShort({ clip, styleId, playing, className, delay }) {
  const [time] = useClock(loopLength(clip.lines), playing)
  return (
    <div className={`float absolute ${className}`} style={{ animationDelay: delay }}>
      <ShortFrame clip={clip} styleId={styleId} time={time} className="border border-white/15 shadow-[0_30px_70px_-20px_rgb(0_0_0/.9),0_0_50px_-18px_rgb(120_90_255/.7)]" />
    </div>
  )
}

export default function Hero() {
  const [ref, inView] = useInView({ threshold: 0.05 })
  const [wanted, setWanted] = useState(() => !prefersReducedMotion())
  const playing = wanted && inView
  return (
    <section id="top" ref={ref} className="relative overflow-hidden pt-28 pb-20 lg:pt-36 lg:pb-28">
      <div className="frame-grid absolute inset-0" />
      <div className="aurora -top-40 left-[8%] h-96 w-96 bg-violet/35" />
      <div className="aurora top-24 right-[2%] h-[28rem] w-[28rem] bg-volt/30" style={{ animationDelay: '-7s' }} />
      <div className="shell relative grid items-center gap-14 lg:grid-cols-[1.12fr_.88fr]">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,5.7vw,4.6rem)] leading-[1.02] tracking-[-0.042em]">
            <span className="block">Your Long Videos.</span>
            <span className="block">Our AI.</span>
            <span className="block bg-gradient-to-r from-[#c4a6ff] via-[#94a8ff] to-ice bg-clip-text pb-1 text-transparent">Endless Shorts.</span>
          </h1>
          <p className="mt-6 mb-9 max-w-xl text-lg leading-relaxed text-mist">Turn hours of long-form content into scroll-stopping short videos with AI-powered clipping, dynamic captions, and professional editing.</p>
          <UrlForm />
        </div>
        <div>
          <div className="relative mx-auto h-[360px] w-full max-w-[430px] sm:h-[450px]">
            <FloatingShort clip={clips[1]} styleId="aesthetic" playing={playing} delay="-2s" className="top-14 left-0 w-[37%] -rotate-9 opacity-80" />
            <FloatingShort clip={clips[2]} styleId="aesthetic" playing={playing} delay="-4.5s" className="top-24 right-0 w-[37%] rotate-9 opacity-80" />
            <FloatingShort clip={clips[0]} styleId="aesthetic" playing={playing} delay="0s" className="top-0 left-[23%] z-10 w-[54%]" />
          </div>
          <div className="flex items-center justify-center gap-3 text-xs text-mist">
            <button type="button" onClick={() => setWanted(!wanted)} className="btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-3 text-snow">
              {wanted ? <LuPause /> : <LuPlay />}{wanted ? 'Pause preview' : 'Play preview'}
            </button>
            <span>Illustrated sample, not real output</span>
          </div>
        </div>
      </div>
    </section>
  )
}
