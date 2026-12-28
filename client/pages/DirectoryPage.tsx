import {Link,useNavigate} from 'react-router-dom'
import {direct} from '../api/rooms'
import {useAction,useSession} from '../hooks/useSession'
import type {Directory} from '../../shared/types'
import {ViewState} from '../components/ui/ViewState'
export function DirectoryPage({data,reload}:{data:Directory;reload:()=>Promise<void>}){
 const {user}=useSession()
 const {run,busy,error}=useAction()
 const navigate=useNavigate()
 return <><h2>Organization directory</h2>
 {!!data.invitations.length&&<><h3>Team invitations</h3><ul>{data.invitations.map(t=><li className="row" key={t.id}><Link to={'/app?team='+t.id}>Review invitation to {t.name}</Link></li>)}</ul></>}
 <h3>Departments</h3>
 {data.departments.length?<ul>{data.departments.map(d=><li className="row" key={d.id}><Link to={'/app?department='+d.id}>{d.name}</Link></li>)}</ul>:<p>No departments yet.</p>}
 <h3>People</h3><ViewState error={error}/>
 <ul>{data.people.filter(p=>p.id!==user?.id).map(p=><li className="row" key={p.id}>{p.name}
 <button className="secondary" disabled={busy} onClick={()=>run(async()=>{const {id}=await direct(p.id);await reload();navigate('/app?room='+id)})}>Message</button></li>)}</ul></>
}
