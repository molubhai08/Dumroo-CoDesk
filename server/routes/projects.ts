import {Router} from 'express'
import {z} from 'zod'
import {db,one,execute} from '../db/database'
import {scope} from '../services/teams'
import {validate} from '../middleware/validate'
import {fail} from '../middleware/errors'
import {audit} from '../services/audit'

const id=z.number().int().positive()
const proposal=z.strictObject({
 name:z.string().trim().min(1).max(80),
 description:z.string().trim().min(1).max(500),
 people:z.array(id).min(1).max(30)
})
export const projects=Router()

projects.get('/',(_req,res)=>{
 const user=res.locals.user
 const {org,role}=scope(user)
 res.json(db.prepare(`SELECT p.id,p.name,p.description,p.state,p.room,p.owner FROM projects p WHERE org=?
 AND (owner=? OR (?='admin' AND state='pending') OR (state IN ('active','archived')
 AND EXISTS(SELECT 1 FROM project_people s WHERE s.project=p.id AND s.user=?))) ORDER BY p.id DESC`).all(org,user.id,role,user.id))
})
projects.post('/',validate(proposal),(req,res)=>{
 const user=res.locals.user
 const {org,department}=scope(user)
 const {name,description,people}=req.body as z.infer<typeof proposal>
 const key=db.transaction(()=>{
  if(!department)fail(403,'Department assignment required.')
  const participants=[...new Set([user.id,...people])]
  const departments=new Set(participants.map(person=>{
   const member=one<{department:number|null}>('SELECT department FROM memberships WHERE org=? AND user=?',org,person)
   if(!member?.department)fail(400,'Select colleagues with assigned departments in this workspace.')
   return member.department
  }))
  if(departments.size<2)fail(400,'Select participants from at least two departments.')
  const project=execute("INSERT INTO projects(org,owner,name,description,state) VALUES(?,?,?,?,'pending')",org,user.id,name,description)
  for(const person of participants)execute('INSERT INTO project_people VALUES(?,?)',project,person)
  audit(user.id,'project proposed',String(project))
  return project
 })()
 res.json({id:key})
})
projects.get('/:id/participants',(req,res)=>{
 const user=res.locals.user
 const {org,role}=scope(user)
 const key=Number(req.params.id)
 if(!one(`SELECT id FROM projects WHERE id=? AND org=? AND (owner=? OR (?='admin' AND state='pending') OR
 (state IN ('active','archived') AND EXISTS(SELECT 1 FROM project_people WHERE project=projects.id AND user=?)))`,key,org,user.id,role,user.id))fail(404,'Project unavailable.')
 res.json(db.prepare(`SELECT u.id,u.name,d.name department FROM project_people p JOIN users u ON u.id=p.user
 JOIN memberships m ON m.user=u.id LEFT JOIN departments d ON d.id=m.department WHERE project=? ORDER BY u.name`).all(key))
})
projects.post('/:id',validate(z.strictObject({action:z.enum(['approve','reject','archive'])})),(req,res)=>{
 const user=res.locals.user
 const {org,role}=scope(user)
 const key=Number(req.params.id)
 const action=req.body.action
 db.transaction(()=>{
  const project=one<{owner:number;state:string}>('SELECT owner,state FROM projects WHERE id=? AND org=?',key,org)
  if(!project)fail(404,'Project unavailable.')
  if(action==='archive'){
   if(project.state!=='active'||project.owner!==user.id&&role!=='admin')fail(403,'Archive unavailable.')
   execute("UPDATE projects SET state='archived' WHERE id=?",key)
  }else{
   if(role!=='admin'||project.state!=='pending')fail(403,'Approval unavailable.')
   if(action==='approve'){
    const room=execute('INSERT INTO rooms(org) VALUES(?)',org)
    execute("UPDATE projects SET state='active',room=? WHERE id=?",room,key)
   }else execute("UPDATE projects SET state='rejected' WHERE id=?",key)
  }
  audit(user.id,'project '+action,String(key))
 })()
 res.json({ok:true})
})
