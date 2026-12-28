import {test,expect} from 'vitest'
import {workspace,account} from './setup'
test('direct conversations are scoped and keep the authenticated sender',async()=>{
 const lead=await workspace()
 const colleague=await account('peer')
 const outsider=await workspace('outsider')
 const invitation=await lead.client.post('/api/invitations').send({email:colleague.email,department:lead.department}).expect(200)
 await colleague.client.post('/api/invitations/accept').send(invitation.body).expect(200)
 await lead.client.post('/api/rooms/direct').send({target:outsider.id}).expect(404)
 const {body:{id}}=await lead.client.post('/api/rooms/direct').send({target:colleague.id}).expect(200)
 expect((await colleague.client.post('/api/rooms/direct').send({target:lead.id}).expect(200)).body.id).toBe(id)
 const url='/api/rooms/'+id
 await outsider.client.get(url).expect(404)
 await outsider.client.post(url).send({body:'Denied'}).expect(404)
 await colleague.client.post(url).send({body:'Forged',sender:lead.id}).expect(400)
 await colleague.client.post(url).send({body:'Hello'}).expect(200)
 expect((await lead.client.get(url).expect(200)).body.messages).toMatchObject([{name:'peer',body:'Hello'}])
})

test('chat pairing is single-use and mention replies stay in that room',async()=>{
 const owner=await workspace('chatowner')
 const outsider=await workspace('chatoutsider')
 const {sockets,respond}=await import('../server/services/network')
 const {db}=await import('../server/db/database')
 const {app}=await import('../server/app')
 const {default:request}=await import('supertest')
 await owner.client.post('/api/teams').send({name:'Support',description:'',department:owner.department}).expect(200)
 await owner.client.post('/api/teams').send({name:'Other',description:'',department:owner.department}).expect(200)
 const {body:rooms}=await owner.client.get('/api/rooms').expect(200)
 const chat='/api/rooms/'+rooms.find((room:{name:string})=>room.name==='Support').id
 const other='/api/rooms/'+rooms.find((room:{name:string})=>room.name==='Other').id
 await outsider.client.post(chat+'/pair').send({name:'Guide'}).expect(404)
 const {body:{code}}=await owner.client.post(chat+'/pair').send({name:'Guide'}).expect(200)
 const redeemer=request(app)
 const {body:{id}}=await redeemer.post('/api/connect').send({code}).expect(200)
 await redeemer.post('/api/connect').send({code}).expect(403)
 const {body:{code:peerCode}}=await owner.client.post(chat+'/pair').send({name:'Reviewer'}).expect(200)
 const {body:{id:peerId}}=await redeemer.post('/api/connect').send({code:peerCode}).expect(200)
 const peerWork:string[]=[]
 sockets.set(peerId,{readyState:1,send:(message:string)=>peerWork.push(message)} as unknown as import('ws').default)
 const delivered:string[]=[]
 sockets.set(id,{readyState:1,send:(message:string)=>delivered.push(message)} as unknown as import('ws').default)
 try {
  await owner.client.post(other).send({body:'@Guide hello'}).expect(200)
  expect(delivered).toHaveLength(0)
  await owner.client.post(chat).send({body:'@Guide hello'}).expect(200)
  const work=JSON.parse(delivered[0])
  respond(id,work.id,'accept')
  expect(JSON.parse(delivered[1])).toMatchObject({chat:true,input:'hello'})
  respond(id,work.id,'deliver','Hello from Guide')
  expect((await owner.client.get(chat)).body.messages).toContainEqual(expect.objectContaining({agent:1,name:'Guide',body:'Hello from Guide'}))
  expect((await owner.client.get(other)).body.messages).toHaveLength(1)
  await owner.client.post(chat).send({body:'@Guide review my proposal'}).expect(200)
  const followup=JSON.parse(delivered.at(-1)!)
  respond(id,followup.id,'accept')
  expect(JSON.parse(delivered.at(-1)!).peers).toEqual(['Reviewer'])
  respond(id,followup.id,'deliver','HELP @Reviewer Check this proposal')
  const review=JSON.parse(peerWork[0])
  respond(peerId,review.id,'accept')
  expect(JSON.parse(peerWork[1])).toMatchObject({review:true,input:'Check this proposal'})
  respond(peerId,review.id,'deliver','HELP @Guide Needs another check')
  expect(delivered).toHaveLength(4)
  expect((await owner.client.get(chat)).body.messages).toContainEqual(expect.objectContaining({name:'Reviewer',agent:1}))
 }finally{
  sockets.delete(id)
  sockets.delete(peerId)
  db.prepare('DELETE FROM chat_agent_replies WHERE agent=?').run(id)
 }
})
