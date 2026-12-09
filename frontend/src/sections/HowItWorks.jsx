import { LuLink, LuSparkles, LuDownload } from 'react-icons/lu'
import Reveal from '../components/ui/Reveal.jsx'

const steps = [
  [LuLink, 'Paste your video URL', 'Use a link to a video you own or have permission to process, or upload the file.'],
  [LuSparkles, 'AI finds the best moments', 'The transcript is scored for strong hooks, complete thoughts and clear conclusions.'],
  [LuDownload, 'Download your professionally edited shorts', 'Preview each vertical clip, adjust the captions, then export an MP4.'],
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="shell py-20 lg:py-28">
      <Reveal><h2 className="h-section">How it works</h2></Reveal>
      <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
        <span className="absolute top-6 right-[16%] left-6 hidden h-px bg-gradient-to-r from-violet via-volt to-transparent md:block" aria-hidden="true" />
        {steps.map(([Icon, title, text], i) => (
          <li key={title}>
            <Reveal delay={i * 120}>
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-violet/50 bg-panel shadow-[0_0_30px_-6px_rgb(139_92_246/.8)]"><Icon size={20} /></div>
              <h3 className="mt-6 font-display text-xl leading-snug tracking-tight"><span className="text-mist">{i + 1}. </span>{title}</h3>
              <p className="mt-3 max-w-sm leading-relaxed text-mist">{text}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  )
}
