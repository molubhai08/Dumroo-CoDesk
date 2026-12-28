import type { ErrorRequestHandler } from 'express'
export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status })
}
export const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    res.status(409).json({ error: 'That entry already exists.' })
    return
  }
  const status = err.status || 500
  if (status >= 500) console.error(err.code || err.name)
  res.status(status).json({ error: status >= 500 ? 'Server error. Please retry.' : err.type ? 'Invalid request.' : err.message })
}
