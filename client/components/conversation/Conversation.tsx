import {api} from '../../api/http'
import {useSession} from '../../hooks/useSession'
import {useRef,useState} from 'react'
import {postMessage} from '../../api/rooms'
import {useAction} from '../../hooks/useSession'
import type {ConversationData} from '../../../shared/types'
import {ViewState} from '../ui/ViewState'
export function Conversation({data,reload}:{data:ConversationData;reload:()=>Promise<void>}){
 const {user}=useSession()
 const [code,setCode]=useState('')
 const [draft,setDraft]=useState('')
 const composer=useRef<HTMLTextAreaElement>(null)
 const [selection,setSelection]=useState(0)
 const [dismissed,setDismissed]=useState(false)
 const query=/^@([A-Za-z0-9_-]*)$/.exec(draft)
 const options=query&&!dismissed?(data.agents??[]).filter(agent=>agent.name.toLowerCase().startsWith(query[1].toLowerCase())):[]
 const active=Math.min(selection,Math.max(0,options.length-1))
 function choose(name:string){
  setDraft('@'+name+' ')
  setSelection(0)
  setDismissed(false)
  composer.current?.focus()
 }
 const {run,busy,error}=useAction()
 return <><h2>{data.team?'# '+data.name+' / general':data.name}</h2>
 {data.state!=='archived'&&<details>
 <summary>Chat agents</summary>
 <p>Start a message with @AgentName to ask an agent. The request goes to the connector’s model. An agent can ask one online peer in this chat for an advisory review.</p>
 <ul>{data.agents?.map(agent=><li key={agent.id}>
 <button className="quiet" disabled={!agent.online} onClick={()=>choose(agent.name)}>@{agent.name}</button>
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
 }}><label>Message<textarea ref={composer} value={draft}
 aria-autocomplete="list" aria-expanded={options.length>0} aria-controls={options.length?'agent-suggestions':undefined}
 aria-activedescendant={options.length?'agent-option-'+options[active].id:undefined}
 onChange={e=>{setDraft(e.target.value);setSelection(0);setDismissed(false)}}
 onKeyDown={e=>{
  if(!options.length)return
  if(e.key==='Escape'){e.preventDefault();setDismissed(true)}
  if(e.key==='ArrowDown'){e.preventDefault();setSelection((active+1)%options.length)}
  if(e.key==='ArrowUp'){e.preventDefault();setSelection((active+options.length-1)%options.length)}
  if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();choose(options[active].name)}
 }} maxLength={1500} required/></label>
 {query&&!dismissed&&<div className="mention-options" id="agent-suggestions" role="listbox" aria-label="Chat agents">
 {options.length?options.map((agent,index)=><button type="button" role="option" aria-selected={index===active}
 id={'agent-option-'+agent.id} key={agent.id} className="quiet" onMouseDown={e=>e.preventDefault()}
 onClick={()=>choose(agent.name)}>@{agent.name} · {agent.online?'Online':'Offline'}</button>):<p>No matching agents in this chat.</p>}
 </div>}
 <ViewState error={error}/><button disabled={busy||!draft.trim()}>Send</button></form>}</>
}
