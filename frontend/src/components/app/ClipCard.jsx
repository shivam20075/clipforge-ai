import { LuDownload, LuPencil } from 'react-icons/lu'
import Button from '../ui/Button.jsx'
import { Progress, Status } from './ui.jsx'
import { navigate } from '../../lib/router.js'
import { formatTime } from '../../data/demo.js'
import { isWorking } from '../../lib/useLoad.js'

export default function ClipCard({ clip }) {
  return (
    <article className="glass panel-in flex flex-col rounded-2xl p-3">
      <div className="flex aspect-[9/16] items-center justify-center overflow-hidden rounded-xl bg-black/50">
        {clip.exported
          ? <video key={clip.version} src={`/api/clips/${clip.id}/video?v=${clip.version}`} controls preload="metadata" poster={`/api/clips/${clip.id}/thumb?v=${clip.version}`} playsInline className="h-full w-full object-contain" />
          : isWorking(clip.status) ? <div className="skeleton h-full w-full" /> : <span className="px-4 text-center text-sm text-mist">Not exported yet</span>}
      </div>
      <h3 className="mt-3 line-clamp-2 text-sm font-medium">{clip.title}</h3>
      <p className="mt-1 text-xs text-mist">{formatTime(clip.start)}, {Math.round(clip.end - clip.start)} seconds</p>
      <p className="mt-1 mb-3 flex items-center justify-between gap-2 text-xs text-ice"><span>{clip.reason}</span><Status value={clip.status} /></p>
      <div className="mt-auto space-y-2">
        {isWorking(clip.status) && <Progress value={clip.progress} label={clip.status === 'queued' ? 'Waiting' : 'Exporting'} />}
        {clip.error && <p className="text-xs text-rose-300">{clip.error}</p>}
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" className="flex-1" onClick={() => navigate(`/app/clips/${clip.id}`)}><LuPencil />Edit</Button>
          {clip.exported && !isWorking(clip.status) && <a href={`/api/clips/${clip.id}/video?download=1`} download className="btn-primary inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-medium"><LuDownload />MP4</a>}
        </div>
      </div>
    </article>
  )
}
