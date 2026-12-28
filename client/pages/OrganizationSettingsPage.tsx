import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useSession } from '../hooks/useSession'
import { loadOrg, issue, addDepartment, assign } from '../api/workspace'
import { Input } from '../components/ui/Input'
import { ViewState } from '../components/ui/ViewState'
export function OrganizationSettingsPage() {
  const { user, refresh } = useSession()
  const { run, error, busy } = useAction()
  const [data, setData] = useState<Awaited<ReturnType<typeof loadOrg>>>()
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  async function reload() { setData(await loadOrg()) }
  useEffect(() => { run(reload) }, [])
  const options = data?.departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)
  return <main><Link to="/app">← {user?.membership?.organization}</Link><h1>Organization settings</h1>
    <ViewState error={error} loading={!data} />
    {data && <>
      <section><h2>Departments</h2>
        {data.departments.length ? <p>{data.departments.map(d => d.name).join(' · ')}</p> : <p>Create a department to start inviting colleagues.</p>}
        {!!user?.membership?.isCreator&&<form className="inlineform" onSubmit={e => {
          e.preventDefault(); const form = e.currentTarget
          run(async () => { await addDepartment(String(new FormData(form).get('name'))); form.reset(); await reload() })
        }}><Input label="Department name" name="name" placeholder="Engineering" /><button disabled={busy}>Add department</button></form>}</section>
      {!!options?.length && <section><h2>Invite a colleague</h2>
        <form className="inlineform" onChange={() => setLink('')} onSubmit={e => {
          e.preventDefault(); const fields = new FormData(e.currentTarget)
          run(async () => { setCopied(false); setLink(''); const result = await issue(String(fields.get('email')), Number(fields.get('department'))); setLink(location.origin + '/invite/' + result.token) })
        }}><Input label="Email" type="email" name="email" maxLength={254} /><label>Department<select name="department">{options}</select></label><button disabled={busy}>Create link</button></form>
        {link && <><p>Share privately. This link expires in 24 hours.</p><div className="inlineform"><input aria-label="Invitation link" readOnly value={link} onFocus={e => e.target.select()} /><button onClick={() => run(async () => { await navigator.clipboard.writeText(link); setCopied(true) })}>{copied ? 'Copied' : 'Copy link'}</button></div></>}
      </section>}
      <section><h2>Members</h2>
        {data.members.map(m => <div className="row" key={m.id}><div><strong>{m.name}</strong><small>{m.email}</small></div>
          <select aria-label={'Department for ' + m.email} disabled={busy || !options?.length} value={m.department || ''} onChange={e => {
            const id = Number(e.target.value)
            run(async () => { await assign(m.id, id); await reload(); await refresh() })
          }}><option value="" disabled>Unassigned</option>{options}</select></div>)}</section></>}</main>
}
