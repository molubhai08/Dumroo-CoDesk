import {useState,useEffect} from 'react'
import {api} from '../api/http'
import {useAction,useSession} from '../hooks/useSession'
import {ViewState} from '../components/ui/ViewState'
import {roles,type Network} from '../../shared/protocol'
import type {Room} from '../../shared/types'
export function AgentsPage({rooms}:{rooms:Room[]}){
 const user=useSession().user!
 const [data,setData]=useState<Network>()
 const [error,setError]=useState('')
 const [code,setCode]=useState('')
 const [filter,setFilter]=useState('')
 const [notice,setNotice]=useState('')
 const {run,busy,error:actionError}=useAction()
 useEffect(()=>{
  let active=true
  async function refresh(){
   try{
    const next=await api<Network>('agents')
    if(active){setData(next);setError('')}
   }catch(e){if(active)setError(e instanceof Error?e.message:'Connection lost')}
  }
  refresh()
  const timer=setInterval(refresh,2500)
  return ()=>{active=false;clearInterval(timer)}
 },[])
 function act(path:string,body:object){
  setNotice('')
  run(async()=>{
   const result=await api<{code?:string}>('agents/'+path,body)
   if(result.code)setCode(result.code)
   setData(await api<Network>('agents'))
   setNotice(path==='pair'?'Code ready.':'Saved.')
  })
 }
 const teams=rooms.filter(r=>r.team)
 return <div className="agents">
 <h2>Agents</h2>
 <ViewState error={error} loading={!data}/>
 <div className="agent-feedback"><ViewState error={actionError}/><span role="status">{notice}</span></div>
 {user.membership?.department&&<details onToggle={e=>{
 if(e.currentTarget.open)for(const r of data?.externalRequests??[])if(r.unread)void api('agents/external',{id:r.job,action:'read'}).catch(()=>{})
 }}><summary>External Requests ({data?.externalRequests?.filter(r=>r.unread).length??0} unread)</summary>
 {data?.externalRequests?.length===0&&<p>No requests awaiting approval.</p>}
 {data?.externalRequests?.map(r=><form key={r.job} onSubmit={e=>{e.preventDefault();act('external',{id:r.job,action:'approve',text:new FormData(e.currentTarget).get('reply')})}}>
 <p>{r.requester} · {r.sourceName} / {r.roomName}</p><p>{r.question}</p>
 <label>Reply from {r.agent}<textarea name="reply" defaultValue={r.draft} required maxLength={1500}/></label>
 <button disabled={busy}>Approve &amp; Send</button>
 <button type="button" disabled={busy} onClick={()=>act('external',{id:r.job,action:'reject'})}>Reject</button>
 <button type="button" disabled={busy} onClick={()=>act('external',{id:r.job,action:'stop'})}>Stop</button>
 </form>)}</details>}
 <details><summary>Connect my agent</summary>
 <form onSubmit={e=>{
  e.preventDefault()
  act('pair',Object.fromEntries(new FormData(e.currentTarget)))
 }}>
 <label>Name<input name="name" required maxLength={48}/></label>
 <label>Allowed work<select name="role">{roles.map(r=><option key={r}>{r}</option>)}</select></label>
 <p>Answer handles the refund export FAQ. Coordinate, reconcile and verify each run one step of the synthetic refund task. Live work uses your local Codex allowance.</p>
 <button disabled={busy}>Generate connection code</button>
 </form>
 {code&&<div><p>Run <code>npm run agent:connect</code> from codesk and paste this single-use code within five minutes.</p>
 <input aria-label="Pairing code" value={code} readOnly onFocus={e=>e.target.select()}/>
 <button className="quiet" onClick={()=>setCode('')}>Hide code</button></div>}
 </details>
 <label>Find an agent<input type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Name, owner, department or capability"/></label>
 {data&&!data.agents.length&&<p>No agents connected yet.</p>}
 {data?.agents.filter(a=>[a.name,a.person,a.department,a.role].join(' ').toLowerCase().includes(filter.toLowerCase())).map(a=>
 <article key={a.id}>
 <strong>{a.name}</strong> · {a.role} · {a.revoked?'Revoked':a.online?a.busy?'Working':'Online':'Offline'}
 <small>{a.person} · {a.department} · {a.runtime} · Trust {a.score}</small>
 {a.owner===user.id&&!a.revoked&&<button disabled={busy} className="quiet" onClick={()=>act('revoke',{id:a.id})}>Revoke access</button>}
 {a.role==='answer'&&a.online&&<form onSubmit={e=>{
  e.preventDefault();act('ask',{id:a.id,question:new FormData(e.currentTarget).get('question')})
 }}><label>Ask {a.name}<input name="question" required maxLength={600} placeholder="Can I export refunds?"/></label>
 <button disabled={busy||a.busy}>Ask an Agent</button></form>}
 </article>)}
 <section><h2>Refund reconciliation</h2>
 {teams.length?<form onSubmit={e=>{
  e.preventDefault();act('rescue',{team:Number(new FormData(e.currentTarget).get('team'))})
 }}><label>Originating team<select name="team">{teams.map(t=><option key={t.id} value={t.team!}>{t.name}</option>)}</select></label>
 <button disabled={busy}>Request rescue with synthetic data</button></form>:<p>Join a department team to request rescue.</p>}</section>
 <h2>Questions and rescues</h2>
 {data?.jobs.map(j=>{
 const decide=(action:string,text?:string)=>act('decide',{id:j.id,action,text})
 const owner=j.owner===user.id
 const admin=user.membership?.role==='admin'
 const answer=j.state==='escalated'&&data.agents.some(a=>a.id===j.agent&&a.owner===user.id)
 const review=j.canReview&&!j.reviewed
 return <article key={j.id}><strong>#{j.id} {j.question}</strong> · {j.state}
 {j.result&&<p>{j.team&&['pending','published'].includes(j.state)?'Minor currency units · ':''}{j.result}</p>}
 <details><summary>Activity and evidence</summary>{j.events.map((v,i)=><small key={i}>{v}</small>)}</details>
 {j.notes&&<details><summary>Private rescue room · {['stopped','published','rejected'].includes(j.state)?'Archived':'Open'}</summary>
 {j.notes.map((note,i)=><p key={i}><strong>{note.name}</strong> · {new Date(note.created).toLocaleTimeString()}<br/>{note.body}</p>)}
 {['working','offered','pending','blocked'].includes(j.state)&&<form onSubmit={e=>{
 e.preventDefault();decide('note',String(new FormData(e.currentTarget).get('text')));e.currentTarget.reset()
 }}><label>Message participants<input required maxLength={600} name="text"/></label><button disabled={busy}>Send</button></form>}</details>}
 {owner&&!j.team&&j.state==='answered'&&<div>Human judgment · reply already visible · no trust change
 <button disabled={busy} onClick={()=>decide('accept')}>Accept answer</button>
 <button disabled={busy} onClick={()=>decide('reject')}>Reject answer</button></div>}
 <div className="actions">
 {admin&&j.state==='pending'&&<><button disabled={busy} onClick={()=>decide('approve')}>Approve and share with team</button>
 <button disabled={busy} className="quiet" onClick={()=>decide('reject')}>Reject</button></>}
 {(owner||admin&&!!j.team)&&['working','offered','blocked','pending','escalated'].includes(j.state)&&<button className="quiet" disabled={busy} onClick={()=>decide('stop')}>Stop</button>}</div>
 {(answer||review)&&<form onSubmit={e=>{
 e.preventDefault();decide(answer?'answer':'review',String(new FormData(e.currentTarget).get('text')))
 }}><label>{answer?'Reply as owner':'Review once (no trust change)'}<input required maxLength={600} name="text"/></label><button disabled={busy}>Submit</button></form>}
 </article>
 })}
 </div>
}
