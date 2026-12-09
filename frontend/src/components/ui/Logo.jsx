export default function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-lg tracking-tight">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <defs><linearGradient id="cf-mark" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#9b6bff" /><stop offset="1" stopColor="#3d7bff" /></linearGradient></defs>
        <rect width="28" height="28" rx="8" fill="url(#cf-mark)" />
        <path d="M7 9.5 14.5 6 12 12.5zM21 18.5 13.5 22l2.5-6.5z" fill="#fff" />
        <path d="M6.5 18 21.5 10" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      ClipForge AI
    </span>
  )
}
