import { test, expect } from 'vitest'
import { account, workspace } from './setup'
import { db } from '../server/db/database'
test('email binding, department assignment, reuse and member restrictions', async () => {
  const admin = await workspace()
  const member = await account('member')
  const wrong = await account('wrong')
  const path = '/api/invitations'
  const invite = { email: member.email, department: admin.department }
  const { body } = await admin.client.post(path).send(invite).expect(200)
  await wrong.client.post(path + '/accept').send(body).expect(403)
  await member.client.post(path + '/accept').send({ ...body, department: 99 }).expect(400)
  await member.client.post(path + '/preview').send(body).expect(200)
  await member.client.post(path + '/accept').send(body).expect(200)
  await member.client.post(path + '/accept').send(body).expect(403)
  expect((await member.client.get('/api/auth/me')).body.membership).toMatchObject({ department: admin.department, role: 'member' })
  await member.client.post(path).send(invite).expect(403)
  await member.client.post('/api/organizations/assign').send({ user: member.id, department: 99 }).expect(403)
  await member.client.get('/api/organizations').expect(403)
  await member.client.post('/api/organizations').send({ name: 'other' }).expect(409)
})
test('expired and invalid links fail', async () => {
  const admin = await workspace('second')
  const invitee = await account('late')
  const { body } = await admin.client.post('/api/invitations').send({ email: invitee.email, department: admin.department })
  db.prepare('UPDATE invitations SET expires=0').run()
  await invitee.client.post('/api/invitations/accept').send(body).expect(403)
  await invitee.client.post('/api/invitations/accept').send({ token: 'bad' }).expect(400)
})

test('team code and inbox share one email-bound invitation before and after signup',async()=>{
 const lead=await workspace('teamlead')
 const wrong=await account('unrelated')
 const path='/api/invitations/team'
 const {body:{id:team}}=await lead.client.post('/api/teams').send({name:'Support',description:'',department:lead.department}).expect(200)
 const issue=async(email:string)=>(await lead.client.post(path).send({team,email}).expect(200)).body.code
 const code=await issue('NEWJOINER@example.test')
 const member=await account('newjoiner')
 const decision=path+'/decision'
 const inbox='/api/invitations'
 const {body:[entry]}=await member.client.get(inbox).expect(200)
 expect(entry.name).toBe('Support')
 expect((await wrong.client.get(inbox)).body).toEqual([])
 await wrong.client.post(decision).send({code}).expect(404)
 await member.client.post(decision).send({id:entry.id,accept:true}).expect(200)
 await member.client.post(decision).send({code}).expect(404)
 expect((await member.client.get('/api/auth/me')).body.membership).toMatchObject({department:lead.department,role:'member'})
 expect((await member.client.get('/api/rooms')).body).toHaveLength(1)
 await member.client.post(path).send({team,email:wrong.email}).expect(403)
 const first=await issue(wrong.email)
 const second=await issue(wrong.email)
 await wrong.client.post(decision).send({code:first}).expect(404)
 await wrong.client.post(decision).send({code:second.toLowerCase()}).expect(200)
 expect((await wrong.client.get(inbox)).body).toEqual([])
 await wrong.client.post(decision).send({code:second}).expect(404)
})
