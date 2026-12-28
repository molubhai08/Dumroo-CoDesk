import {agents,connector} from './routes/agents'
import {projects} from './routes/projects'
import {demo} from './routes/demo'
import express from 'express'
import helmet from 'helmet'
import cookies from 'cookie-parser'
import { resolve } from 'node:path'
import { auth } from './routes/auth'
import { organizations } from './routes/organizations'
import { invitations } from './routes/invitations'
import { authenticate } from './middleware/authenticate'
import { security } from './middleware/security'
import { errors } from './middleware/errors'
import { secure } from './config'
import { teams } from './routes/teams'
import { roomRoutes } from './routes/rooms'
export const app = express()
app.use(helmet({ contentSecurityPolicy: secure ? undefined : { directives: { upgradeInsecureRequests: null } }, strictTransportSecurity: secure ? undefined : false }))
app.use('/api', security, express.json({ limit: '8kb' }), cookies())
app.use('/api/connect',connector)
app.use('/api/projects',authenticate,projects)
app.use('/api/agents',authenticate,agents)
app.use('/api/demo',demo)
app.use('/api/auth', auth)
app.use('/api/organizations', authenticate, organizations)
app.use('/api/invitations', authenticate, invitations)
app.use('/api/teams', authenticate, teams)
app.use('/api/rooms', authenticate, roomRoutes)
app.use('/api', (_req, res) => { res.status(404).json({ error: 'Unknown endpoint.' }) })
app.use(express.static('dist'))
app.get('/{*rest}', (_req, res) => res.sendFile(resolve('dist/index.html')))
app.use(errors)
