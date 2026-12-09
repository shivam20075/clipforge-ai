import { useEffect } from 'react'
import { useRoute } from './lib/router.js'
import Navbar from './components/layout/Navbar.jsx'
import Footer from './components/layout/Footer.jsx'
import Landing from './pages/Landing.jsx'
import Auth from './pages/Auth.jsx'
import NotFound from './pages/NotFound.jsx'
import Workspace from './pages/app/Workspace.jsx'

export default function App() {
  const route = useRoute()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [route])
  if (route === '/app' || route.startsWith('/app/')) return <Workspace route={route} />
  return (
    <>
      <Navbar route={route} />
      <main key={route} className="page-in">
        {route === '/' ? <Landing /> : route === '/login' || route === '/register' ? <Auth mode={route.slice(1)} /> : <NotFound />}
      </main>
      <Footer />
    </>
  )
}
