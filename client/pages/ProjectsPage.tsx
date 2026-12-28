import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {api} from '../api/http'
import {useAction,useSession} from '../hooks/useSession'
import {ViewState} from '../components/ui/ViewState'
type Project={id:number;name:string;description:string;state:string;room:number|null;owner:number}
type Participant={id:number;name:string;department:string|null}
export function ProjectsPage({reload}:{reload:()=>Promise<void>}){
 const [projects,setProjects]=useState<Project[]>()
 const [people,setPeople]=useState<Record<number,Participant[]>>({})
 const {error,busy,run}=useAction()
 const {user}=useSession()
 const admin=user?.membership?.role==='admin'
 async function refresh(){setProjects(await api<Project[]>('projects'))}
 useEffect(()=>{run(refresh)},[])
 return <><h2>Cross-department projects</h2>
 <ViewState loading={!projects} error={error}/>
 {projects?.length===0&&<p>No projects yet. Use Create Team to submit a proposal.</p>}
 {projects?.map(p=><section key={p.id}>
 <h3>{p.name} · {p.state}</h3><p>{p.description}</p>
 <button className="quiet" disabled={busy} onClick={()=>run(async()=>{
  const participants=await api<Participant[]>('projects/'+p.id+'/participants')
  setPeople(old=>({...old,[p.id]:participants}))
 })}>Show participants</button>
 {people[p.id]&&<ul>{people[p.id].map(person=><li key={person.id}>{person.name} · {person.department??'Unassigned'}</li>)}</ul>}
 <div className="actions">
 {p.room&&<Link to={'/app?room='+p.room}>Open shared room</Link>}
 {(admin&&p.state==='pending'?['approve','reject']:p.state==='active'&&(admin||p.owner===user?.id)?['archive']:[]).map(action=>
 <button key={action} disabled={busy} onClick={()=>run(async()=>{
  await api('projects/'+p.id,{action})
  await refresh()
  await reload()
 })}>{action[0].toUpperCase()+action.slice(1)}</button>)}
 </div></section>)}</>
}
