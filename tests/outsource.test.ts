import {expect,test} from 'vitest'
import {account,workspace} from './setup'
import {respond,redeem,sockets} from '../server/services/network'
import type {Work} from '../shared/protocol'
test('external answers and approvals stay scoped to the selected department and origin room',async()=>{
 const owner=await workspace('origin')
 const peer=await account('reviewer')
 const outsider=await workspace('unrelated')
 const department=(await owner.client.post('/api/organizations/departments').send({name:'Customer Support'}).expect(200)).body.id
 const invite=await owner.client.post('/api/invitations').send({email:peer.email,department}).expect(200)
 await peer.client.post('/api/invitations/accept').send(invite.body).expect(200)
 await owner.client.post('/api/teams').send({name:'Private',department:owner.department,description:''}).expect(200)
 const room='/api/rooms/'+(await owner.client.get('/api/rooms')).body[0].id
 const paired=await peer.client.post('/api/agents/pair').send({name:'Guide',role:'answer'}).expect(200)
 const agent=redeem(paired.body.code)
 const work:Work[]=[]
 sockets.set(agent.id,{readyState:1,send:(v:string)=>work.push(JSON.parse(v))} as never)
 try{
  await owner.client.post(room).send({body:'Private prior discussion '+owner.email}).expect(200)
  for(const sensitive of [false,true]){
   const question=sensitive?'Is this available?':'What are the public hours?'
   await owner.client.post(room).send({body:'@outsource Customer Support '+question}).expect(200)
   const id=work.at(-1)!.id
   const incoming='/api/agents/incoming/'+department
   for(const client of [owner.client,outsider.client])await client.get(incoming).expect(403)
   expect((await peer.client.get(incoming).expect(200)).body[0]).toMatchObject({job:id,state:'offered',unread:1,reply:null})
   respond(agent.id,id,'accept')
   expect((await peer.client.get(incoming).expect(200)).body[0]).toMatchObject({job:id,state:'working'})
   expect(work.at(-1)).toEqual({id,role:'answer',offer:false,outsource:true,sourceDepartment:expect.any(String),targetDepartment:'Customer Support',input:question})
   respond(agent.id,id,'deliver',sensitive?'NEEDS_APPROVAL: internal draft':'Weekdays')
   if(sensitive){
    expect(JSON.stringify((await owner.client.get(room)).body)).not.toContain('internal draft')
    expect((await peer.client.get('/api/agents')).body.externalRequests[0].draft).toBe('internal draft')
    expect((await peer.client.get(incoming)).body[0]).toMatchObject({state:'awaiting_approval',draft:'internal draft',reply:null})
    for(const client of [owner.client,outsider.client])for(const action of ['approve','reject'])
     await client.post('/api/agents/external').send({id,action}).expect(403)
    await peer.client.post('/api/agents/external').send({id,action:'approve',text:'Reviewed answer'}).expect(200)
   }
   expect((await peer.client.get(incoming)).body[0]).toMatchObject({job:id,state:'answered',reply:sensitive?'Reviewed answer':'Weekdays'})
   await peer.client.post('/api/agents/external').send({id,action:'read'}).expect(200)
   expect((await peer.client.get(incoming)).body[0].unread).toBe(0)
   await peer.client.post('/api/agents/external').send({id,action:'reject'}).expect(409)
   expect((await owner.client.get(room)).body.messages.at(-1)).toMatchObject({name:'Guide (Customer Support · External Agent)',body:sensitive?'Reviewed answer':'Weekdays'})
  }
 }finally{sockets.delete(agent.id)}
})

test('a room agent initiates outsourcing and Marketing replies in the original chat',async()=>{
 const owner=await workspace('autonomous')
 const marketing=await account('marketing')
 const department=(await owner.client.post('/api/organizations/departments').send({name:'Marketing'}).expect(200)).body.id
 const invitation=await owner.client.post('/api/invitations').send({email:marketing.email,department}).expect(200)
 await marketing.client.post('/api/invitations/accept').send(invitation.body).expect(200)
 await owner.client.post('/api/teams').send({name:'Engineering chat',department:owner.department,description:''}).expect(200)
 const room='/api/rooms/'+(await owner.client.get('/api/rooms')).body[0].id
 const engineering=redeem((await owner.client.post(room+'/pair').send({name:'Engineer'}).expect(200)).body.code)
 const target=redeem((await marketing.client.post('/api/agents/pair').send({name:'Marketer',role:'answer'}).expect(200)).body.code)
 const incoming:Work[]=[],outgoing:Work[]=[]
 sockets.set(engineering.id,{readyState:1,send:(v:string)=>incoming.push(JSON.parse(v))} as never)
 sockets.set(target.id,{readyState:1,send:(v:string)=>outgoing.push(JSON.parse(v))} as never)
 try{
  await owner.client.post(room).send({body:'Private history '+owner.email}).expect(200)
  await owner.client.post(room).send({body:'@Engineer Ask Marketing for last year’s budget.'}).expect(200)
  const parent=incoming.at(-1)!.id
  respond(engineering.id,parent,'accept')
  expect(incoming.at(-1)?.departments).toContain('Marketing')
  const command='OUTSOURCE '+JSON.stringify({department:'Marketing',question:'What was last year’s budget?'})
  respond(engineering.id,parent,'deliver',command)
  expect(outgoing).toHaveLength(1)
  expect(()=>respond(engineering.id,parent,'deliver',command)).toThrow()
  const child=outgoing[0].id
  respond(target.id,child,'accept')
  expect(outgoing.at(-1)).toMatchObject({outsource:true,input:'What was last year’s budget?'})
  expect(JSON.stringify(outgoing)).not.toContain(owner.email)
  expect(JSON.stringify(outgoing)).not.toContain('Private history')
  respond(target.id,child,'deliver','Draft budget')
  expect((await marketing.client.get('/api/agents')).body.externalRequests[0]).toMatchObject({job:child,draft:'Draft budget'})
  expect(JSON.stringify((await owner.client.get(room)).body.messages)).not.toContain('Draft budget')
  await marketing.client.post('/api/agents/external').send({id:child,action:'approve',text:'Approved budget summary'}).expect(200)
  expect((await owner.client.get(room)).body.messages.at(-1)).toMatchObject({name:'Marketer (Marketing · External Agent)',body:'Approved budget summary'})
 }finally{sockets.delete(engineering.id);sockets.delete(target.id)}
})
