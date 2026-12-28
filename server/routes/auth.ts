import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { login, signup } from '../../shared/schemas'
import { validate } from '../middleware/validate'
import { authenticate } from '../middleware/authenticate'
import * as service from '../services/auth'
import { execute } from '../db/database'
import { audit } from '../services/audit'
import { secure } from '../config'
export const auth = Router()
const options = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' }
const limit = rateLimit({ windowMs: 60000, limit: 30, message: { error: 'Too many attempts. Wait one minute.' } })
for (const route of ['login', 'signup']) {
  auth.post('/' + route, limit, validate(route === 'login' ? login : signup), async (req, res) => {
    const { name, email, password } = req.body
    const id = route === 'login' ? await service.login(email, password) : await service.register(name, email, password)
    execute('DELETE FROM sessions WHERE digest=? OR expires<=?', service.digest(String(req.cookies.codesk_sid || '')), Date.now())
    res.cookie('codesk_sid', service.session(id), { ...options, maxAge: service.lifetime }).json({ ok: true })
  })
}
auth.get('/me', authenticate, (_req, res) => { res.json(res.locals.user) })
auth.post('/logout', authenticate, (req, res) => {
  execute('DELETE FROM sessions WHERE digest=?', service.digest(req.cookies.codesk_sid))
  audit(res.locals.user.id, 'signed out')
  res.clearCookie('codesk_sid', options).json({ ok: true })
})

