import {Router} from 'express'
import {z} from 'zod'
import type WebSocket from 'ws'
import {db,execute} from '../db/database'
import {validate} from '../middleware/validate'
import {agent,decide,load,network,respond,sockets,start} from '../services/network'
import {events} from '../services/verification'
import type {User} from '../../shared/types'

const action=z.enum(['ask','start','next','approve','reject','stop','identity','review','bad','offline'])
const input=z.strictObject({actions:z.array(action).max(24)})
export const demo=Router()

// Each request replays its tab's choices inside a synchronous savepoint.
// Only synthetic accounts and transports are used. Never persist demo writes.
function replay(actions:z.infer<typeof action>[]){
 const connections:number[]=[]
 db.exec('SAVEPOINT demo_run')
 try{
  const org=execute("INSERT INTO organizations(name) VALUES('Northstar')")
  const department=execute("INSERT INTO departments(org,name) VALUES(?,'Engineering')",org)
  function member(name:string,admin=false):User{
   const email=name+'-'+org+'@demo.invalid'
   const id=execute("INSERT INTO users(name,email,hash) VALUES(?,?,'disabled')",name,email)
   const role=admin?'admin':'member'
   execute('INSERT INTO memberships VALUES(?,?,?,?)',id,org,department,role)
   return {id,name,email,membership:{role,department,departmentName:'Engineering',org,organization:'Northstar'}}
  }
  const owner=member('Maya',true)
  const outsider=member('TestReviewer')
  const team=execute("INSERT INTO teams(org,department,lead,name,description) VALUES(?,?,?,'Payments','Refunds')",org,department,owner.id)
  execute('INSERT INTO team_people VALUES(?,?)',team,owner.id)
  execute('INSERT INTO rooms(org,team) VALUES(?,?)',org,team)
  function worker(name:string,role:string,person:string){
   const user=member(person)
   const id=execute("INSERT INTO agents(org,owner,name,role,credential,runtime) VALUES(?,?,?,?,?,'Simulated')",org,user.id,name,role,'demo-'+org+name)
   if(role==='coordinate')execute('INSERT INTO team_people VALUES(?,?)',team,user.id)
   connections.push(id)
   sockets.set(id,{readyState:1,send:()=>{}} as unknown as WebSocket)
   return id
  }
  worker('Atlas','coordinate','Dev')
  const ledger=worker('Ledger','reconcile','Noah')
  const scout=worker('Scout','verify','Priya')
  const guide=worker('Guide','answer','Ari')
  const tester=worker('Test agent','test','Quinn')
  const checks:string[]=[]
  let job=0
  let answer=''
  const completed=events.filter(row=>row[3]==='completed').map(row=>row[0])
  const unique=[...new Set(completed)]
  const totals:Record<string,number>={}
  for(const id of unique){
   const [,currency,amount]=events.find(row=>row[0]===id)!
   totals[currency]=(totals[currency]||0)+amount
  }
  function advance(id:number,bad=false){
   const current=load(id)
   respond(current.agent,id,'accept')
   const result=current.stage==='coordinate'?completed:current.stage==='reconcile'?unique:totals
   respond(current.agent,id,'deliver',JSON.stringify(bad?{USD:2750,EUR:800}:result))
  }
  function check(label:string,attempt:()=>void){
   let outcome='Allowed'
   try{attempt()}catch(e){
    if(!(e instanceof Error)||!('status' in e)||![403,409].includes(Number(e.status)))throw e
    outcome='Blocked · '+e.message
   }
   checks.push(label+' · '+outcome)
  }
  for(const step of actions){
   if(step==='ask'){
    const id=start(owner,null,'Can I export refunds?',guide)
    respond(guide,id,'accept')
    respond(guide,id,'deliver','Completed refund reports support CSV export. Scheduled exports await approval.')
    answer=load(id).result
   }else if(step==='offline'){
    sockets.delete(ledger)
   }else if(step==='start'){
    job=start(owner,team,'Reconcile completed refunds')
    advance(job)
   }else if(step==='next')advance(job)
   else if(step==='stop'){
    const assigned=load(job).agent
    decide(owner,job,'stop','')
    check('Late submission after stop',()=>respond(assigned,job,'deliver','[]'))
   }else if(step==='approve'||step==='reject')decide(owner,job,step,'')
   else if(step==='identity'){
    const id=start(owner,null,'Identity check',guide)
    check('Test agent tried to answer as Guide · trust 0 → 0',()=>respond(tester,id,'accept'))
    decide(owner,id,'stop','')
   }else if(step==='review'||step==='bad'){
    // A separate synthetic job keeps the main approval under the visitor's control.
    db.exec('SAVEPOINT validation_case')
    if(step==='bad'){
     execute('UPDATE agents SET revoked=1 WHERE id=?',scout)
     execute('UPDATE agents SET role=? WHERE id=?','verify',tester)
    }
    const id=start(owner,team,'Validation case')
    advance(id)
    advance(id)
    if(step==='review'){
     advance(id)
     decide(owner,id,'approve','')
     check('Unrelated account attempted a positive review · credit 0',()=>decide(outsider,id,'review','Excellent'))
    }else{
     const before=agent(tester)!.score
     advance(id,true)
     checks.push('Incorrect USD 27.50 instead of 15.00 · '+load(id).state+' · Test agent trust '+before+' → '+agent(tester)!.score)
    }
    db.exec('ROLLBACK TO validation_case; RELEASE validation_case')
   }
  }

  const view=network(owner)
  return {answer,checks,agents:view.agents.filter(a=>a.id!==tester),job:view.jobs.find(j=>j.id===job),events}
 }finally{
  for(const id of connections)sockets.delete(id)
  db.exec('ROLLBACK TO demo_run; RELEASE demo_run')
 }
}
demo.post('/',validate(input),(req,res)=>{res.json(replay(req.body.actions))})
