import {Link,useNavigate} from 'react-router-dom'
import {Building2,MailCheck,MessageSquare} from 'lucide-react'
import {direct} from '../api/rooms'
import {useAction,useSession} from '../hooks/useSession'
import type {Directory} from '../../shared/types'
import {ViewState} from '../components/ui/ViewState'
export function DirectoryPage({data,reload}:{data:Directory;reload:()=>Promise<void>}){
 const {user}=useSession()
 const {run,busy,error}=useAction()
 const navigate=useNavigate()
 const others=data.people.filter(p=>p.id!==user?.id)
 return <div className="page-wrap">
  <div className="page-header"><h2>Organization directory</h2><p>Browse departments, review team invitations, or start a direct message.</p></div>
  {!!data.invitations.length&&<section className="card-section"><h3>Team invitations</h3><ul className="card-list">{data.invitations.map(t=><li className="card-row" key={t.id}><span className="avatar-row"><span className="participant-avatar"><MailCheck size={14}/></span><Link to={'/app?team='+t.id}>{t.name}</Link></span><Link className="btn secondary compact-btn" to={'/app?team='+t.id}>Review</Link></li>)}</ul></section>}
  <section className="card-section"><h3>Departments</h3>
   {data.departments.length?<ul className="card-list">{data.departments.map(d=>{
    const count=data.teams.filter(t=>t.department===d.id).length
    return <li className="card-row" key={d.id}><span className="avatar-row"><span className="participant-avatar"><Building2 size={14}/></span><Link to={'/app?department='+d.id}>{d.name}</Link></span><span className="muted-meta">{count} {count===1?'team':'teams'}</span></li>
   })}</ul>:<p>No departments yet.</p>}
  </section>
  <section className="card-section"><h3>People</h3><ViewState error={error}/>
   {others.length?<ul className="card-list">{others.map(p=><li className="card-row" key={p.id}><span className="avatar-row"><span className="participant-avatar">{p.name.slice(0,1).toUpperCase()}</span><strong>{p.name}</strong></span>
   <button className="secondary compact-btn" disabled={busy} onClick={()=>run(async()=>{const {id}=await direct(p.id);await reload();navigate('/app?room='+id)})}><MessageSquare size={14}/>Message</button></li>)}</ul>:<p>No other members yet.</p>}
  </section>
 </div>
}
