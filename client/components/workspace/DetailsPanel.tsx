import {Link} from 'react-router-dom'
import type {ConversationData} from '../../../shared/types'

export function DetailsPanel({data}:{data?:ConversationData}){
 return <div className="room-details">
 <h2>Participants</h2>
 {data?<><ul>{data.participants.map(person=><li key={person.id}>
 <span className="participant-avatar" aria-hidden="true">{person.name.trim().slice(0,1).toUpperCase()}</span>
 <span>{person.name}</span></li>)}</ul>
 {!!data.agents?.length&&<><h3>Chat agents</h3><ul>{data.agents.map(agent=><li key={agent.id}>
 <span className="participant-avatar chat-avatar--agent" aria-hidden="true">{agent.name.slice(0,1).toUpperCase()}</span>
 <div>{agent.name}<small>{agent.online?'Online':'Offline'}</small></div></li>)}</ul></>}
 {data.team&&<Link to={'/app?team='+data.team}>View team profile</Link>}</>:<p>Open a conversation to see its participants.</p>}</div>
}
