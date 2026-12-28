import type { RequestHandler } from 'express'
import { one } from '../db/database'
import { digest } from '../services/auth'
import { membership } from '../services/membership'
import type { User } from '../../shared/types'
declare global { namespace Express { interface Locals { user: User } } }
export const authenticate: RequestHandler = (req, res, next) => {
  const user = one<User>('SELECT u.id,u.email,u.name FROM users u JOIN sessions s ON u.id=s.user WHERE s.digest=? AND s.expires>?', digest(String(req.cookies.codesk_sid || '')), Date.now())
  if (!user) { res.status(401).json({ error: 'Please log in.' }); return }
  res.locals.user = { ...user, membership: membership(user.id) }
  next()
}

