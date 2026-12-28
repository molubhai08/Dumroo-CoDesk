import {Router} from 'express'
import {db,one} from '../db/database'
import {createTeam,scope,team,invite,requestJoin,decide} from '../services/teams'
import {validate} from '../middleware/validate'
import {teamInput,targetInput,decisionInput} from '../../shared/schemas'
export const teams=Router()
teams.get('/',(_req,res)=>{
 const user=res.locals.user
 const {org,isCreator,department}=scope(user)
 res.json({
  departments:db.prepare('SELECT id,name FROM departments WHERE org=? AND (?=1 OR id=?) ORDER BY name').all(org,isCreator??0,department),
  invitations:db.prepare("SELECT t.id,t.name FROM team_access a JOIN teams t ON t.id=a.team WHERE t.org=? AND a.user=? AND a.state='invited' ORDER BY t.name").all(org,user.id),
  teams:db.prepare('SELECT t.id,t.name,t.department,(SELECT count(*) FROM team_people p WHERE p.team=t.id) count FROM teams t WHERE t.org=? AND (?=1 OR t.department=?) ORDER BY t.name').all(org,isCreator??0,department),
  people:db.prepare('SELECT u.id,u.name FROM users u JOIN memberships m ON u.id=m.user WHERE m.org=? ORDER BY u.name').all(org)
 })
})
teams.post('/',validate(teamInput),(req,res)=>{res.json({id:createTeam(res.locals.user,req.body.name,req.body.description,req.body.department)})})
teams.get('/:id',(req,res)=>{
 const user=res.locals.user
 const id=Number(req.params.id)
 const entry=team(user,id)
 const access=one<{state:string}>('SELECT state FROM team_access WHERE team=? AND user=?',id,user.id)?.state
 const member=!!one('SELECT user FROM team_people WHERE team=? AND user=?',id,user.id)
 const requests=entry.lead===user.id?db.prepare("SELECT u.id,u.name FROM team_access a JOIN users u ON u.id=a.user WHERE team=? AND state='requested'").all(id):[]
 const count=one<{n:number}>('SELECT count(*) n FROM team_people WHERE team=?',id)?.n
 res.json({...entry,access,member,requests,count})
})
teams.post('/:id/request',(req,res)=>{requestJoin(res.locals.user,Number(req.params.id));res.json({ok:true})})
teams.post('/:id/invite',validate(targetInput),(req,res)=>{invite(res.locals.user,Number(req.params.id),req.body.target);res.json({ok:true})})
teams.post('/:id/decision',validate(decisionInput),(req,res)=>{decide(res.locals.user,Number(req.params.id),req.body.accept);res.json({ok:true})})
