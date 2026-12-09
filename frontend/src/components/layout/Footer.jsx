import Logo from '../ui/Logo.jsx'

export default function Footer() {
  return (
    <footer className="border-t border-white/8">
      <div className="shell flex flex-col gap-4 py-10 text-sm text-mist md:flex-row md:items-center md:justify-between">
        <div className="text-snow"><Logo /></div>
        <p>Only process videos you own or have permission to use.</p>
      </div>
    </footer>
  )
}
