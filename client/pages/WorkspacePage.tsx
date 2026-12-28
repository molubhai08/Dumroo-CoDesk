import {useCallback,useEffect,useState} from 'react'
import {Link,useNavigate,useSearchParams} from 'react-router-dom'
import {useSession} from '../hooks/useSession'
import {directory} from '../api/teams'
import {conversation,roomList} from '../api/rooms'
import {Sidebar} from '../components/workspace/Sidebar'
import {CreateTeamDialog} from '../components/workspace/CreateTeamDialog'
import {DetailsPanel} from '../components/workspace/DetailsPanel'
import {Conversation} from '../components/conversation/Conversation'
import {ViewState} from '../components/ui/ViewState'
import {ProjectsPage} from './ProjectsPage'
import {AgentsPage} from './AgentsPage'
import {DirectoryPage} from './DirectoryPage'
import {DepartmentPage} from './DepartmentPage'
import {TeamPage} from './TeamPage'
import type {ConversationData,Directory,Room} from '../../shared/types'
export function WorkspacePage(){
 const membership=useSession().user!.membership!
 const [params]=useSearchParams()
 const navigate=useNavigate()
 const room=Number(params.get('room'))||0
 const team=Number(params.get('team'))||0
 const department=Number(params.get('department'))||0
 const [rooms,setRooms]=useState<Room[]>([])
 const [data,setData]=useState<Directory>()
 const [error,setError]=useState('')
 const [roomError,setRoomError]=useState('')
 const [active,setActive]=useState<ConversationData>()
 const [creating,setCreating]=useState(false)
 const [drawer,setDrawer]=useState<'nav'|'details'>()
 const reload=useCallback(async()=>{
   const [nextRooms,nextDirectory]=await Promise.all([roomList(),directory()])
   setRooms(nextRooms);setData(nextDirectory);setError('')
 },[])
 useEffect(()=>{reload().catch(e=>setError(e.message))},[reload])
 const refreshRoom=useCallback(async()=>{if(room)setActive(await conversation(room))},[room])
 useEffect(()=>{
   let current=true
   if(!room)return
   async function poll(){
     try{const result=await conversation(room);if(current){setActive(result);setRoomError('')}}
     catch(e){if(current){setActive(undefined);setRoomError(e instanceof Error?e.message:'Unable to open conversation.')}}
   }
   setRoomError('')
   poll()
   const timer=window.setInterval(()=>{if(!document.hidden)poll()},2500)
   return ()=>{current=false;window.clearInterval(timer)}
 },[room])
 const selected=active?.id===room?active:undefined
 return <div className="work-shell">
 <div className="work-mobile">
 <button className="quiet" aria-expanded={drawer==='nav'} onClick={()=>setDrawer(drawer==='nav'?undefined:'nav')}>Workspace</button>
 <button className="quiet" aria-expanded={drawer==='details'} onClick={()=>setDrawer(drawer==='details'?undefined:'details')}>Details</button></div>
 <aside className={'work-left '+(drawer==='nav'?'open':'')} onClick={e=>{if((e.target as HTMLElement).closest('a'))setDrawer(undefined)}}>
 <h2 className="workspace-name">{membership.organization}</h2><Sidebar rooms={rooms} active={room} onCreate={()=>{setDrawer(undefined);setCreating(true)}}/>
 {membership.role==='admin'&&<p><Link to="/app/settings/organization">Manage departments and members</Link></p>}
 </aside>
 <main className={room?'work-main work-main--room':'work-main'}>
 <ViewState error={error} loading={!data}/>
 {error&&<button onClick={()=>reload().catch(e=>setError(e.message))}>Retry</button>}
 {data&&(room?(selected?<Conversation key={room} data={selected} reload={refreshRoom}/>:<ViewState error={roomError} loading/>):
 params.get('view')==='projects'?<ProjectsPage reload={reload}/>:params.get('view')==='agents'?<AgentsPage rooms={rooms}/>:team?<TeamPage key={team} id={team} rooms={rooms} people={data.people} reload={reload}/>:
 department?<DepartmentPage id={department} data={data}/>:
 <DirectoryPage data={data} reload={reload}/>)}
 </main><aside className={'work-right '+(drawer==='details'?'open':'')}><DetailsPanel data={selected}/></aside>
 {creating&&<CreateTeamDialog departments={data?.departments??[]} people={data?.people??[]} proposed={()=>{setCreating(false);navigate('/app?view=projects')}} close={()=>setCreating(false)} created={id=>{
   setCreating(false);navigate('/app?team='+id);reload().catch(e=>setError(e.message))
 }}/>}
 </div>
}
