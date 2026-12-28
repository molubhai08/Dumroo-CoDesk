import {useState,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {api} from '../api/http'
import {profile,teamAction} from '../api/teams'
import {useAction,useSession} from '../hooks/useSession'
import {ViewState} from '../components/ui/ViewState'
import type {TeamProfile,Room,Person} from '../../shared/types'
export function TeamPage({id,rooms,people,reload}:{id:number;rooms:Room[];people:Person[];reload:()=>Promise<void>}){
 const [code,setCode]=useState('')
 const [data,setData]=useState<TeamProfile>()
 const {user}=useSession()
 const {run,busy,error}=useAction()
 useEffect(()=>{run(async()=>setData(await profile(id)))},[id])
 function act(action:string,body?:object){
  run(async()=>{await teamAction(id,action,body);setData(await profile(id));await reload()})
 }
 const room=rooms.find(r=>r.team===id)
 if(!data)return <ViewState loading error={error}/>
 return <div className="page-wrap">
 <div className="page-header"><div className="card-row"><div><h2>{data.name}</h2>{data.description&&<p>{data.description}</p>}</div><span className="muted-meta">{data.count} {data.count===1?'member':'members'}</span></div>
 <ViewState error={error}/>
 {data.member&&room&&<div className="actions"><Link className="btn compact-btn" to={'/app?room='+room.id}>Open # general</Link></div>}
 {!data.member&&(data.access==='invited'?<div className="actions"><button className="compact-btn" disabled={busy} onClick={()=>act('decision',{accept:true})}>Accept invitation</button><button disabled={busy} className="secondary compact-btn" onClick={()=>act('decision',{accept:false})}>Decline</button></div>:
 data.access==='requested'?<p>Access requested.</p>:<button className="compact-btn" disabled={busy} onClick={()=>act('request')}>Request invitation</button>)}</div>
 {data.lead===user?.id&&<><section className="card-section"><h3>Invite a teammate by email code</h3>
 <form className="inlineform" onChange={()=>setCode('')} onSubmit={event=>{
  event.preventDefault()
  const email=new FormData(event.currentTarget).get('email')
  run(async()=>{
   setCode('')
   const result=await api<{code:string}>('invitations/team',{email,team:id})
   setCode(result.code)
  })
 }}>
 <label>CoDesk email<input name="email" type="email" required maxLength={254} placeholder="teammate@example.com"/></label>
 <button className="compact-btn" disabled={busy}>Generate invitation code</button>
 </form>
 {code&&<div className="code-box"><p>Visible in Invitations for 24 hours. Share this code directly. No email is sent.</p>
 <div className="inlineform"><input aria-label="Invitation code" readOnly value={code} onFocus={e=>e.target.select()}/>
 <button className="secondary compact-btn" onClick={()=>run(async()=>{await navigator.clipboard.writeText(code)})}>Copy code</button></div></div>}</section>
 <section className="card-section"><h3>Invite an existing colleague</h3><form className="inlineform" onSubmit={e=>{
 e.preventDefault();act('invite',{target:Number(new FormData(e.currentTarget).get('target'))})
 }}><label>Colleague<select name="target" required><option value="">Select a colleague</option>{people.filter(p=>p.id!==user.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="compact-btn" disabled={busy}>Send invitation</button></form>
 {!!data.requests.length&&<ul className="card-list">{data.requests.map(p=><li className="card-row" key={p.id}><strong>{p.name}</strong><button className="compact-btn" disabled={busy} onClick={()=>act('invite',{target:p.id})}>Invite</button></li>)}</ul>}</section></>}</div>
}
