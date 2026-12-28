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
   respond(agent.id,id,'accept')
   expect(work.at(-1)).toEqual({id,role:'answer',offer:false,outsource:true,sourceDepartment:expect.any(String),targetDepartment:'Customer Support',input:question})
   respond(agent.id,id,'deliver',sensitive?'NEEDS_APPROVAL: internal draft':'Weekdays')
   if(sensitive){
    expect(JSON.stringify((await owner.client.get(room)).body)).not.toContain('internal draft')
    expect((await peer.client.get('/api/agents')).body.externalRequests[0].draft).toBe('internal draft')
    for(const client of [owner.client,outsider.client])for(const action of ['approve','reject'])
     await client.post('/api/agents/external').send({id,action}).expect(403)
    await peer.client.post('/api/agents/external').send({id,action:'approve',text:'Reviewed answer'}).expect(200)
   }
   expect((await owner.client.get(room)).body.messages.at(-1)).toMatchObject({name:'Guide (Customer Support · External Agent)',body:sensitive?'Reviewed answer':'Weekdays'})
  }
 }finally{sockets.delete(agent.id)}
})
