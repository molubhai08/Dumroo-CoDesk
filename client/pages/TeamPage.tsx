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
 return <><h2>{data.name}</h2><p>{data.description}</p><p>{data.count} members</p><ViewState error={error}/>
 {data.member&&room&&<Link to={'/app?room='+room.id}>Open # general</Link>}
 {!data.member&&(data.access==='invited'?<div className="actions"><button disabled={busy} onClick={()=>act('decision',{accept:true})}>Accept invitation</button><button disabled={busy} className="secondary" onClick={()=>act('decision',{accept:false})}>Decline</button></div>:
 data.access==='requested'?<p>Access requested.</p>:<button disabled={busy} onClick={()=>act('request')}>Request invitation</button>)}
 {data.lead===user?.id&&<section><h3>Invite a teammate</h3>
 <form onChange={()=>setCode('')} onSubmit={event=>{
  event.preventDefault()
  const email=new FormData(event.currentTarget).get('email')
  run(async()=>{
   setCode('')
   const result=await api<{code:string}>('invitations/team',{email,team:id})
   setCode(result.code)
  })
 }}>
 <label>CoDesk email<input name="email" type="email" required maxLength={254}/></label>
 <button disabled={busy}>Generate invitation code</button>
 </form>
 {code&&<div><p>Visible in Invitations for 24 hours. Share this code directly. No email is sent.</p>
 <input aria-label="Invitation code" readOnly value={code} onFocus={e=>e.target.select()}/>
 <button className="quiet" onClick={()=>run(async()=>{await navigator.clipboard.writeText(code)})}>Copy code</button></div>}
 <h3>Invite an existing colleague</h3><form onSubmit={e=>{
 e.preventDefault();act('invite',{target:Number(new FormData(e.currentTarget).get('target'))})
 }}><label>Colleague<select name="target" required><option value="">Select a colleague</option>{people.filter(p=>p.id!==user.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button disabled={busy}>Send invitation</button></form>
 {!!data.requests.length&&<ul>{data.requests.map(p=><li className="row" key={p.id}>{p.name}<button disabled={busy} onClick={()=>act('invite',{target:p.id})}>Invite</button></li>)}</ul>}</section>}</>
}
