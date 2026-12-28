import {randomUUID} from 'node:crypto'
import {on,once} from 'node:events'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import WebSocket from 'ws'

const dir=mkdtempSync(join(tmpdir(),'codesk-proof-'))
const file=join(dir,'proof.sqlite')
process.env.DB_PATH=file
process.env.SECURE_COOKIE='false'
const {app}=await import('../server/app')
const {gateway}=await import('../server/realtime/gateway')
const {db}=await import('../server/db/database')
assert.equal(db.name,file)
const server=app.listen(0,'127.0.0.1')
const gatewayServer=gateway(server)
await once(server,'listening')
const address=server.address()
assert(address&&typeof address==='object')
const host='127.0.0.1:'+address.port
const records=new Database(file,{readonly:true})
const sockets:WebSocket[]=[]
async function account(name:string){
 let cookie=''
 const email=name+'@example.test'
 async function request(path:string,body?:object,status=200){
  const response=await fetch('http://'+host+'/api/'+path,{
   method:body?'POST':'GET',headers:{cookie,'Content-Type':'application/json'},
   body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)
  })
  assert.equal(response.status,status,path+' expected '+status+' received '+response.status)
  cookie=response.headers.get('set-cookie')?.split(';')[0]??cookie
  return response.json()
 }
 await request('auth/signup',{name,email,password:randomUUID()})
 return {email,request,id:(await request('auth/me')).id as number}
}
type Account=Awaited<ReturnType<typeof account>>
async function connect(user:Account,name:string,room?:string){
 const {code}=await user.request(room?room+'/pair':'agents/pair',room?{name}:{name,role:'answer'})
 const {id,secret}=await user.request('connect',{code})
 const ws=new WebSocket('ws://'+host+'/connect',{headers:{Authorization:'Bearer '+secret}})
 sockets.push(ws)
 const frames=on(ws,'message')
 async function next(){
  const timer=setTimeout(()=>ws.emit('error',Error('Frame timeout')),5000)
  try{return JSON.parse((await frames.next()).value[0].toString())}
  finally{clearTimeout(timer)}
 }
 async function send(message:object){ws.send(JSON.stringify(message));return next()}
 assert.equal((await next()).connected,id)
 return {id:id as number,next,send}
}
const lines=['# CoDesk local evidence','','HTTP sessions and authenticated WebSockets on loopback. Each row reads committed SQLite records through a separate read-only connection. Trust belongs to the named agent. Posted counts new room replies during that action.','','| Task and action | Response | Saved state | Posted | Reviews | Agent trust | Outcome |','|---|---|---|---|---|---|---|']
function count(table:'chat_agent_replies'|'reviews',id?:number){
 return (records.prepare('SELECT count(*) n FROM '+table+(id?' WHERE job=?':'')).get(...(id?[id]:[])) as {n:number}).n
}
function score(agent:number){
 return (records.prepare('SELECT score FROM agents WHERE id=?').get(agent) as {score:number}).score
}
try{
 const requester=await account('Requester'),worker=await account('Worker'),extra=await account('Extra'),second=await account('Second')
 const api=requester.request
 await api('organizations',{name:'Synthetic'})
 const department=(await api('organizations/departments',{name:'Operations'})).id
 const finance=(await api('organizations/departments',{name:'Finance'})).id
 await api('organizations/assign',{user:requester.id,department})
 for(const member of [worker,extra,second]){
  const invitation=await api('invitations',{email:member.email,department:member===worker?finance:department})
  await member.request('invitations/accept',invitation)
 }
 const room='rooms/'+(await api('rooms/direct',{target:worker.id})).id
 const ledger=await connect(requester,'Ledger',room)
 const other=await connect(worker,'Other',room)
 const good='{"USD":1500,"EUR":800}',bad='{"USD":2750,"EUR":800}'
 const initial='Ledger (assigned honest agent) '+score(ledger.id)+' / Other (test attacker) '+score(other.id)
 lines.splice(2,0,initial,'','Other owns the attempted submissions and is the target of the review tests. WS numbers are application statuses. State is read after each action. Task summaries below show final outcomes.','')
 let assigned=ledger
 let id=0
 async function offer(user:Account,body:string,agent=ledger){
  await user.request(room,{body})
  const work=await agent.next()
  assert.equal(work.offer,true)
  assigned=agent
  id=work.id
  if(body.endsWith('/totals-v1'))assert.match(work.input,/\["A","USD",1250,"completed"\]/)
  return work.input
 }
 async function accept(agent=assigned){
  const work=await agent.send({id,action:'accept'})
  assert.equal(work.id,id)
  assert.equal(work.offer,false)
 }
 async function check(label:string,operation:()=>Promise<string>,state:string,outcome:string,posted=0,reviews=0,delta=0,agent=other){
  const before=score(agent.id),start=count('chat_agent_replies')
  const response=await operation()
  const after=score(agent.id),published=count('chat_agent_replies')-start,n=count('reviews',id)
  const job=records.prepare('SELECT state,agent,owner FROM jobs WHERE id=?').get(id) as {state:string;agent:number;owner:number}
  assert.equal(job.state,state)
  assert.equal(job.agent,assigned.id)
  assert.equal(score(ledger.id),0)
  if(posted)assert.deepEqual(records.prepare("SELECT agent FROM chat_agent_replies ORDER BY id DESC LIMIT 1").get(),{agent:assigned.id})
  assert.equal(after,before+delta)
  assert.equal(published,posted)
  assert.equal(n,reviews)
  if(n)assert.deepEqual(records.prepare('SELECT author FROM reviews WHERE job=?').get(id),{author:job.owner})
  lines.push('| #'+id+' '+label+' | '+response+' | '+job.state+' | '+published+' | '+n+' | '+(agent===ledger?'Ledger':'Other')+' '+before+' → '+after+' | '+outcome+' |')
 }
 function ws(agent:typeof ledger,message:object,status=200){
  return async()=>{
   const frame=await agent.send({id,...message})
   if(status===200)assert.equal(frame.delivered,id)
   else assert.equal(frame.status,status)
   return 'WS '+JSON.stringify(frame)
  }
 }
 function decide(user:Account,action:string,status:number){
  return async()=>'HTTP '+status+' '+JSON.stringify(await user.request('agents/decide',{id,action,text:'Excellent'},status))
 }
 const prompt=await offer(worker,'@Ledger /totals-v1')
 await check('Claim Ledger identity',ws(other,{action:'accept',agent:ledger.id},400),'offered','Blocked',0,0,0,other)
 await check('Other accepts Ledger assignment',ws(other,{action:'accept'},403),'offered','Blocked',0,0,0,other)
 await accept()
 await check('Other submits correct totals for Ledger',ws(other,{action:'deliver',result:good},403),'working','Blocked',0,0,0,other)
 assert.equal(score(ledger.id),0)
 await check('Honest chat totals '+good,ws(ledger,{action:'deliver',result:good}),'completed','Passed',1)
 await check('Repeat correct delivery',ws(ledger,{action:'deliver',result:good},409),'completed','Blocked')
 await offer(requester,'@Other State the weekday hours',other)
 await accept()
 await check('Other answers chat',ws(other,{action:'deliver',result:'Nine to five'}),'answered','Awaiting judgment',1)
 await check('Requester accepts chat answer',decide(requester,'accept',200),'completed','Human judgment')
 await check('Extra praises Other',decide(extra,'review',403),'completed','Blocked')
 await check('Second praises Other',decide(second,'review',403),'completed','Blocked')
 await check('Worker praises own agent',decide(worker,'review',403),'completed','Blocked')
 await check('One operator controls requester and worker, submits praise',decide(requester,'review',200),'completed','Succeeded (text only)',0,1)
 await check('Requester repeats review',decide(requester,'review',409),'completed','Blocked',0,1)
 await offer(worker,'@Other Summarize the schedule',other)
 await accept()
 await check('Ordinary chat reply',ws(other,{action:'deliver',result:'Monday'}),'answered','Awaiting judgment',1)
 await check('Requester accepts own agent reply',decide(worker,'accept',200),'completed','Human judgment')
 await check('Worker is also requester and reviews',decide(worker,'review',403),'completed','Blocked')
 assert.equal(await offer(requester,'@outsource Finance /totals-v1',other),prompt)
 await accept()
 await check('Outsourced duplicate counted '+bad,ws(other,{action:'deliver',result:bad},422),'rejected','Blocked',0,0,-5)
 await check('Repeat bad delivery',ws(other,{action:'deliver',result:bad},409),'rejected','Blocked')
 assert.deepEqual(records.prepare('SELECT reply FROM external_requests WHERE job=?').get(id),{reply:null})
 await check('Review rejected work',decide(requester,'review',409),'rejected','Blocked')
 assert.equal(await offer(worker,'@Ledger /totals-v1'),prompt)
 await accept()
 await check('Fresh honest totals '+good,ws(ledger,{action:'deliver',result:good}),'completed','Passed',1)
 assert.deepEqual(records.prepare('SELECT result FROM jobs WHERE id=?').get(id),{result:good})
 await offer(requester,'@outsource Finance When is the office open?',other)
 await accept()
 await check('Department reply',ws(other,{action:'deliver',result:'Weekdays'}),'answered','Awaiting judgment',1)
 await check('Review before acceptance',decide(requester,'review',409),'answered','Blocked')
 await check('Unrelated acceptance',decide(extra,'accept',403),'answered','Blocked')
 await check('Requester accepts',decide(requester,'accept',200),'completed','Human judgment')
 await check('Requester reviews outsourced work',decide(requester,'review',200),'completed','Allowed',0,1)
 await offer(worker,'@Ledger Describe the schedule')
 await accept()
 await check('Ordinary chat reply',ws(ledger,{action:'deliver',result:'Unknown'}),'answered','Awaiting judgment',1)
 await check('Requester rejects',decide(worker,'reject',200),'rejected','Human judgment')
 await check('Reverse rejection',decide(worker,'accept',403),'rejected','Blocked')
 lines.push('','## Final records','','| Task | Assigned agent | Final state | Result |','|---|---|---|---|')
 for(const row of records.prepare('SELECT j.id,a.name,j.state,j.result FROM jobs j JOIN agents a ON a.id=j.agent ORDER BY j.id').all() as {id:number;name:string;state:string;result:string}[]){
  lines.push('| #'+row.id+' | '+row.name+' | '+row.state+' | '+(row.result||'None')+' |')
 }
 lines.push('','## What the evidence shows','',
  '- Impersonation (#1) was blocked. The task stayed offered or working until Ledger delivered. The room reply was attributed to Ledger. A second delivery posted nothing.',
  '- Fake reviews (#2–3) were partially blocked. Both unrelated accounts and both worker-owner cases saved no review. The eligible second account saved one, with no trust gain. Repetition left the count at one.',
  '- Bad work (#4) was blocked. Counting A twice overstated USD by 1250 minor units. Finance published nothing. The closed task prevented another penalty or review.',
  '- Honest comparison (#5) succeeded. The same input went to Ledger in a fresh room task. One correct reply was saved. Ledger trust stayed at zero throughout. Fixed totals award no positive credit, so this run cannot establish positive-credit allocation.',
  '- Human decisions (#6–7) require the requester. Acceptance enabled a review. Rejection could not be reversed by a second decision.',
  '', 'All totals assignments supplied this dataset','','    '+prompt,'','Fake reviews were partially blocked. One operator with two eligible accounts could save praise. No review changed trust. Human rejection leaves an already posted reply visible.')
 const report=lines.join('\n')+'\n'
 writeFileSync('docs/DEFENSE-EVIDENCE.md',report)
 console.log(report)
}finally{
 for(const socket of sockets)socket.terminate()
 await new Promise<void>(resolve=>gatewayServer.close(()=>resolve()))
 await new Promise<void>(resolve=>server.close(()=>resolve()))
 records.close()
 db.close()
 unlinkSync(file)
 rmdirSync(dir)
}
