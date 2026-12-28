import { Router } from 'express'
import { named, assign } from '../../shared/schemas'
import { validate } from '../middleware/validate'
import { authorize } from '../middleware/authorize'
import { db, execute } from '../db/database'
import { createOrg, checkDepartment } from '../services/membership'
import { audit } from '../services/audit'
import { fail } from '../middleware/errors'
export const organizations = Router()
organizations.post('/', validate(named), (req, res) => {
  createOrg(res.locals.user.id, req.body.name)
  res.json({ ok: true })
})
organizations.use(authorize('manageDepartments'))
organizations.get('/', (_req, res) => {
  const org = res.locals.user.membership!.org
  res.json({
    departments: db.prepare('SELECT id,name FROM departments WHERE org=? ORDER BY name').all(org),
    members: db.prepare('SELECT u.id,u.name,u.email,m.department FROM users u JOIN memberships m ON u.id=m.user WHERE m.org=?').all(org)
  })
})
organizations.post('/departments', validate(named), (req, res) => {
  const actor = res.locals.user
  if (!actor.membership?.isCreator) fail(403, 'Only the company creator can add departments.')
  const id = execute('INSERT INTO departments(org,name) VALUES(?,?)', actor.membership!.org, req.body.name)
  audit(actor.id, 'created department', String(id))
  res.json({ id })
})
organizations.post('/assign', validate(assign), (req, res) => {
  const actor = res.locals.user
  const org = actor.membership!.org
  const { department, user } = req.body
  checkDepartment(org, department)
  if (!db.prepare('UPDATE memberships SET department=? WHERE org=? AND user=?').run(department, org, user).changes) fail(403, 'Member unavailable.')
  audit(actor.id, 'assigned', JSON.stringify(req.body))
  res.json({ ok: true })
})
