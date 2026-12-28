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

test('inline room mentions and multi-peer requests dispatch once and stop after one review round',async()=>{
 const owner=await workspace('multi')
 const {sockets,respond,redeem}=await import('../server/services/network')
 await owner.client.post('/api/teams').send({name:'Review',department:owner.department,description:''}).expect(200)
 const room='/api/rooms/'+(await owner.client.get('/api/rooms')).body[0].id
 const workers=[]
 for(const name of ['Lead','First','Second']){
  const {id}=redeem((await owner.client.post(room+'/pair').send({name}).expect(200)).body.code)
  const inbox:import('../shared/protocol').Work[]=[]
  workers.push({id,inbox})
 }
 const [lead,first,second]=workers
 try{
  for(const w of workers)sockets.set(w.id,{readyState:1,send:(v:string)=>w.inbox.push(JSON.parse(v))} as never)
  const body='Can @First, @SECOND and @first review this for me@Lead.com?'
  await owner.client.post(room).send({body}).expect(200)
  expect(lead.inbox).toHaveLength(0)
  for(const w of [first,second]){
   expect(w.inbox).toHaveLength(1)
   const job=w.inbox[0].id
   respond(w.id,job,'accept')
   expect(w.inbox[1].input).toBe(body)
   respond(w.id,job,'deliver','Looks good')
  }
  await owner.client.post(room).send({body:'Please ask for two reviews, @Lead.'}).expect(200)
  const job=lead.inbox[0].id
  respond(lead.id,job,'accept')
  respond(lead.id,job,'deliver','HELP @First @Second Check the proposal')
  for(const w of [first,second]){
   expect(w.inbox).toHaveLength(3)
   const review=w.inbox[2]
   expect(review).toMatchObject({review:true,input:'Check the proposal'})
   respond(w.id,review.id,'accept')
   respond(w.id,review.id,'deliver','HELP @Lead repeat')
  }
  expect(lead.inbox).toHaveLength(2)
  sockets.delete(second.id)
  await owner.client.post(room).send({body:'Check @First and @Second'}).expect(409)
  expect(first.inbox).toHaveLength(4)
 }finally{for(const w of workers)sockets.delete(w.id)}
})

test('existing review links survive migration and allow a second reviewer',async()=>{
 const {default:Database}=await import('better-sqlite3')
 const {migrate}=await import('../server/db/migrate')
 const db=new Database(':memory:')
 try{
  db.exec(`CREATE TABLE jobs(id INTEGER PRIMARY KEY);
   INSERT INTO jobs VALUES(1),(2),(3);
   CREATE TABLE chat_agent_handoffs(job INTEGER PRIMARY KEY REFERENCES jobs,parent INTEGER NOT NULL UNIQUE REFERENCES jobs);
   INSERT INTO chat_agent_handoffs VALUES(2,1);`)
  migrate(db)
  db.exec('INSERT INTO chat_agent_handoffs VALUES(3,1)')
  migrate(db)
  expect(db.prepare('SELECT job FROM chat_agent_handoffs WHERE parent=1 ORDER BY job').pluck().all()).toEqual([2,3])
  expect(db.pragma('foreign_key_check')).toEqual([])
 }finally{db.close()}
})
