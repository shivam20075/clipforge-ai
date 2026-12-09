import NewProjectForm from '../../components/app/NewProjectForm.jsx'
import ClipCard from '../../components/app/ClipCard.jsx'
import { ErrorNote, Loading, ProjectList, Title } from '../../components/app/ui.jsx'
import { useLoad, isWorking } from '../../lib/useLoad.js'

function Checklist({ health }) {
  const todo = [
    !health.ffmpeg && ['FFmpeg is missing, so videos cannot be processed.', 'winget install Gyan.FFmpeg'],
    !health.whisper && ['Speech-to-text is not installed. Without it, add a subtitle file to every project.', 'py -3.12 -m pip install faster-whisper'],
    !health.faces && ['Face detection is unavailable, so framing uses a centre crop.', 'py -3.12 -m pip install "opencv-python-headless<5"'],
  ].filter(Boolean)
  if (!todo.length) return null
  return (
    <section className="mb-6 rounded-2xl border border-amber-300/30 bg-amber-300/5 p-5" aria-label="Setup checklist">
      <h2 className="font-display text-lg">Finish setting up</h2>
      <ul className="mt-3 space-y-3 text-sm">{todo.map(([text, fix]) => <li key={fix}>{text}<code className="mt-1 block overflow-x-auto rounded-lg bg-black/40 p-2 text-xs">{fix}</code></li>)}</ul>
      <p className="mt-3 text-xs text-mist">Then restart the server. Settings shows the same list.</p>
    </section>
  )
}

export default function Dashboard({ user, health }) {
  const projects = useLoad('/projects', (list) => list.some((p) => isWorking(p.status)))
  const clips = useLoad('/clips', () => projects.data?.some((p) => isWorking(p.status)))
  return (
    <>
      <Title sub="Turn a long recording into captioned vertical clips.">Welcome, {user.name}</Title>
      <Checklist health={health} />
      <NewProjectForm user={user} health={health} />
      <h2 className="mt-12 mb-4 font-display text-xl">Recent projects</h2>
      <ErrorNote>{projects.error}</ErrorNote>
      {projects.data ? <ProjectList projects={projects.data.slice(0, 4)} empty="No projects yet. Add a video above to make your first one." /> : <Loading />}
      <h2 className="mt-12 mb-4 font-display text-xl">Generated clips</h2>
      {clips.data?.length ? <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{clips.data.map((c) => <ClipCard key={c.id} clip={c} />)}</div>
        : <p className="text-mist">Exported clips will appear here.</p>}
    </>
  )
}
