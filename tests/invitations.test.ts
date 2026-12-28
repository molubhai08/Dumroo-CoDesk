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
