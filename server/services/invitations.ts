import { db, execute, one } from '../db/database'
import { token, digest } from './auth'
import { membership, checkDepartment } from './membership'
import { audit } from './audit'
import { fail } from '../middleware/errors'
import type { User } from '../../shared/types'
export function issue(actor: User, email: string, department: number) {
  const org = actor.membership!.org
  checkDepartment(org, department)
  const key = token()
  execute('INSERT INTO invitations(digest,org,department,email,expires) VALUES(?,?,?,?,?)', digest(key), org, department, email, Date.now() + 86400000)
  audit(actor.id, 'invited', JSON.stringify({ email, department }))
  return { token: key }
}
export function preview(user: User, key: string) {
  const row = one<{ org: number; department: number; organization: string; departmentName: string }>('SELECT i.org,i.department,o.name organization,d.name departmentName FROM invitations i JOIN organizations o ON o.id=i.org JOIN departments d ON d.id=i.department WHERE digest=? AND email=? AND used IS NULL AND expires>?', digest(key), user.email, Date.now())
  if (!row) fail(403, 'Invitation unavailable. Check your account, link and expiry.')
  return row
}
export const redeem = db.transaction((user: User, key: string) => {
  const { org, department } = preview(user, key)
  if (membership(user.id)) fail(409, 'Already in a workspace.')
  execute("INSERT INTO memberships VALUES(?,?,?,'member')", user.id, org, department)
  execute('UPDATE invitations SET used=? WHERE digest=?', Date.now(), digest(key))
  audit(user.id, 'joined', String(org))
})
