import {Link} from 'react-router-dom'
import type {Directory} from '../../shared/types'
export function DepartmentPage({id,data}:{id:number;data:Directory}){
 const department=data.departments.find(d=>d.id===id)
 if(!department)return <p>Department unavailable.</p>
 const teams=data.teams.filter(t=>t.department===id)
 return <><Link to="/app?view=directory">Directory</Link><h2>{department.name}</h2>
 {teams.length?<ul>{teams.map(t=><li className="row" key={t.id}><Link to={'/app?team='+t.id}>{t.name}</Link><span>{t.count} members</span></li>)}</ul>:<p>No teams yet.</p>}</>
}
