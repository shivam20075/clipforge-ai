import { LuArrowRight } from 'react-icons/lu'
import Button from '../components/ui/Button.jsx'
import Reveal from '../components/ui/Reveal.jsx'
import { navigate } from '../lib/router.js'

export default function FinalCta() {
  return (
    <section className="shell pb-24">
      <Reveal>
        <div className="edge relative overflow-hidden rounded-[2rem] bg-panel px-6 py-20 text-center">
          <div className="aurora -bottom-48 left-[12%] h-80 w-80 bg-violet/55" />
          <div className="aurora -bottom-52 right-[12%] h-80 w-80 bg-volt/50" style={{ animationDelay: '-8s' }} />
          <h2 className="h-section relative mx-auto max-w-3xl">Stop Editing for Hours. Start Creating More.</h2>
          <Button size="lg" className="relative mt-9" onClick={() => navigate('/app/new')}>Create Your First Short<LuArrowRight aria-hidden="true" /></Button>
          <p className="relative mt-4 text-sm text-mist">Free to run on your own computer.</p>
        </div>
      </Reveal>
    </section>
  )
}
