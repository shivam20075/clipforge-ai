// Illustrative sample data for the landing page. Not output from a model.
const line = (text, keys = []) => text.split(' ').map((w, i) => ({ text: w, key: keys.includes(i) }))

export const sourceSeconds = 48 * 60 + 12

export const clips = [
  { id: 'hook', title: 'The hook that changed everything', speaker: 'left', start: 312, length: 34, reason: 'Strong opening hook',
    lines: [line('Nobody tells you this', [0]), line('about your first video', [3]), line('and it matters most', [2])] },
  { id: 'lesson', title: 'One lesson from 200 uploads', speaker: 'right', start: 1104, length: 47, reason: 'Educational value',
    lines: [line('I made two hundred videos', [2, 3]), line('before one thing clicked', [3]), line('edit for the viewer', [3])] },
  { id: 'close', title: 'Why consistency wins', speaker: 'left', start: 2238, length: 28, reason: 'Clear conclusion',
    lines: [line('So the real secret', [3]), line('is showing up again', [1, 3]), line('when nobody is watching', [1])] },
]

export const WORD_MS = 380

export const formatTime = (s) => {
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

// Which line and word are active at a given time.
export function captionAt(lines, time) {
  let index = Math.floor(time / WORD_MS)
  for (const words of lines) {
    if (index < words.length) return { words, active: index }
    index -= words.length
  }
  return { words: lines[0], active: 0 }
}

export const loopLength = (lines) => lines.reduce((n, l) => n + l.length, 0) * WORD_MS
