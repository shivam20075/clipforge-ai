import { useEffect, useState } from 'react'
import { LuLayoutDashboard, LuCirclePlus, LuFolder, LuLayoutTemplate, LuSettings, LuLogOut } from 'react-icons/lu'
import Logo from '../../components/ui/Logo.jsx'
import Button from '../../components/ui/Button.jsx'
import { Loading } from '../../components/app/ui.jsx'
import { api } from '../../lib/api.js'
import { navigate } from '../../lib/router.js'
import Dashboard from './Dashboard.jsx'
import { NewProject, Projects, Project } from './Projects.jsx'
import ClipEditor from './ClipEditor.jsx'
import Templates from './Templates.jsx'
import Settings from './Settings.jsx'

const nav = [['/app', 'Dashboard', LuLayoutDashboard], ['/app/new', 'Create New Project', LuCirclePlus], ['/app/projects', 'My Projects', LuFolder], ['/app/templates', 'Templates', LuLayoutTemplate], ['/app/settings', 'Settings', LuSettings]]

export default function Workspace({ route }) {
  const [session, setSession] = useState({ user: null, health: null, error: '' })
  useEffect(() => {
    Promise.all([api('/me'), api('/health')])
      .then(([user, health]) => setSession({ user, health, error: '' }))
      .catch((e) => (e.status === 401 ? navigate('/login') : setSession((s) => ({ ...s, error: e.message }))))
  }, [])
  const { user, health, error } = session
  const setUser = (u) => setSession((s) => ({ ...s, user: u }))
  const logout = async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); navigate('/') }

  if (error) return <div className="shell flex min-h-screen flex-col items-center justify-center gap-6 text-center"><Logo /><p className="max-w-md text-mist">{error}</p><Button onClick={() => navigate('/')}>Back to the home page</Button></div>
  if (!user) return <div className="shell pt-24"><Loading /></div>

  const [, , section, id] = route.split('/')
  const props = { user, health, setUser }
  const page = !section ? <Dashboard {...props} /> : section === 'new' ? <NewProject {...props} />
    : section === 'projects' ? (id ? <Project key={id} id={id} /> : <Projects />)
    : section === 'clips' ? <ClipEditor key={id} id={id} {...props} />
    : section === 'templates' ? <Templates /> : section === 'settings' ? <Settings {...props} /> : <p className="text-mist">Page not found.</p>

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 z-40 flex flex-col border-white/8 bg-panel/90 backdrop-blur-xl max-lg:border-b lg:h-screen lg:border-r lg:p-4">
        <button type="button" onClick={() => navigate('/')} className="self-start p-4 lg:p-2"><Logo /></button>
        <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:mt-6 lg:flex-col lg:px-0">
          {nav.map(([to, label, Icon]) => {
            const current = to === '/app' ? route === '/app' : route.startsWith(to)
            return <button type="button" key={to} onClick={() => navigate(to)} aria-current={current ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${current ? 'bg-violet/18 text-snow' : 'text-mist hover:bg-white/5 hover:text-snow'}`}><Icon size={17} />{label}</button>
          })}
          <button type="button" onClick={logout} className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-mist hover:text-snow lg:hidden"><LuLogOut />Log out</button>
        </nav>
        <div className="mt-auto hidden border-t border-white/8 pt-3 text-sm lg:block">
          <p className="truncate px-3 text-mist">{user.email}</p>
          <button type="button" onClick={logout} className="mt-1 flex items-center gap-3 px-3 py-2 text-mist hover:text-snow"><LuLogOut />Log out</button>
        </div>
      </aside>
      <main key={route} className="page-in w-full min-w-0 max-w-6xl p-4 py-8 sm:p-8">{page}</main>
    </div>
  )
}
