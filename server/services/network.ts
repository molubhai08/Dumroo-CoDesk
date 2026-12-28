import {db,one,execute} from '../db/database'
import {token,digest} from './auth'
import {room} from './messaging'
import {membership} from './membership'
import {scope} from './teams'
import {fail} from '../middleware/errors'
import type {User} from '../../shared/types'
import type {Role,Work,Job,Agent} from '../../shared/protocol'
import {sensitive,outsourceCommand,mentionNames} from '../../shared/protocol'
import {events,valid,totalsCommand,totalsPrompt} from './verification'
import {audit} from './audit'
import type WebSocket from 'ws'

const contexts=new Map<number,NonNullable<Work['repository']>>()
export const sockets=new Map<number,WebSocket>()
type Row=Omit<Job,'events'|'reviewed'>&{org:number;department:number;events:string;stage:Role;participants:string}
export function agent(id:number){
 return one<Agent & {org:number;dept:number}>('SELECT a.*,m.department dept FROM agents a JOIN memberships m ON m.user=a.owner AND m.org=a.org WHERE a.id=? AND revoked IS NULL',id)
}
export const pair=db.transaction((user:User,name:string,role:Role,chat?:number)=>{
 const {org,department}=scope(user)
 if(chat){
  if(room(user,chat).state==='archived')fail(409,'Project is archived.')
  if(!/^[A-Za-z0-9_-]+$/.test(name))fail(400,'Use letters, numbers, underscores or hyphens.')
  if(one("SELECT 1 FROM chat_agents c JOIN agents a ON a.id=c.agent WHERE c.room=? AND lower(a.name)=lower(?) AND a.revoked IS NULL AND (a.credential IS NOT NULL OR a.expires>?)",chat,name,Date.now()))fail(409,'That mention name is already in use.')
 }
 if(!chat&&!department)fail(403,'Department assignment required.')
 const code=token()
 const id=execute('INSERT INTO agents(org,owner,name,role,code,expires) VALUES(?,?,?,?,?,?)',org,user.id,name,role,digest(code),Date.now()+300000)
 if(chat)execute('INSERT INTO chat_agents VALUES(?,?)',id,chat)
 audit(user.id,'agent pairing requested',name)
 return code
})
export const redeem=db.transaction((code:string,chatOnly=false)=>{
 const secret=token()
 const found=one<{id:number;role:Role}>('SELECT id,role FROM agents WHERE code=? AND expires>? AND revoked IS NULL',digest(code),Date.now())
 if(!found||chatOnly&&!chatBinding(found.id))fail(403,'Invalid or expired connection code.')
 execute('UPDATE agents SET code=NULL,credential=? WHERE id=?',digest(secret),found.id)
 return {...found,secret}
})
export function load(id:number){
 return one<Row>('SELECT * FROM jobs WHERE id=?',id)??fail(404,'Task unavailable.')
}
function busy(id:number){
 return !!one("SELECT id FROM jobs WHERE agent=? AND state IN ('offered','working')",id)
}
function log(job:Row,message:string){
 if(job.state!=='working'&&job.state!=='offered')contexts.delete(job.id)
 job.events=JSON.stringify([...JSON.parse(job.events),new Date().toISOString()+' · '+message])
 execute('UPDATE jobs SET events=?,state=?,agent=?,stage=?,result=?,participants=? WHERE id=?',
 job.events,job.state,job.agent,job.stage,job.result,job.participants,job.id)
}
function allowedMember(team:number,user:number){
 return !!one('SELECT user FROM team_people WHERE team=? AND user=?',team,user)
}
export function network(user:User){
 const {org}=scope(user)
 const agents=(db.prepare(`SELECT a.id,a.owner,a.name,a.role,a.score,a.runtime,a.revoked,u.name person,d.name department
 FROM agents a JOIN users u ON u.id=a.owner JOIN memberships m ON m.user=u.id
 JOIN departments d ON d.id=m.department WHERE a.org=? AND a.credential IS NOT NULL AND (revoked IS NULL OR a.owner=?)`).all(org,user.id) as Agent[])
 .map(a=>({...a,online:sockets.has(a.id),busy:busy(a.id)}))
 const jobs=(db.prepare('SELECT * FROM jobs WHERE org=? AND (owner=? OR id NOT IN (SELECT job FROM external_requests)) ORDER BY id DESC').all(org,user.id) as Row[])
 .filter(j=>j.owner===user.id||user.membership?.role==='admin'&&j.team||
 agents.some(a=>a.owner===user.id&&JSON.parse(j.participants).includes(a.id))||
 j.team&&j.state==='published'&&allowedMember(j.team,user.id))
 .map(j=>({id:j.id,owner:j.owner,team:j.team,state:j.state,question:j.question,agent:j.agent,
 result:j.result,events:JSON.parse(j.events),reviewed:!!one('SELECT job FROM reviews WHERE job=?',j.id),
 canReview:j.owner===user.id&&['published','completed'].includes(j.state)&&!ownsWork(j,user.id),
 notes:j.team&&JSON.parse(j.participants).length>=2&&(j.owner===user.id||user.membership?.role==='admin'||
 agents.some(a=>a.owner===user.id&&JSON.parse(j.participants).includes(a.id)))?
 db.prepare('SELECT u.name,n.body,n.created FROM rescue_notes n JOIN users u ON u.id=n.author WHERE n.job=? ORDER BY n.rowid').all(j.id):undefined}))
 const externalRequests=db.prepare(`SELECT x.job,x.roomName,x.sourceName,x.draft,j.question,u.name requester,a.name agent,
 NOT EXISTS(SELECT 1 FROM external_reads r WHERE r.job=x.job AND r.user=?) unread
 FROM external_requests x JOIN jobs j ON j.id=x.job JOIN users u ON u.id=j.owner JOIN agents a ON a.id=j.agent
 WHERE j.org=? AND x.target=? AND j.state='awaiting_approval' ORDER BY x.job DESC`).all(user.id,org,user.membership?.department??null)
 return {agents,jobs,externalRequests}
}
function ownsWork(job:Row,user:number){
 return [job.agent,...JSON.parse(job.participants)].some(id=>one('SELECT 1 FROM agents WHERE id=? AND owner=?',id,user))
}
function transmit(job:Row){
 const input=job.question===totalsCommand&&!job.team?totalsPrompt:job.question
 const socket=sockets.get(job.agent)
 if(!socket||socket.readyState!==1)fail(409,'Agent offline.')
 const binding=chatBinding(job.agent)
 const x=external(job.id)
 if(x){
  socket.send(JSON.stringify({outsource:true,sourceDepartment:x.sourceName,targetDepartment:x.targetName,id:job.id,offer:job.state==='offered',role:'answer',input,repository:job.state==='working'?contexts.get(job.id):undefined}))
  return
 }
 const review=!!one('SELECT 1 FROM chat_agent_handoffs WHERE job=?',job.id)
 const departments=binding&&!review
  ?(db.prepare('SELECT id,name FROM departments WHERE org=? ORDER BY name').all(job.org) as {id:number;name:string}[])
   .filter(d=>d.id!==job.department).map(d=>d.name):undefined
 const payload:Work={departments,repository:job.state==='working'?contexts.get(job.id):undefined,chat:!!binding,
 peers:binding?chatAgents(binding.room).filter(a=>a.id!==job.agent&&a.online&&!busy(a.id)).map(a=>a.name):undefined,
 review,id:job.id,offer:job.state==='offered',role:job.stage,
 input:job.team?JSON.stringify({events,previous:job.result}):input}
 socket.send(JSON.stringify(payload))
}
function select(job:Row,role:Role,requested?:number){
 const prior:number[]=JSON.parse(job.participants)
 const candidates=(db.prepare('SELECT id FROM agents WHERE org=? AND role=? AND revoked IS NULL AND id NOT IN (SELECT agent FROM chat_agents)').all(job.org,role) as {id:number}[])
 .map(row=>agent(row.id)!).filter(a=>a&&sockets.has(a.id)&&!busy(a.id)&&(!requested||a.id===requested)&&
 (!job.team||a.dept===job.department)&&!prior.some(id=>agent(id)?.owner===a.owner))
 const rank=(a:typeof candidates[number])=>(job.team&&allowedMember(job.team,a.owner)?1000:0)+a.score
 const best=candidates.sort((a,b)=>rank(b)-rank(a)||a.id-b.id)[0]
 job.stage=role
 if(!best){
  if(!prior.length)fail(409,'No available agent with this permission.')
  job.state='blocked'
  log(job,'No available '+role+' agent in this department. Human help required.')
  return
 }
 job.agent=best.id
 job.state='offered'
 log(job,'Offered to '+best.name+' · '+role+' · '+(job.team?(allowedMember(job.team,best.owner)?'same team':'department fallback'):'direct question')+' · available · trust '+best.score)
 transmit(job)
}
export const start=db.transaction((user:User,team:number|null,question:string,target?:number)=>{
 const {org,department}=scope(user)
 if(team&&(!department||!allowedMember(team,user.id)||!one('SELECT id FROM teams WHERE org=? AND department=? AND id=?',org,department,team)))fail(403,'Team access required.')
 const id=execute('INSERT INTO jobs(owner,org,department,team,question) VALUES(?,?,?,?,?)',user.id,org,department,team,question)
 select(load(id),team?'coordinate':'answer',target)
 return id
})
function chatBinding(agent:number){
 return one<{room:number}>('SELECT room FROM chat_agents WHERE agent=?',agent)
}
export function chatAgents(roomId:number){
 return (db.prepare(`SELECT a.id,a.name,a.owner FROM chat_agents c JOIN agents a ON a.id=c.agent
 WHERE c.room=? AND a.revoked IS NULL AND a.credential IS NOT NULL ORDER BY a.name`).all(roomId) as {id:number;name:string;owner:number}[])
 .map(a=>({...a,online:sockets.has(a.id)}))
}
export function mentionedAgents(roomId:number,body:string){
 const names=mentionNames(body)
 return names.length?chatAgents(roomId).filter(a=>names.includes(a.name.toLowerCase())):[]
}
export function mention(user:User,roomId:number,body:string,repo?:Work['repository']){
 const targets=mentionedAgents(roomId,body)
 if(!targets.length)return
 const question=targets.length===1?body.replace(new RegExp('^@'+targets[0].name+'\\s+','i'),''):body
 const unavailable=targets.find(a=>!a.online||busy(a.id)||sockets.get(a.id)?.readyState!==1)
 if(unavailable)fail(409,'@'+unavailable.name+' is offline or busy. Remove the mention or try again shortly.')
 const {org,department}=scope(user)
 const jobs=targets.map(target=>{
  const id=execute("INSERT INTO jobs(owner,org,department,question,state,stage,agent) VALUES(?,?,?,?,'offered','answer',?)",user.id,org,department,question,target.id)
  if(repo)contexts.set(id,repo)
  return load(id)
 })
 jobs.forEach(transmit)
}
function handoff(job:Row,roomId:number,answer:string){
 // Only explicit HELP requests delegate. Review replies cannot start another round.
 if(!answer.startsWith('HELP ')||one('SELECT 1 FROM chat_agent_handoffs WHERE job=?',job.id))return
 const body=answer.slice(5)
 const names=mentionNames(body)
 const peers=chatAgents(roomId)
 const question=body.replace(/^(?:@[\w-]+\s+)+/,'').trim()
 if(!question)return
 for(const name of names){
  const target=peers.find(a=>a.id!==job.agent&&a.name.toLowerCase()===name)
  if(!target||!target.online||busy(target.id)){
   execute('INSERT INTO chat_agent_replies(room,agent,body,created) VALUES(?,?,?,?)',roomId,job.agent,
    'I could not reach @'+name+' for review. A person can review this request.',Date.now())
   continue
  }
  const id=execute("INSERT INTO jobs(owner,org,department,question,state,stage,agent) VALUES(?,?,?,?,'offered','answer',?)",
   job.owner,job.org,job.department,question,target.id)
  execute('INSERT INTO chat_agent_handoffs(job,parent) VALUES(?,?)',id,job.id)
  const repo=contexts.get(job.id)
  if(repo)contexts.set(id,repo)
  transmit(load(id))
 }
}
function score(id:number,delta:number){
 execute('UPDATE agents SET score=max(-100,min(100,score+?)) WHERE id=?',delta,id)
}
export const respond=db.transaction((id:number,jobId:number,action:string,result='')=>{
 const a=agent(id)
 const job=load(jobId)
 if(!a||job.agent!==id||a.org!==job.org||job.team&&a.dept!==job.department)fail(403,'Assignment unavailable.')
 const x=external(jobId)
 if(x&&a.dept!==x.target)fail(403,'Receiving department required.')
 if(x&&action==='accept'&&job.state==='offered')audit(a.owner,'external request claimed',String(jobId))
 if(action==='accept'&&job.state==='offered'){
  job.state='working'
  job.participants=JSON.stringify([...JSON.parse(job.participants),id])
  log(job,a.name+' accepted'+(job.stage==='reconcile'?' · private rescue opened':''))
  transmit(job)
  return
 }
 if(!['working','offered'].includes(job.state))fail(409,'Task closed.')
 if(action==='error'||action==='decline'){
  job.state='blocked';log(job,a.name+' unavailable. Human help required.');return
 }
 if(job.state!=='working'||action!=='deliver')fail(409,'Accept first.')
 if(!job.team&&job.stage==='answer'&&job.question===totalsCommand){
  if(!valid('verify',result)){
   job.state='rejected'
   score(id,-5)
   log(job,'Independent totals check failed. Trust -5 (floor -100).')
   return
  }
  job.state='completed'
  job.result=JSON.stringify(JSON.parse(result))
  const binding=chatBinding(id)
  if(x)publishExternal(job,x,job.result)
  else if(binding){
   if(one("SELECT 1 FROM projects WHERE room=? AND state='archived'",binding.room))fail(409,'Conversation is archived.')
   execute('INSERT INTO chat_agent_replies(room,agent,body,created) VALUES(?,?,?,?)',binding.room,id,job.result,Date.now())
  }
  log(job,'Independent totals check passed. No trust change.')
  return
 }
 if(x){
  const needs=/^NEEDS_APPROVAL(?:\s*:|\s*$)/i
  if(needs.test(result.trim())||sensitive(job.question)||!result.trim()||result==='ESCALATE'){
   execute('UPDATE external_requests SET draft=? WHERE job=?',result.trim().replace(needs,'').trim(),jobId)
   job.state='awaiting_approval'
  }else{
   const refs=contexts.get(jobId)?.files.map(f=>f.url).join('\n')
   publishExternal(job,x,result+(refs?'\n'+refs:''))
   job.state='answered'
  }
  log(job,'External request '+job.state)
  return
 }
 if(job.stage==='answer'&&result.startsWith('OUTSOURCE ')){
  routeAgentOutsource(job,result)
  return
 }
 if(job.stage==='answer'){
  job.state=result==='ESCALATE'||!result.trim()?'escalated':'answered'
  job.result=job.state==='answered'?result:''
  const chat=chatBinding(id)
  if(chat&&!one("SELECT r.id FROM rooms r LEFT JOIN projects p ON p.room=r.id WHERE r.id=? AND coalesce(p.state,'')<>'archived'",chat.room))
   fail(409,'Conversation is archived.')
  const repo=contexts.get(job.id)
  const references=repo&&job.result&&!job.result.startsWith('HELP ')
   ?'\nSources inspected:\n'+repo.files.map(f=>f.url).join('\n'):''
  if(chat)execute('INSERT INTO chat_agent_replies(room,agent,body,created) VALUES(?,?,?,?)',
   chat.room,id,job.result+references||'I could not answer this request.',Date.now())
  if(chat&&job.result)handoff(job,chat.room,job.result)
  log(job,a.name+' · '+job.state)
  return
 }
 if(!valid(job.stage,result)){
  job.state='rejected';score(id,-5)
  log(job,a.name+' submitted incorrect '+job.stage+' data. Independent check failed. Trust −5. Rescue archived.')
  return
 }
 job.result=result
 log(job,a.name+' delivered '+result+' · independent check passed')
 if(job.stage==='coordinate'){
  const ids:string[]=JSON.parse(result)
  if(new Set(ids).size===ids.length){
   select(job,'verify')
   return
  }
  log(job,'Duplicate completed event detected. Reconciliation capability required. Rescue requested.')
  select(job,'reconcile')
 }else if(job.stage==='reconcile')select(job,'verify')
 else{
  job.state='pending'
  log(job,'Totals verified in minor currency units. Awaiting administrator approval.')
 }
})
export function disconnect(id:number){
 sockets.delete(id)
 for(const row of db.prepare("SELECT * FROM jobs WHERE agent=? AND state IN ('offered','working')").all(id) as Row[]){
  row.state='blocked';log(row,'Disconnected. Delivery suspended.')
 }
}
export function revoke(user:User,id:number){
 const a=agent(id)
 if(!a||a.owner!==user.id)fail(403,'Owner required.')
 execute('UPDATE agents SET revoked=?,code=NULL WHERE id=?',Date.now(),id)
 const socket=sockets.get(id)
 disconnect(id)
 socket?.terminate()
 audit(user.id,'agent revoked',String(id))
}
export const decide=db.transaction((user:User,id:number,action:string,text:string)=>{
 if(external(id)&&!['accept','reject','review'].includes(action))fail(403,'Use the receiving department queue.')
 const j=load(id)
 const {org,role}=scope(user)
 const ids:number[]=JSON.parse(j.participants)
 if(org!==j.org)fail(403,'Workspace unavailable.')
 if(action==='note'&&j.team&&ids.length>=2&&text.trim()&&['working','offered','pending','blocked'].includes(j.state)&&
   (j.owner===user.id||role==='admin'||ids.some(i=>agent(i)?.owner===user.id))){
  execute('INSERT INTO rescue_notes VALUES(?,?,?,?)',id,user.id,text,Date.now())
  audit(user.id,'rescue note',String(id))
  return
 }else if(action==='answer'&&j.state==='escalated'&&agent(j.agent)?.owner===user.id&&text.trim()){
  j.state='answered';j.result=text
 }else if(action==='stop'&&(j.owner===user.id||role==='admin'&&j.team)&&['offered','working','blocked','pending','escalated'].includes(j.state)){
  j.state='stopped'
  if(chatBinding(j.agent))sockets.get(j.agent)?.send(JSON.stringify({closed:id}))
 }else if(['approve','reject'].includes(action)&&role==='admin'&&j.state==='pending'&&j.team){
  j.state=action==='approve'?'published':'rejected'
  if(action==='approve'){
   const room=one<{id:number}>('SELECT id FROM rooms WHERE team=?',j.team)!
   execute('INSERT INTO messages(room,sender,body,created) VALUES(?,?,?,?)',room.id,user.id,'Approved refund report #'+id+' (minor units) '+j.result,Date.now())
   for(const participant of ids){
    const actor=agent(participant)
    if(!actor)continue
    const credit=db.prepare('INSERT OR IGNORE INTO verified_refunds VALUES(?,?)').run(actor.owner,id)
    if(credit.changes){
     score(participant,5)
     log(j,actor.name+' · first accepted refund contribution · trust +5')
    }
   }
  }
 }else if(!j.team&&j.state==='answered'&&j.owner===user.id&&['accept','reject'].includes(action)){
  j.state=action==='accept'?'completed':'rejected'
  log(j,'Requester human judgment: '+action+'. No trust change.')
  audit(user.id,action,String(id))
  return
 }else if(action==='review'){
  if(j.owner!==user.id||ownsWork(j,user.id))fail(403,'Only a requester who does not own the work may review.')
  if(!['published','completed'].includes(j.state))fail(409,'Complete the task before reviewing.')
  if(!text.trim())fail(400,'Enter a review.')
  if(one('SELECT 1 FROM reviews WHERE job=?',id))fail(409,'Task already reviewed.')
  execute('INSERT INTO reviews VALUES(?,?,?)',id,user.id,text)
 }else fail(403,'Action unavailable for this account or task state.')
 log(j,user.name+' (#'+user.id+') · '+action+(action==='review'?' · '+text:'')+(['published','rejected'].includes(j.state)?' · rescue archived':''))
 audit(user.id,action,String(id))
})

