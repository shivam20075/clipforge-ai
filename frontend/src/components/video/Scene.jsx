// Original vector illustration of a two-person recording, used instead of real footage.
import { useId } from 'react'

function Person({ x, skin, shirt, hair, talking }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-62 180c4-48 28-66 62-66s58 18 62 66z" fill={shirt} />
      <rect x="-11" y="92" width="22" height="30" rx="10" fill={skin} />
      <ellipse cx="0" cy="72" rx="28" ry="33" fill={skin} />
      <path d={hair} fill="#171126" />
      <circle cx="-10" cy="73" r="2.4" fill="#171126" />
      <circle cx="10" cy="73" r="2.4" fill="#171126" />
      <ellipse cx="0" cy="88" rx="7" ry={talking ? 4.5 : 1.4} fill="#3a1c32" />
    </g>
  )
}

export default function Scene({ view = 'wide', speaker = 'left', mouth = false, className = '' }) {
  const id = useId()
  const crop = view === 'wide' ? '0 0 320 180' : speaker === 'left' ? '34.2 8 95.6 170' : '190.2 8 95.6 170'
  return (
    <svg viewBox={crop} preserveAspectRatio="xMidYMid slice" className={`block h-full w-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a1a5e" /><stop offset=".55" stopColor="#141033" /><stop offset="1" stopColor="#0d2a63" />
        </linearGradient>
        <radialGradient id={`${id}l`}><stop offset="0" stopColor="#a678ff" stopOpacity=".65" /><stop offset="1" stopColor="#a678ff" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}r`}><stop offset="0" stopColor="#4fa3ff" stopOpacity=".6" /><stop offset="1" stopColor="#4fa3ff" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${id}bg)`} />
      <circle cx="62" cy="52" r="82" fill={`url(#${id}l)`} />
      <circle cx="262" cy="46" r="86" fill={`url(#${id}r)`} />
      {[132, 144, 156, 168, 180].map((x, i) => <rect key={x} x={x} y={34 - (i % 3) * 6} width="5" height={30 + (i % 3) * 12} rx="2.5" fill="#fff" opacity=".1" />)}
      <Person x={82} skin="#e8a987" shirt="#6d45d9" hair="M-31 74c-6-30 8-45 31-45s37 14 31 47c-4-18-10-24-16-28-12 9-30 12-44 9z" talking={speaker === 'left' && mouth} />
      <Person x={238} skin="#b9785a" shirt="#2459c4" hair="M-30 70c-2-27 12-40 30-40s32 13 30 40c-6-16-14-22-30-22s-24 6-30 22z" talking={speaker === 'right' && mouth} />
      <rect y="158" width="320" height="22" fill="#0b0818" />
      {[118, 202].map((x) => (
        <g key={x} stroke="#7c76a0" strokeWidth="3" fill="none">
          <path d={`M${x} 160V128`} /><rect x={x - 6} y="108" width="12" height="22" rx="6" fill="#25203c" />
        </g>
      ))}
    </svg>
  )
}
