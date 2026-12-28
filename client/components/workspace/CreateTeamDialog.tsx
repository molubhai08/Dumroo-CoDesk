import {useEffect,useRef,useState} from 'react'
import {useAction,useSession} from '../../hooks/useSession'
import {createTeam} from '../../api/teams'
import {ViewState} from '../ui/ViewState'
export function CreateTeamDialog({close,created}:{close:()=>void;created:(id:number)=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [department,setDepartment]=useState(false)
 const {user}=useSession()
 const {run,busy,error}=useAction()
 useEffect(()=>{dialog.current?.showModal()},[])
 return <dialog ref={dialog} aria-labelledby="team-title" onCancel={close}>
 <button className="quiet" onClick={close}>Close</button><h2 id="team-title">Create Team</h2>
 {!department?<div className="team-choices"><button onClick={()=>setDepartment(true)}>Department Team</button>
 <button disabled>Cross-department Collaboration · Planned</button></div>:
 <form onSubmit={e=>{
 e.preventDefault()
 const fields=new FormData(e.currentTarget)
 run(async()=>{const {id}=await createTeam(String(fields.get('name')),String(fields.get('description')));created(id)})
 }}>
 <p>Department · {user?.membership?.departmentName||'Unassigned'}</p>
 <label>Team name<input name="name" required maxLength={80}/></label>
 <label>Description<textarea name="description" maxLength={500}/></label>
 <ViewState error={error}/>
 <button disabled={busy||!user?.membership?.department}>Create department team</button>
 {!user?.membership?.department&&<p>Ask your administrator for a department assignment.</p>}
 </form>}
 </dialog>
}
