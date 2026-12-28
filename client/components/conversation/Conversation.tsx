import {useState} from 'react'
import {postMessage} from '../../api/rooms'
import {useAction} from '../../hooks/useSession'
import type {ConversationData} from '../../../shared/types'
import {ViewState} from '../ui/ViewState'
export function Conversation({data,reload}:{data:ConversationData;reload:()=>Promise<void>}){
 const [draft,setDraft]=useState('')
 const {run,busy,error}=useAction()
 return <><h2>{data.team?'# '+data.name+' / general':data.name}</h2>
 <div className="work-messages">{data.messages.length?data.messages.map(m=><article key={m.id}>
 <strong>{m.name}</strong> <time dateTime={new Date(m.created).toISOString()}>{new Date(m.created).toLocaleString()}</time>
 <div>{m.body}</div></article>):<p>No messages yet. Start the conversation.</p>}</div>
 {data.state==='archived'?<p>Archived project · Read only</p>:<form onSubmit={e=>{
 e.preventDefault()
 run(async()=>{await postMessage(data.id,draft);setDraft('');await reload()})
 }}><label>Message<textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1500} required/></label>
 <ViewState error={error}/><button disabled={busy||!draft.trim()}>Send</button></form>}</>
}
