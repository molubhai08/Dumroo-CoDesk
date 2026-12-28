import {useEffect,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {api} from '../api/http'
import {useSession,useAction} from '../hooks/useSession'
import {ViewState} from '../components/ui/ViewState'

type Invite={id?:number;legacy?:number;team:number;name:string;organization:string;departmentName:string}

export function InvitationsPage(){
 const {user,refresh}=useSession()
 const navigate=useNavigate()
 const {busy,error,run}=useAction()
 const [items,setItems]=useState<Invite[]>()
 async function load(){setItems(await api<Invite[]>('invitations'))}
 useEffect(()=>{run(load)},[])
 function respond(body:object){
  run(async()=>{
   const result=await api<{team:number|null}>('invitations/team/decision',body)
   if(result.team){
    await refresh()
    navigate('/app?team='+result.team)
   }else await load()
  })
 }
 return <main>
 <Link to={user?.membership?'/app':'/onboarding'}>← Back</Link>
 <h1>Invitations</h1><p>Signed in as {user?.email}</p>
 <form className="inlineform" onSubmit={event=>{
  event.preventDefault()
  respond({code:new FormData(event.currentTarget).get('code')})
 }}>
 <label>Team invitation code<input name="code" required pattern="[a-fA-F0-9]{12}" placeholder="12-character code"/></label>
 <button disabled={busy}>Join team</button></form>
 <ViewState error={error} loading={!items}/>
 {items?.length===0&&<p>No pending team invitations.</p>}
 {items?.map(item=>{
  const target=item.legacy?{legacy:item.legacy}:{id:item.id}
  return <section key={item.team}>
  <h2>{item.name}</h2><p>{item.organization} · {item.departmentName}</p>
  {!user?.membership&&<p>Accepting also joins this workspace and department.</p>}
  <div className="actions"><button disabled={busy} onClick={()=>respond({...target,accept:true})}>Accept</button>
  <button className="quiet" disabled={busy} onClick={()=>respond({...target,accept:false})}>Decline</button></div>
  </section>
 })}
 </main>
}
