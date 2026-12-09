// A 9:16 short: reframed scene, optional zoom on key words, animated captions.
import Scene from './Scene.jsx'
import Captions from './Captions.jsx'
import { captionStyles } from '../../data/captionStyles.js'
import { captionAt } from '../../data/demo.js'

export default function ShortFrame({ clip, styleId, time, zoom = true, className = '' }) {
  const { words, active } = captionAt(clip.lines, time)
  const style = captionStyles.find((s) => s.id === styleId)
  const punchIn = zoom && words[active]?.key
  return (
    <div className={`relative aspect-[9/16] overflow-hidden rounded-2xl bg-black ${className}`}>
      <div className="absolute inset-0 transition-transform duration-500 ease-out" style={{ transform: punchIn ? (styleId === 'aesthetic' ? 'scale(1.06)' : 'scale(1.14)') : 'scale(1)', transformOrigin: '50% 35%' }}>
        <Scene view="tall" speaker={clip.speaker} mouth={Math.floor(time / 140) % 2 === 0} />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent" />
      {styleId === 'cinema' && <><div className="absolute inset-x-0 top-0 h-[8%] bg-black" /><div className="absolute inset-x-0 bottom-0 h-[8%] bg-black" /></>}
      <Captions words={words} active={active} styleId={styleId} bottom={style.position} />
    </div>
  )
}
