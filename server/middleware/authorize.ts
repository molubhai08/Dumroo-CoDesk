import type { RequestHandler } from 'express'
import { allowed } from '../services/permissions'
export function authorize(action: string): RequestHandler {
  return (_req, res, next) => {
    if (!allowed(res.locals.user, action)) { res.status(403).json({ error: 'Administrator access required.' }); return }
    next()
  }
}
