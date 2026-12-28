import { db, one, execute } from '../db/database'
import type { Membership } from '../../shared/types'
import { audit } from './audit'
import { fail } from '../middleware/errors'
export function membership(id: number) {
  return one<Membership>('SELECT m.org,o.name organization,m.department,d.name departmentName,m.role, EXISTS(SELECT 1 FROM organization_creators c WHERE c.org=m.org AND c.creator=m.user) isCreator FROM memberships m JOIN organizations o ON o.id=m.org LEFT JOIN departments d ON d.id=m.department WHERE m.user=?', id)
}
export const createOrg = db.transaction((id: number, name: string) => {
  if (membership(id)) fail(409, 'Already in a workspace.')
  const org = execute('INSERT INTO organizations(name) VALUES(?)', name)
  execute("INSERT INTO memberships(user,org,role) VALUES(?,?,'admin')", id, org)
  execute('INSERT INTO organization_creators(org,creator) VALUES(?,?)', org, id)
  audit(id, 'created organization', String(org))
})
export function checkDepartment(org: number, id: number) {
  if (!one('SELECT id FROM departments WHERE org=? AND id=?', org, id)) fail(403, 'Department unavailable.')
}
