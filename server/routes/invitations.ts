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
import {randomBytes} from 'node:crypto'
import {z} from 'zod'
import {db,one,execute} from '../db/database'
import {fail} from '../middleware/errors'
import {digest} from '../services/auth'
import {audit} from '../services/audit'
import {team,decide} from '../services/teams'
import type {User} from '../../shared/types'

const positive=z.number().int().positive()
const sendTeam=z.strictObject({team:positive,email:z.string().trim().toLowerCase().email().max(254)})
const decision=z.union([
 z.strictObject({code:z.string().trim().toUpperCase().regex(/^[A-F0-9]{12}$/)}),
 z.strictObject({id:positive,accept:z.boolean()}),
 z.strictObject({legacy:positive,accept:z.boolean()})
])
const available=`SELECT c.id,c.team,t.name,t.org,t.department,o.name organization,d.name departmentName
 FROM team_codes c JOIN teams t ON t.id=c.team JOIN organizations o ON o.id=t.org
 JOIN departments d ON d.id=t.department WHERE c.email=? AND c.expires>?
 AND (? IS NULL OR t.org=?) AND NOT EXISTS(SELECT 1 FROM team_people WHERE team=t.id AND user=?)`
function filters(user:User){
 const org=user.membership?.org??null
 return [user.email,Date.now(),org,org,user.id]
}
invitations.get('/',(_req,res)=>{
 const user=res.locals.user
 const codes=db.prepare(available).all(...filters(user))
 const existing=db.prepare(`SELECT t.id legacy,t.name,t.id team,o.name organization,d.name departmentName
 FROM team_access a JOIN teams t ON t.id=a.team JOIN organizations o ON o.id=t.org
 JOIN departments d ON d.id=t.department WHERE a.user=? AND a.state='invited' AND t.org=?
 AND NOT EXISTS(SELECT 1 FROM team_codes c WHERE c.team=t.id AND c.email=? AND c.expires>?)`)
 .all(user.id,user.membership?.org??null,user.email,Date.now())
 res.json([...codes,...existing])
})
invitations.post('/team',validate(sendTeam),(req,res)=>{
 const user=res.locals.user
 const {team:key,email}=req.body
 const target=team(user,key)
 if(target.lead!==user.id)fail(403,'Only the team lead can invite.')
 if(one('SELECT 1 FROM team_people p JOIN users u ON p.user=u.id WHERE p.team=? AND u.email=?',key,email))fail(409,'Already a team member.')
 if(one('SELECT 1 FROM memberships m JOIN users u ON u.id=m.user WHERE u.email=? AND m.org<>?',email,user.membership!.org))fail(409,'This account already belongs to another workspace.')
 const code=randomBytes(6).toString('hex').toUpperCase()
 execute('INSERT OR REPLACE INTO team_codes(team,email,digest,expires) VALUES(?,?,?,?)',key,email,digest(code),Date.now()+86400000)
 audit(user.id,'team invitation issued',String(key))
 res.json({code})
})
type TeamCode={id:number;org:number;team:number;department:number}
const resolveTeam=db.transaction((user:User,input:z.infer<typeof decision>)=>{
 if('legacy' in input){
  decide(user,input.legacy,input.accept)
  return input.accept?input.legacy:null
 }
 const byCode='code' in input
 const row=one<TeamCode>(available+(byCode?' AND c.digest=?':' AND c.id=?'),...filters(user),byCode?digest(input.code):input.id)
 if(!row)fail(404,'Invitation unavailable. Check your email, code and expiry.')
 const accepted=byCode||input.accept
 if(accepted){
  if(!user.membership)execute("INSERT INTO memberships(user,org,department,role) VALUES(?,?,?,'member')",user.id,row.org,row.department)
  execute('INSERT INTO team_people VALUES(?,?)',row.team,user.id)
 }
 execute('DELETE FROM team_access WHERE team=? AND user=?',row.team,user.id)
 execute('DELETE FROM team_codes WHERE id=?',row.id)
 audit(user.id,accepted?'team invitation accepted':'team invitation declined',String(row.team))
 return accepted?row.team:null
})
invitations.post('/team/decision',validate(decision),(req,res)=>{
 res.json({team:resolveTeam(res.locals.user,req.body)})
})
