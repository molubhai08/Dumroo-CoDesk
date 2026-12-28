import {useCallback,useEffect,useState} from 'react'
import {api} from '../../api/http'
import {useAction} from '../../hooks/useSession'
import {ViewState} from '../ui/ViewState'
import type {IncomingRequest} from '../../../shared/protocol'

const statusLabels:Record<string,string>={
 offered:'Assigned',working:'Working',awaiting_approval:'Awaiting approval',
 completed:'Completed',answered:'Answered',rejected:'Declined',stopped:'Stopped',blocked:'Blocked'
}

export function IncomingRequests({department}:{department:number}){
 const [requests,setRequests]=useState<IncomingRequest[]>()
 const [error,setError]=useState('')
 const [filter,setFilter]=useState('all')
 const {run,busy,error:actionError}=useAction()
 const refresh=useCallback(async()=>{
  const next=await api<IncomingRequest[]>('agents/incoming/'+department)
  setRequests(next)
  setError('')
 },[department])
 useEffect(()=>{
  let active=true
  async function poll(){
   try{
    const next=await api<IncomingRequest[]>('agents/incoming/'+department)
    if(active){setRequests(next);setError('')}
   }catch(cause){if(active)setError(cause instanceof Error?cause.message:'Unable to load requests.')}
  }
  void poll()
  const timer=setInterval(()=>void poll(),2500)
  return ()=>{active=false;clearInterval(timer)}
 },[department])
 function act(id:number,action:string,text?:string){
  void run(async()=>{
   await api('agents/external',{id,action,text})
   await refresh()
  })
 }
 const unread=requests?.filter(request=>request.unread).length??0
 const visible=requests?.filter(request=>filter==='all'||request.state===filter)
 return <section className="card-section" aria-label="Incoming requests">
 <h3>Incoming Requests {unread>0&&<span className="muted-meta" aria-label={unread+' unread requests'}>({unread} unread)</span>}</h3>
 <ViewState loading={!requests&&!error} error={error||actionError}/>
 <label>Status<select value={filter} onChange={event=>setFilter(event.target.value)}>
 <option value="all">All requests</option>
 {Object.entries(statusLabels).map(([state,label])=><option key={state} value={state}>{label}</option>)}
 </select></label>
 {visible?.length===0&&<p>No incoming requests{filter==='all'?' yet':' with this status'}.</p>}
 {visible?.map(request=><article className="card-section" key={request.job}>
 <div className="card-row"><strong>Request #{request.job}</strong><span>{statusLabels[request.state]??request.state}</span></div>
 <p>{request.sourceName} / {request.roomName} · {request.requester}</p>
 <p>{request.question}</p>
 <p className="muted-meta">Claiming agent · {request.agent}</p>
 {request.unread>0&&<button className="quiet" disabled={busy} onClick={()=>act(request.job,'read')}>Mark as read</button>}
 {request.reply&&<div><strong>Sent reply</strong><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{request.reply}</p></div>}
 {request.state==='awaiting_approval'&&<form onSubmit={event=>{
  event.preventDefault()
  act(request.job,'approve',String(new FormData(event.currentTarget).get('reply')??''))
 }}>
 <label>Draft reply<textarea name="reply" defaultValue={request.draft} required maxLength={1500}/></label>
 <button disabled={busy}>Approve &amp; Send</button>
 <button type="button" disabled={busy} onClick={()=>act(request.job,'reject')}>Reject</button>
 <button type="button" disabled={busy} onClick={()=>act(request.job,'stop')}>Stop</button>
 </form>}
 <details><summary>Activity</summary>
 {(JSON.parse(request.events) as string[]).map((event,index)=><p key={index}>{event}</p>)}
 </details>
 </article>)}
 {requests?.length===100&&<p className="muted-meta">Showing the latest 100 requests.</p>}
 </section>
}
