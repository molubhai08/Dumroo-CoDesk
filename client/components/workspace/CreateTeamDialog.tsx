import {api} from '../../api/http'
import type {Person} from '../../../shared/types'
import {useEffect,useRef,useState} from 'react'
import {useAction,useSession} from '../../hooks/useSession'
import {createTeam} from '../../api/teams'
import {ViewState} from '../ui/ViewState'
export function CreateTeamDialog({close,created,people,proposed}:{close:()=>void;created:(id:number)=>void;people:Person[];proposed:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [kind,setKind]=useState<'department'|'project'>()
 const {user}=useSession()
 const {run,busy,error}=useAction()
 useEffect(()=>{dialog.current?.showModal()},[])
 return <dialog ref={dialog} aria-labelledby="team-title" onCancel={close}>
 <button className="quiet" onClick={close}>Close</button><h2 id="team-title">Create Team</h2>
 {!kind?<div className="team-choices"><button onClick={()=>setKind('department')}>Department Team</button>
 <button onClick={()=>setKind('project')}>Cross-department Collaboration</button></div>:
 <form onSubmit={e=>{
 e.preventDefault()
 const fields=new FormData(e.currentTarget)
 if(kind==='project'){
 run(async()=>{await api('projects',{name:fields.get('name'),description:fields.get('description'),people:fields.getAll('people').map(Number)});proposed()})
 return
 }
 run(async()=>{const {id}=await createTeam(String(fields.get('name')),String(fields.get('description')));created(id)})
 }}>
 {kind==='department'&&<p>Department · {user?.membership?.departmentName||'Unassigned'}</p>}
 <label>{kind==='project'?'Project name':'Team name'}<input name="name" required maxLength={80}/></label>
 <label>Description<textarea name="description" required={kind==='project'} maxLength={500}/></label>
 {kind==='project'&&<label>Participants from other departments<select name="people" multiple required>
 {people.filter(p=>p.id!==user?.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
 </select></label>}
 <ViewState error={error}/>
 <button disabled={busy||!user?.membership?.department}>{kind==='project'?'Submit for approval':'Create department team'}</button>
 {!user?.membership?.department&&<p>Ask your administrator for a department assignment.</p>}
 </form>}
 </dialog>
}
