import { useState, useEffect } from 'react'
import { Navigate, useParams, useNavigate, Link } from 'react-router-dom'
import { preview, accept } from '../api/workspace'
import { useSession, useAction } from '../hooks/useSession'
import { ViewState } from '../components/ui/ViewState'
export function InvitationPage() {
  const { token = '' } = useParams()
  const { user, refresh } = useSession()
  const { error, busy, run } = useAction()
  const navigate = useNavigate()
  const [info, setInfo] = useState<Awaited<ReturnType<typeof preview>>>()
  const [problem, setProblem] = useState('')
  useEffect(() => { if (user) preview(token).then(setInfo).catch(e => setProblem(e.message)) }, [token, user])
  if (!user) return <Navigate replace to={'/signup?invite=' + encodeURIComponent(token)} />
  return <main className="narrow"><h1>Workspace invitation</h1>
    <ViewState error={problem || error} loading={!info} />
    {info && <><p>Join {info.organization} in {info.departmentName} as {user.email}.</p>
      <button disabled={busy} onClick={() => run(async () => { await accept(token); await refresh(); navigate('/app') })}>Accept invitation</button></>}
    <p><Link to="/app">Go back</Link></p></main>
}
