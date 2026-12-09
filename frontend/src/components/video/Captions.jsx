import { WORD_MS } from '../../data/demo.js'

// Neighbouring words of the same kind (key or not) share a row.
function toRows(words) {
  const rows = []
  words.forEach((w, i) => {
    const last = rows.at(-1)
    if (last && last.key === Boolean(w.key)) last.items.push([w, i])
    else rows.push({ key: Boolean(w.key), items: [[w, i]] })
  })
  return rows
}

// Each word has two layers so animations do not overwrite each other:
// the outer span (.w) animates the entrance, the inner one (.t) reacts to speech.
export default function Captions({ words, active, styleId, bottom, wordMs = WORD_MS, vars, extra = '' }) {
  const word = (w, i, size = '') => (
    <span key={i} style={{ '--i': i }}
      className={['w', size, i === active && 'on', i < active && 'said', w.key && 'key'].filter(Boolean).join(' ')}>
      <span className="t">{w.text}</span>
    </span>
  )
  return (
    <div className={`cap cap-${styleId} ${extra}`} style={{ bottom, '--word-ms': `${wordMs}ms`, ...vars }}>
      {/* Re-mount on each new line or style so entrances replay. */}
      <p key={`${styleId}:${words.map((w) => w.text).join(' ')}`}>
        {styleId === 'aesthetic'
          ? toRows(words).map((row, r) => <span key={r} className="row">{row.items.map(([w, i]) => word(w, i, row.key ? 'big' : 'small'))}</span>)
          : words.map((w, i) => word(w, i))}
      </p>
    </div>
  )
}
