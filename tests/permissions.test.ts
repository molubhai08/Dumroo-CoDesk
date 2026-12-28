import { test, expect } from 'vitest'
import { workspace } from './setup'
test('creator is admin and can only manage own organization', async () => {
  const a = await workspace('alpha')
  const b = await workspace('beta')
  const path = '/api/organizations'
  expect((await a.client.get('/api/auth/me')).body.membership.role).toBe('admin')
  await a.client.post(path + '/assign').send({ user: a.id, department: a.department }).expect(200)
  await a.client.post(path + '/assign').send({ user: b.id, department: a.department }).expect(403)
  await a.client.post('/api/invitations').send({ email: b.email, department: b.department }).expect(403)
  const { body } = await a.client.get(path + '?org=2').expect(200)
  expect(body.members).toEqual([{ id: a.id, name: 'alpha', department: a.department, email: a.email }])
  expect(body.departments).toEqual([{ id: a.department, name: 'Engineering' }])
})

test('only the recorded founder gets all departments and private rooms still require membership',async()=>{
 const founder=await workspace('founder')
 const other=await workspace('foreign')
 const {account}=await import('./setup')
 const {db}=await import('../server/db/database')
 const member=await account('staff')
 const invite=await founder.client.post('/api/invitations').send({email:member.email,department:founder.department}).expect(200)
 await member.client.post('/api/invitations/accept').send(invite.body).expect(200)
 const departments='/api/organizations/departments'
 const second=await founder.client.post(departments).send({name:'Marketing'}).expect(200)
 const teams='/api/teams'
 const input={name:'Launch',description:'Planning'}
 await founder.client.post(teams).send({...input,department:second.body.id}).expect(200)
 await founder.client.post(teams).send({...input,department:other.department}).expect(403)
 await member.client.post(teams).send(input).expect(200)
 const privateRoom=(await member.client.get('/api/rooms')).body[0]
 await founder.client.get('/api/rooms/'+privateRoom.id).expect(404)
 expect((await founder.client.get(teams)).body.departments).toHaveLength(2)
 expect((await member.client.get(teams)).body.departments).toHaveLength(1)
 db.prepare("UPDATE memberships SET role='admin' WHERE user=?").run(member.id)
 await member.client.post(departments).send({name:'Operations'}).expect(403)
 await member.client.post(teams).send({...input,department:second.body.id}).expect(400)
})
