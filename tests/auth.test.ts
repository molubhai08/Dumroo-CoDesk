import { test, expect } from 'vitest'
import request from 'supertest'
import { account } from './setup'
import { app } from '../server/app'
import { db } from '../server/db/database'
test('registration, protected session, logout and returning login', async () => {
  const { client, email, password } = await account('owner')
  const me = '/api/auth/me'
  await request(app).get(me).expect(401)
  expect(JSON.stringify(db.prepare('SELECT hash FROM users').all())).toContain('$argon2id$')
  const { headers } = await client.post('/api/auth/login').send({ email, password }).expect(200)
  const cookie = headers['set-cookie'][0]
  expect(cookie).toContain('HttpOnly')
  await client.post('/api/auth/logout').send({}).expect(200)
  await request(app).get(me).set('Cookie', cookie.split(';')[0]).expect(401)
  await client.post('/api/auth/login').send({ email, password: 'incorrect' }).expect(401)
  await client.post('/api/auth/login').send({ email, password }).expect(200)
  expect((await client.get(me)).body.email).toBe(email)
  db.prepare('UPDATE sessions SET expires=0').run()
  await client.get(me).expect(401)
})
test('rejects weak passwords and cross-site writes', async () => {
  await request(app).post('/api/auth/signup').send({ name: 'test', email: 'test@example.test', password: 'short' }).expect(400)
  await request(app).post('/api/auth/login').set('sec-fetch-site', 'cross-site').send({}).expect(403)
})
