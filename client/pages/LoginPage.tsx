import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAction, useSession } from '../hooks/useSession'
import { credentials } from '../api/auth'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { ViewState } from '../components/ui/ViewState'
export function LoginPage({ signup = false }) {
  const { refresh } = useSession()
  const { error, busy, run } = useAction()
  const navigate = useNavigate()
  const token = useSearchParams()[0].get('invite') || ''
  const invited = /^[a-f0-9]{64}$/.test(token)
  return <main className="narrow"><h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
    {invited && <p>Use your invited email to review the invitation.</p>}
    <form onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      run(async () => { await credentials(signup, data); await refresh(); navigate(invited ? '/invite/' + token : '/app', { replace: true }) })
    }}>
      {signup && <Input label="Full name" name="name" autoComplete="name" />}
      <Input label="Email" name="email" type="email" maxLength={254} autoComplete="email" />
      <Input label="Password" type="password" name="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 12 : 1} maxLength={256} placeholder={signup ? 'At least 12 characters' : ''} />
      <ViewState error={error} /><Button disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</Button>
    </form><p>{signup ? 'Already registered? ' : 'New to CoDesk? '}<Link to={(signup ? '/login' : '/signup') + (invited ? '?invite=' + token : '')}>{signup ? 'Log in' : 'Sign up'}</Link></p></main>
}
