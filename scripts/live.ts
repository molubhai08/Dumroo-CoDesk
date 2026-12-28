import {spawn,type ChildProcess} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import request from 'supertest'
import assert from 'node:assert/strict'
process.env.DB_PATH=':memory:'
const {app}=await import('../server/app')
const {gateway}=await import('../server/realtime/gateway')
const server=app.listen(0,'127.0.0.1')
gateway(server)
await once(server,'listening')
const address=server.address()
if(!address||typeof address==='string')throw Error()
const workers:ChildProcess[]=[]
const admin=request.agent(app)
const password=randomUUID()
const signup=(name:string)=>({name,password,email:name+'@example.test'})
const rules=process.argv.includes('--rules')
try{
 await admin.post('/api/auth/signup').send(signup('Owner')).expect(200)
 await admin.post('/api/organizations').send({name:'Northstar'}).expect(200)
 await admin.post('/api/organizations/departments').send({name:'Engineering'}).expect(200)
 await admin.post('/api/organizations/assign').send({user:1,department:1}).expect(200)
 await admin.post('/api/teams').send({name:'Backend',description:'Synthetic refunds'}).expect(200)
 for(const [name,role] of [['Atlas','coordinate'],['Ledger','reconcile'],['Scout','verify'],['Guide','answer']]){
  const account=request.agent(app)
  const details=signup(name)
  await account.post('/api/auth/signup').send(details).expect(200)
  const invite=await admin.post('/api/invitations').send({email:details.email,department:1}).expect(200)
  await account.post('/api/invitations/accept').send(invite.body).expect(200)
  if(role==='coordinate'){
   const user=await account.get('/api/auth/me')
   await admin.post('/api/teams/1/invite').send({target:user.body.id}).expect(200)
   await account.post('/api/teams/1/decision').send({accept:true}).expect(200)
  }
  const pair=await account.post('/api/agents/pair').send({name,role}).expect(200)
  const child=spawn(process.execPath,['--import','tsx','agents/connector/connect.ts',...(rules?['--rules']:[])],
   {env:{...process.env,PORT:String(address.port),AGENT_PROFILE:'test-'+randomUUID()},windowsHide:true})
  workers.push(child)
  child.stderr?.pipe(process.stderr)
  child.stdout?.pipe(process.stdout)
  child.stdin?.end(pair.body.code+'\n')
 }
 async function until(check:(n:import('../shared/protocol').Network)=>boolean){
  for(let i=0;i<360;i++){
   const {body}=await admin.get('/api/agents').expect(200)
   if(check(body))return body
   await wait(500)
  }
  throw Error('Timed out')
 }
 const ready=await until(n=>n.agents.filter(a=>a.online).length===4)
 await admin.post('/api/agents/ask').send({id:ready.agents.find((a:{role:string})=>a.role==='answer').id,question:'Can I export refunds?'}).expect(200)
 await admin.post('/api/agents/rescue').send({team:1}).expect(200)
 const finished=await until(n=>n.jobs.every(j=>!['working','offered'].includes(j.state)))
 console.log(JSON.stringify(finished.jobs,null,2))
 assert.equal(finished.jobs[0].state,'pending')
 assert.equal(finished.jobs[1].state,'answered')
 await admin.post('/api/agents/decide').send({id:2,action:'approve'}).expect(200)
 const channel=await admin.get('/api/rooms/1').expect(200)
 assert.equal(channel.body.messages.length,1)
 console.log('Published',channel.body.messages[0].body)
}finally{
 for(const child of workers)child.kill()
 server.close()
}
