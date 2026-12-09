import { LuCheck } from 'react-icons/lu'
import Button from '../components/ui/Button.jsx'
import Reveal from '../components/ui/Reveal.jsx'
import { navigate } from '../lib/router.js'

export default function Pricing() {
  return (
    <section id="pricing" className="shell py-20 lg:py-28">
      <Reveal className="max-w-2xl">
        <h2 className="h-section">Pricing</h2>
        <p className="mt-4 text-lg text-mist">The first version is built to run on your own computer with open-source models. No payments are collected.</p>
      </Reveal>
      <Reveal className="mt-12 grid gap-4 md:grid-cols-[1.35fr_1fr]">
        <article className="edge glass rounded-3xl p-8">
          <h3 className="font-display text-xl">Local</h3>
          <p className="mt-4 font-display text-5xl tracking-tight">Free</p>
          <ul className="mt-7 space-y-3 text-mist">
            {['No paid API keys needed', 'Your videos are processed on your machine', 'Processing speed depends on your hardware'].map((t) => <li key={t} className="flex gap-3"><LuCheck className="mt-1 shrink-0 text-ice" />{t}</li>)}
          </ul>
          <Button className="mt-8" onClick={() => navigate('/app/new')}>Create a project</Button>
        </article>
        <article className="rounded-3xl border border-dashed border-white/15 p-8">
          <h3 className="font-display text-xl">Cloud</h3>
          <p className="mt-4 font-display text-3xl tracking-tight text-mist">Coming soon</p>
          <p className="mt-7 leading-relaxed text-mist">Hosted processing for creators who would rather not run it themselves. Plans and prices are not decided.</p>
          <Button variant="ghost" disabled className="mt-8 cursor-not-allowed opacity-50">Not available yet</Button>
        </article>
      </Reveal>
    </section>
  )
}
