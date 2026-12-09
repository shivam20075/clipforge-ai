import { useEffect, useState } from 'react'
import { LuMenu, LuX } from 'react-icons/lu'
import Logo from '../ui/Logo.jsx'
import Button from '../ui/Button.jsx'
import { goToSection, navigate } from '../../lib/router.js'

const links = [['features', 'Features'], ['how-it-works', 'How it works'], ['pricing', 'Pricing']]

export default function Navbar({ route }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => setOpen(false), [route])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const section = (id) => () => { setOpen(false); goToSection(id) }

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ${scrolled || open ? 'border-white/8 bg-ink/85 backdrop-blur-xl' : 'border-transparent'}`}>
      <nav className="shell flex h-16 items-center justify-between" aria-label="Main">
        <button type="button" onClick={section('top')} aria-label="ClipForge AI home"><Logo /></button>
        <div className="hidden items-center gap-8 text-sm text-mist md:flex">
          {links.map(([id, label]) => <button type="button" key={id} onClick={section(id)} className="transition-colors hover:text-snow">{label}</button>)}
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <button type="button" onClick={() => navigate('/login')} className="px-3 text-sm text-mist transition-colors hover:text-snow">Login</button>
          <Button size="sm" onClick={() => navigate('/register')}>Get Started</Button>
        </div>
        <button type="button" className="p-2 md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <LuX size={22} /> : <LuMenu size={22} />}
        </button>
      </nav>
      {open && (
        <div className="panel-in shell flex flex-col items-stretch gap-1 pb-5 md:hidden">
          {links.map(([id, label]) => <button type="button" key={id} onClick={section(id)} className="py-3 text-left text-mist">{label}</button>)}
          <button type="button" onClick={() => navigate('/login')} className="py-3 text-left text-mist">Login</button>
          <Button onClick={() => navigate('/register')} className="mt-2">Get Started</Button>
        </div>
      )}
    </header>
  )
}