function routeAgentOutsource(job:Row,result:string){
 const binding=chatBinding(job.agent)
 const requester=one<User>('SELECT id,name,email FROM users WHERE id=?',job.owner)
 if(!binding||job.team||!requester||one('SELECT 1 FROM chat_agent_handoffs WHERE job=?',job.id)){
  fail(403,'This assignment cannot outsource.')
 }
 requester.membership=membership(requester.id)
 const origin=room(requester,binding.room)
 if(origin.state==='archived')fail(409,'Origin room is archived.')
 let request:unknown
 try{request=JSON.parse(result.slice('OUTSOURCE '.length))}catch{fail(400,'Invalid outsource request.')}
 const parsed=outsourceCommand.safeParse(request)
 if(!parsed.success)fail(400,'Invalid outsource request.')
 const target=destination(requester,'@outsource '+parsed.data.department+' '+parsed.data.question)
 if(!target||target.id===job.department)fail(400,'Choose another department.')
 let notice:string
 try{
  outsource(requester,binding.room,target,contexts.get(job.id))
  notice='I asked '+target.name+' to answer. Their reply will appear here after any required review.'
 }catch(error){
  if(!(error instanceof Error)||!('status' in error)||error.status!==409)throw error
  notice='I could not reach an available agent in '+target.name+'. Please try again when one is online.'
 }
 execute('INSERT INTO chat_agent_replies(room,agent,body,created) VALUES(?,?,?,?)',
  binding.room,job.agent,notice,Date.now())
 job.state='answered'
 job.result=notice
 log(job,'Agent requested outsourcing to '+target.name)
 audit(job.owner,'agent requested outsourcing',String(job.id))
}

