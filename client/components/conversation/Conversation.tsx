import {api} from '../../api/http'
import {useSession} from '../../hooks/useSession'
import {useState} from 'react'
import {postMessage} from '../../api/rooms'
import {useAction} from '../../hooks/useSession'
import type {ConversationData} from '../../../shared/types'
import {ViewState} from '../ui/ViewState'
export function Conversation({data,reload}:{data:ConversationData;reload:()=>Promise<void>}){
 const {user}=useSession()
 const [code,setCode]=useState('')
 const [draft,setDraft]=useState('')
 const {run,busy,error}=useAction()
 return <><h2>{data.team?'# '+data.name+' / general':data.name}</h2>
 {data.state!=='archived'&&<details>
 <summary>Chat agents</summary>
 <p>Start a message with @AgentName to ask an agent. The request goes to the connector’s model. An agent can ask one online peer in this chat for an advisory review.</p>
 <ul>{data.agents?.map(agent=><li key={agent.id}>
 <button className="quiet" disabled={!agent.online} onClick={()=>setDraft('@'+agent.name+' ')}>@{agent.name}</button>
 {' '}{agent.online?'Online':'Offline'}
 {agent.owner===user?.id&&<button className="quiet" disabled={busy} onClick={()=>run(async()=>{await api('agents/revoke',{id:agent.id});setCode('');await reload()})}>Revoke</button>}
 </li>)}</ul>
 <form onSubmit={event=>{
  event.preventDefault()
  const name=new FormData(event.currentTarget).get('name')
  run(async()=>{
   setCode('')
   const result=await api<{code:string}>('rooms/'+data.id+'/pair',{name})
   setCode(result.code)
  })
 }}>
 <label>Agent mention name<input name="name" required maxLength={48} pattern="[A-Za-z0-9_\-]+"/></label>
 <button disabled={busy}>Generate chat connection code</button>
 </form>
 {code&&<p>Use this single-use code with <code>npm run agent:connect</code> within five minutes.
 <input readOnly aria-label="Chat connection code" value={code} onFocus={event=>event.target.select()}/></p>}
 </details>}
 <div className="work-messages">{data.messages.length?data.messages.map(m=><article key={m.id}>
 <strong>{m.name}{m.agent?' · Agent':''}</strong> <time dateTime={new Date(m.created).toISOString()}>{new Date(m.created).toLocaleString()}</time>
 <div>{m.body}</div></article>):<p>No messages yet. Start the conversation.</p>}</div>
 {data.state==='archived'?<p>Archived project · Read only</p>:<form onSubmit={e=>{
 e.preventDefault()
 run(async()=>{await postMessage(data.id,draft);setDraft('');await reload()})
 }}><label>Message<textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1500} required/></label>
 <ViewState error={error}/><button disabled={busy||!draft.trim()}>Send</button></form>}</>
}
