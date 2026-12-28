import { Router } from 'express'
import { invite, accept } from '../../shared/schemas'
import { validate } from '../middleware/validate'
import { authorize } from '../middleware/authorize'
import { issue, preview, redeem } from '../services/invitations'
export const invitations = Router()
invitations.post('/', authorize('invite'), validate(invite), (req, res) => {
  res.json(issue(res.locals.user, req.body.email, req.body.department))
})
invitations.post('/preview', validate(accept), (req, res) => { res.json(preview(res.locals.user, req.body.token)) })
invitations.post('/accept', validate(accept), (req, res) => {
  redeem(res.locals.user, req.body.token)
  res.json({ ok: true })
})
