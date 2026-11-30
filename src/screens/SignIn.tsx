import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Back } from './parts'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const navigate = useNavigate()

  const verify = async () => {
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    if (error) setError("That code didn't work. Check it, or ask for a new one.")
    else navigate('/')
  }

  const send = async () => {
    setError(null)
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your email address.')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false },
    })
    if (error) setError(/not allowed|signups/i.test(error.message) ? "That email hasn't been invited yet." : error.message)
    else setSent(true)
  }

  return (
    <div className="screen">
      <div className="topbar"><Back to="/" /></div>
      <header style={{ paddingTop: '0.25rem' }}><h1>Sign in</h1></header>
      <main style={{ gap: '0.75rem' }}>
        {sent ? (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="quiet">Code from the email</span>
            <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => { setCode(e.target.value); setError(null) }}
              style={{ minHeight: '3.5rem', padding: '0 1rem', borderRadius: 'var(--radius-control)', border: '2px solid var(--line)', background: 'var(--surface)', fontSize: 'var(--size-title)', letterSpacing: '0.3em' }} />
          </label>
        ) : (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="quiet">Your email</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null) }}
              style={{ minHeight: '3.5rem', padding: '0 1rem', borderRadius: 'var(--radius-control)', border: '2px solid var(--line)', background: 'var(--surface)' }} />
          </label>
        )}
        {error && <span role="alert" style={{ color: 'var(--danger)' }}>{error}</span>}
        <span className="quiet">Your training stays on this phone either way. Signing in backs it up and shows it on your laptop.</span>
      </main>
      <footer>
        {sent ? (
          <button type="button" className="main-action" onClick={verify}>Sign in</button>
        ) : (
          <button type="button" className="main-action" onClick={send}>Email me a code</button>
        )}
      </footer>
    </div>
  )
}
