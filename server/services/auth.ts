import { randomBytes, createHash } from 'node:crypto'
import argon2 from 'argon2'
import { one, execute } from '../db/database'
import { fail } from '../middleware/errors'
import { audit } from './audit'
export const token = () => randomBytes(32).toString('hex')
export const digest = (value: string) => createHash('sha256').update(value).digest('hex')
export const lifetime = 7 * 86400000
export async function register(name: string, email: string, password: string) {
  const hash = await argon2.hash(password, { type: argon2.argon2id })
  const id = execute('INSERT INTO users(name,email,hash) VALUES(?,?,?)', name, email, hash)
  audit(id, 'registered')
  return id
}
export async function login(email: string, password: string) {
  const row = one<{ id: number; hash: string }>('SELECT id,hash FROM users WHERE email=?', email)
  if (!row || !(await argon2.verify(row.hash, password))) fail(401, 'Incorrect email or password.')
  return row.id
}
export function session(id: number) {
  const key = token()
  execute('INSERT INTO sessions VALUES(?,?,?)', digest(key), id, Date.now() + lifetime)
  audit(id, 'signed in')
  return key
}
