import type { RequestHandler } from 'express'
export const security: RequestHandler = (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method !== 'GET' && (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site')) {
    res.status(403).json({ error: 'Request denied.' }); return
  }
  next()
}
