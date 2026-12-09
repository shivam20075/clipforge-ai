import { useState } from 'react'
import { LuClapperboard, LuDownload, LuPlus, LuRefreshCw, LuTrash2 } from 'react-icons/lu'
import Button from '../../components/ui/Button.jsx'
import NewProjectForm from '../../components/app/NewProjectForm.jsx'
import ClipCard from '../../components/app/ClipCard.jsx'
import { ErrorNote, Loading, ProjectList, Progress, Status, Title } from '../../components/app/ui.jsx'
import { api, upload } from '../../lib/api.js'
import { navigate } from '../../lib/router.js'
import { useLoad, isWorking } from '../../lib/useLoad.js'

export const NewProject = (props) => <><Title sub="Add one video. Clips are found and exported automatically.">Create a new project</Title><NewProjectForm {...props} /></>

export function Projects() {
  const { data, error } = useLoad('/projects', (list) => list.some((p) => isWorking(p.status)))
  return <><Title>My projects</Title><ErrorNote>{error}</ErrorNote>{data ? <ProjectList projects={data} empty="No projects yet." /> : !error && <Loading />}</>
}

const busy = (p) => isWorking(p.status) || isWorking(p.reel_status) || p.clips.some((c) => isWorking(c.status))

export function Project({ id }) {
  const { data: project, error, reload } = useLoad(`/projects/${id}`, busy)
  const [problem, setProblem] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [transition, setTransition] = useState('fade')
  if (!project) return error ? <ErrorNote>{error}</ErrorNote> : <Loading />

  const remove = async () => {
    try { await api(`/projects/${id}`, { method: 'DELETE' }); navigate('/app/projects') } catch (e) { setProblem(e.message); setConfirming(false) }
  }
  const join = async () => {
    try { await api(`/projects/${id}/reel`, { method: 'POST', json: { transition } }); setProblem(''); reload() } catch (e) { setProblem(e.message) }
  }
  const more = async () => {
    try { await api(`/projects/${id}/more`, { method: 'POST' }); setProblem(''); reload() } catch (e) { setProblem(e.message) }
  }
  const exportedCount = project.clips.filter((c) => c.exported && c.status === 'ready').length
  const retry = async (e) => {
    e.preventDefault()
    try { await upload(`/projects/${id}/retry`, new FormData(e.target), () => {}); setProblem(''); reload() } catch (err) { setProblem(err.message) }
  }

  return (
    <>
      <Title>{project.title}</Title>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Status value={project.status} />
        {project.status === 'ready' && project.hasSource && <Button size="sm" variant="ghost" onClick={more} disabled={project.clips.some((c) => isWorking(c.status))}><LuPlus />Find more clips</Button>}
        {project.status === 'ready' && project.stage && project.stage !== 'Clips found' && <span className="text-sm text-mist">{project.stage}</span>}
        {confirming
          ? <><span className="text-sm">Delete this project and its files?</span><Button size="sm" onClick={remove}>Yes, delete</Button><Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Keep</Button></>
          : <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}><LuTrash2 />Delete project</Button>}
      </div>
      <div className="space-y-4">
        <ErrorNote>{problem || error}</ErrorNote>
        {isWorking(project.status) && <div className="glass rounded-2xl p-6"><Progress value={project.progress} label={project.stage} /></div>}
        {project.status === 'failed' && (
          <form onSubmit={retry} className="glass space-y-4 rounded-2xl p-6">
            <ErrorNote>{project.error}</ErrorNote>
            <label className="block text-sm">Add a subtitle file (optional)<input type="file" name="subtitles" accept=".srt,.vtt" className="mt-2 block text-xs" /></label>
            <Button type="submit"><LuRefreshCw />Retry</Button>
          </form>
        )}
      </div>
      {project.clips.length > 0 && <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">{project.clips.map((c) => <ClipCard key={c.id} clip={c} />)}</div>}
      {exportedCount >= 2 && (
        <section className="glass mt-8 space-y-4 rounded-2xl p-5">
          <h2 className="font-display text-lg">Combine into one reel</h2>
          <p className="text-sm text-mist">Joins your exported clips in video order, with a transition between each. Export any edited clips first.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block text-sm">Transition
              <select className="field mt-1.5 w-48" value={transition} onChange={(e) => setTransition(e.target.value)}>
                <option value="fade">Crossfade</option><option value="slide">Slide</option><option value="none">Straight cut</option>
              </select></label>
            <Button onClick={join} disabled={isWorking(project.reel_status) || project.clips.some((c) => isWorking(c.status))}><LuClapperboard />{project.reelReady ? 'Make it again' : 'Create reel'}</Button>
          </div>
          {isWorking(project.reel_status) && <Progress value={project.reel_progress} label={project.reel_status === 'queued' ? 'Waiting' : 'Joining clips'} />}
          <ErrorNote>{project.reel_error}</ErrorNote>
          {project.reelReady && !isWorking(project.reel_status) && (
            <div className="max-w-[320px] space-y-3">
              <video key={project.reel_version} src={`/api/projects/${id}/reel?v=${project.reel_version}`} controls playsInline preload="metadata" className="w-full rounded-2xl bg-black" />
              <a href={`/api/projects/${id}/reel?download=1`} download className="btn-primary flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium"><LuDownload />Download reel</a>
            </div>
          )}
        </section>
      )}
      {project.status === 'ready' && !project.clips.length && <p className="text-mist">No clips were found. Try a longer video or a shorter minimum length.</p>}
    </>
  )
}
