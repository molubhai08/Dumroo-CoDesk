import {IncomingRequests} from '../components/workspace/IncomingRequests'
import {useSession} from '../hooks/useSession'
import {Link} from 'react-router-dom'
import {Users} from 'lucide-react'
import type {Directory} from '../../shared/types'
export function DepartmentPage({id,data}:{id:number;data:Directory}){
 const {user}=useSession()
 const department=data.departments.find(d=>d.id===id)
 if(!department)return <p>Department unavailable.</p>
 const teams=data.teams.filter(t=>t.department===id)
 return <div className="page-wrap">
  <div className="page-header"><Link className="back-link" to="/app?view=directory">← Directory</Link><h2>{department.name}</h2></div>
  {user?.membership?.department===id&&<IncomingRequests key={id} department={id}/>}
  <section className="card-section"><h3>Teams</h3>
   {teams.length?<ul className="card-list">{teams.map(t=><li className="card-row" key={t.id}><span className="avatar-row"><span className="participant-avatar"><Users size={14}/></span><Link to={'/app?team='+t.id}>{t.name}</Link></span><span className="muted-meta">{t.count} {t.count===1?'member':'members'}</span></li>)}</ul>:<p>No teams yet.</p>}
  </section>
 </div>
}
