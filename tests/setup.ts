import request from 'supertest'
import { randomUUID } from 'node:crypto'
process.env.DB_PATH = ':memory:'
process.env.SECURE_COOKIE = 'false'
export async function account(name: string) {
  const { app } = await import('../server/app')
  const client = request.agent(app)
  const email = name + '@example.test'
  const password = randomUUID()
  await client.post('/api/auth/signup').send({ name, email, password }).expect(200)
  const { body } = await client.get('/api/auth/me').expect(200)
  return { client, email, password, id: body.id }
}
export async function workspace(name = 'admin') {
  const admin = await account(name)
  await admin.client.post('/api/organizations').send({ name }).expect(200)
  const { body } = await admin.client.post('/api/organizations/departments').send({ name: 'Engineering' }).expect(200)
  return { ...admin, department: body.id }
}
