import {Link} from 'react-router-dom'
import type {Room} from '../../../shared/types'
export function Sidebar({rooms,active,onCreate}:{rooms:Room[];active:number;onCreate:()=>void}){
 return <nav className="work-nav" aria-label="Workspace">
   <Link to="/app?view=directory">Directory</Link><Link to="/app?view=agents">Agents and rescues</Link>
   <button className="quiet" onClick={onCreate}>Create Team</button>
   <h2>Channels</h2>
   {rooms.filter(r=>r.team).map(r=><Link key={r.id} aria-current={active===r.id?'page':undefined} to={'/app?room='+r.id}># {r.name} / general</Link>)}
   <h2>Projects</h2><Link to="/app?view=projects">Proposals and approvals</Link>
   {rooms.filter(r=>r.project).map(r=><Link key={r.id} aria-current={active===r.id?'page':undefined} to={'/app?room='+r.id}>{r.name}</Link>)}
   <h2>Direct messages</h2>
   {rooms.filter(r=>!r.team&&!r.project).map(r=><Link key={r.id} aria-current={active===r.id?'page':undefined} to={'/app?room='+r.id}>{r.name}</Link>)}
 </nav>
}
