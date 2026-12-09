import { useState } from 'react'
import Button from '../components/ui/Button.jsx'
import { api } from '../lib/api.js'
import { navigate } from '../lib/router.js'

export default function Auth({ mode }) {
  const creating = mode === 'register'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api(`/auth/${mode}`, { method: 'POST', json: Object.fromEntries(new FormData(e.target)) })
      navigate('/app/new')
    } catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <section className="relative flex min-h-[86vh] items-center overflow-hidden pt-20 pb-10">
      <div className="aurora top-1/4 left-1/4 h-96 w-96 bg-violet/25" />
      <div className="shell relative max-w-md">
        <form onSubmit={submit} className="edge glass space-y-4 rounded-3xl p-7">
          <h1 className="font-display text-3xl tracking-tight">{creating ? 'Create your account' : 'Log in'}</h1>
          <p className="text-sm text-mist">Accounts are stored on the computer running ClipForge.</p>
          {creating && <label className="block text-sm">Name<input name="name" required maxLength={60} autoComplete="name" className="field mt-1.5" /></label>}
          <label className="block text-sm">Email<input name="email" type="email" required autoComplete="email" className="field mt-1.5" /></label>
          <label className="block text-sm">Password<input name="password" type="password" required minLength={creating ? 8 : 1} autoComplete={creating ? 'new-password' : 'current-password'} className="field mt-1.5" />{creating && <span className="mt-1 block text-xs text-mist">At least 8 characters</span>}</label>
          {error && <p role="alert" className="panel-in text-sm text-rose-300">{error}</p>}
          <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? 'Please wait' : creating ? 'Create account' : 'Log in'}</Button>
          <p className="text-center text-sm text-mist">{creating ? 'Already registered?' : 'New here?'} <button type="button" className="text-ice underline" onClick={() => navigate(creating ? '/login' : '/register')}>{creating ? 'Log in' : 'Create an account'}</button></p>
        </form>
      </div>
    </section>
  )
}
