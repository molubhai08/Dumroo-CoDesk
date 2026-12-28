import {Link} from 'react-router-dom'
import type {ConversationData} from '../../../shared/types'
export function DetailsPanel({data}:{data?:ConversationData}){
 return <div><h2>Participants</h2>
 {data?<><ul>{data.participants.map(p=><li key={p.id}>{p.name}</li>)}</ul>
 {data.team&&<Link to={'/app?team='+data.team}>Team profile</Link>}</>:<p>Open a conversation to see its participants.</p>}</div>
}
