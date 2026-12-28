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
