import { useNavigate } from 'react-router-dom'
import { useAction, useSession } from '../hooks/useSession'
import { createOrg } from '../api/workspace'
import { Input } from '../components/ui/Input'
import { ViewState } from '../components/ui/ViewState'
export function OnboardingPage() {
  const { refresh } = useSession()
  const { error, busy, run } = useAction()
  const navigate = useNavigate()
  return <main className="narrow"><h1>Find your workspace</h1>
    <form onSubmit={e => {
      e.preventDefault(); const name = String(new FormData(e.currentTarget).get('name'))
      run(async () => { await createOrg(name); await refresh() })
    }}><Input label="New organization name" name="name" /><button disabled={busy}>Create workspace as admin</button></form>
    <hr /><form onSubmit={e => {
      e.preventDefault(); const link = String(new FormData(e.currentTarget).get('link')).trim()
      run(async () => { const key = link.split('/').pop() || ''; if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Invalid invitation link.'); navigate('/invite/' + key) })
    }}><Input label="Or join with an invitation link" name="link" maxLength={512} /><button className="secondary" disabled={busy}>Review invitation</button></form><ViewState error={error} /></main>
}
