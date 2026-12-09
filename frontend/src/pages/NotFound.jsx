import Button from '../components/ui/Button.jsx'
import { navigate } from '../lib/router.js'

export default function NotFound() {
  return (
    <section className="shell flex min-h-[70vh] flex-col items-center justify-center pt-16 text-center">
      <h1 className="h-section">Page not found</h1>
      <p className="mt-4 text-mist">That address does not match a page.</p>
      <Button className="mt-8" onClick={() => navigate('/')}>Back to the home page</Button>
    </section>
  )
}
