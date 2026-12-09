import { LuSparkles, LuScissors, LuCaptions, LuScanFace, LuCrop, LuZoomIn, LuDownload } from 'react-icons/lu'
import Reveal from '../components/ui/Reveal.jsx'
import Scene from '../components/video/Scene.jsx'

const Highlights = () => (
  <div className="flex h-24 items-end gap-1" aria-hidden="true">
    {[22, 30, 26, 44, 78, 96, 70, 34, 28, 40, 30, 62, 88, 74, 36, 24, 32, 20].map((h, i) => (
      <span key={i} className={`flex-1 rounded-t ${h > 60 ? 'bg-gradient-to-t from-volt to-violet' : 'bg-white/12'}`} style={{ height: `${h}%` }} />
    ))}
  </div>
)

const Segments = () => (
  <div className="space-y-2 text-xs" aria-hidden="true">
    {[['8%', '34%', '34 s'], ['40%', '48%', '47 s'], ['22%', '28%', '28 s']].map(([l, w, t]) => (
      <div key={t} className="relative h-6 rounded-md bg-white/6"><span className="absolute inset-y-0 flex items-center rounded-md bg-volt/45 px-2" style={{ left: l, width: w }}>{t}</span></div>
    ))}
  </div>
)

const Words = () => (
  <p className="text-center leading-none" aria-hidden="true">
    <span className="block font-['DM_Sans'] text-base tracking-wide">every little</span>
    <span className="block font-['Great_Vibes','CF_Chorus',cursive] text-6xl text-[#ffe9c7]">moment</span>
  </p>
)

const Tracking = () => (
  <div className="relative aspect-video overflow-hidden rounded-xl" aria-hidden="true">
    <Scene />
    <span className="absolute top-[20%] left-[16%] h-[40%] w-[19%] rounded-md border-2 border-ice" />
    <span className="absolute top-[20%] left-[65%] h-[40%] w-[19%] rounded-md border-2 border-white/30" />
  </div>
)

const features = [
  { icon: LuSparkles, title: 'AI Highlight Detection', text: 'Rule-based scoring of the transcript surfaces hooks, lessons and emotional moments. English works best.', Visual: Highlights, span: 'lg:col-span-4' },
  { icon: LuScissors, title: 'Smart Clip Generation', text: 'Cuts on sentence boundaries into 20 to 60 second clips, with adjustable length.', Visual: Segments, span: 'lg:col-span-2' },
  { icon: LuCaptions, title: 'Animated Captions', text: 'Word-timed captions in six original styles, with editable colour, font and position.', Visual: Words, span: 'lg:col-span-3' },
  { icon: LuScanFace, title: 'Face Tracking', text: 'Finds faces and follows the one whose mouth is moving most.', Visual: Tracking, span: 'lg:col-span-3 lg:row-span-2' },
  { icon: LuCrop, title: 'Automatic Reframing', text: 'Converts widescreen to 9:16, with a blurred background when a crop would lose too much.', span: 'lg:col-span-3' },
  { icon: LuZoomIn, title: 'Dynamic Zoom Effects', text: 'Adds a measured push-in on the lines that deserve emphasis.', span: 'lg:col-span-3' },
  { icon: LuDownload, title: 'One-Click Export', text: 'Renders an MP4 with normalised audio, ready for Reels, Shorts and TikTok.', span: 'lg:col-span-3' },
]

export default function Features() {
  return (
    <section id="features" className="relative py-20 lg:py-28">
      <div className="aurora top-1/3 -left-40 h-96 w-96 bg-violet/18" />
      <div className="shell relative">
        <Reveal className="max-w-2xl">
          <h2 className="h-section">The editing work, handled</h2>
          <p className="mt-4 text-lg text-mist">Everything runs on your own computer. The illustrations here are examples.</p>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {features.map(({ icon: Icon, title, text, Visual, span }) => (
            <Reveal key={title} className={span}>
              <article className="glass group flex h-full flex-col rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:border-violet/50 hover:shadow-[0_20px_60px_-30px_rgb(139_92_246/.9)]">
                <div className="flex items-center justify-between">
                  <Icon size={22} className="text-ice transition-transform duration-300 group-hover:scale-115" />
                </div>
                <h3 className="mt-5 font-display text-xl tracking-tight">{title}</h3>
                <p className="mt-2 leading-relaxed text-mist">{text}</p>
                {Visual && <div className="mt-auto pt-6"><Visual /></div>}
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