type External={job:number;room:number;target:number;sourceName:string;targetName:string;roomName:string;draft:string}
const externalQuery='SELECT x.*,d.name targetName FROM external_requests x JOIN departments d ON d.id=x.target'
function external(id:number){return one<External>(externalQuery+' WHERE job=?',id)}
export function destination(user:User,body:string){
 if(!/^@outsource(?:\s|$)/i.test(body))return
 const request=body.slice(10).trim()
 const departments=db.prepare('SELECT id,name FROM departments WHERE org=? ORDER BY length(name) DESC').all(scope(user).org) as {id:number;name:string}[]
 const target=departments.find(d=>request.slice(0,d.name.length).toLowerCase()===d.name.toLowerCase()&&/^\s/.test(request.slice(d.name.length)))
 if(!target)fail(400,'Specify a department and a question.')
 return {...target,question:request.slice(target.name.length).trim()}
}
export function outsource(user:User,origin:number,target:NonNullable<ReturnType<typeof destination>>,repo?:Work['repository']){
 const membership=scope(user)
 const candidates=db.prepare("SELECT a.id FROM agents a JOIN memberships m ON m.user=a.owner AND m.org=a.org WHERE a.org=? AND m.department=? AND a.role='answer' AND a.revoked IS NULL ORDER BY a.score DESC,a.id").all(membership.org,target.id) as {id:number}[]
 const candidate=candidates.find(a=>sockets.get(a.id)?.readyState===1&&!busy(a.id))
 if(!candidate)fail(409,'No idle answer agent in that department.')
 const id=execute("INSERT INTO jobs(owner,org,department,question,state,stage,agent) VALUES(?,?,?,?,'offered','answer',?)",user.id,membership.org,target.id,target.question,candidate.id)
 const originRoom=room(user,origin)
 execute('INSERT INTO external_requests(job,room,target,sourceName,roomName) VALUES(?,?,?,?,?)',id,origin,target.id,membership.departmentName||'Unassigned',originRoom.team||originRoom.project?originRoom.name:'Direct chat #'+origin)
 if(repo)contexts.set(id,repo)
 const job=load(id)
 log(job,'External request created')
 audit(user.id,'external request created',String(id))
 transmit(job)
}
function publishExternal(job:Row,x:External,body:string){
 job.result=body
 if(one("SELECT id FROM projects WHERE room=? AND state='archived'",x.room))fail(409,'Origin room is archived.')
 const reply=execute('INSERT INTO chat_agent_replies(room,agent,body,created) VALUES(?,?,?,?)',x.room,job.agent,body,Date.now())
 execute('UPDATE external_requests SET reply=? WHERE job=?',reply,job.id)
}
export const reviewExternal=db.transaction((user:User,id:number,action:string,text?:string)=>{
 const x=external(id),m=scope(user)
 if(!x||m.department!==x.target||load(id).org!==m.org)fail(403,'Receiving department required.')
 const job=load(id)
 if(action==='read'){execute('INSERT OR IGNORE INTO external_reads VALUES(?,?)',id,user.id);return}
 if(job.state!=='awaiting_approval')fail(409,'Request already closed.')
 const body=(text??x.draft).trim()
 if(action==='approve'&&!body)fail(400,'Enter a reply to send.')
 if(action!=='stop')publishExternal(job,x,action==='approve'?body:'The receiving department declined this request.')
 job.state=action==='approve'?'answered':action==='reject'?'rejected':'stopped'
 log(job,'External request '+action)
 audit(user.id,'external request '+action,String(id))
})

export function incomingRequests(user:User,department:number){
 const current=scope(user)
 if(current.department!==department)fail(403,'Receiving department required.')
 return db.prepare(`SELECT x.job,x.roomName,x.sourceName,x.draft,j.question,j.state,
 u.name requester,a.name agent,r.body reply,j.events,
 NOT EXISTS(SELECT 1 FROM external_reads seen WHERE seen.job=x.job AND seen.user=?) unread
 FROM external_requests x JOIN jobs j ON j.id=x.job
 JOIN users u ON u.id=j.owner JOIN agents a ON a.id=j.agent
 LEFT JOIN chat_agent_replies r ON r.id=x.reply
 WHERE j.org=? AND x.target=? ORDER BY x.job DESC LIMIT 100`)
 .all(user.id,current.org,department)
}
