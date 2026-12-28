import {test,expect,beforeEach} from 'vitest'
import {db} from '../server/db/database'
import {pair,redeem,sockets,start,respond,decide,revoke,load,agent,network} from '../server/services/network'
import {reply,type Role} from '../shared/protocol'
import type {User} from '../shared/types'
import type WebSocket from 'ws'
import {run} from '../agents/connector/runtime'
function person(id:number):User{
 return {id,name:'Member '+id,email:id+'@example.test',membership:{org:1,organization:'Test',department:1,departmentName:'Engineering',role:id===1?'admin':'member'}}
}
function connect(id:number,role:Role){
 const {id:key}=redeem(pair(person(id),role,role))
 sockets.set(key,{readyState:1,send:()=>{},terminate:()=>{}} as unknown as WebSocket)
 return key
}
beforeEach(()=>{
 sockets.clear()
 db.exec(`DELETE FROM rescue_notes; DELETE FROM verified_refunds; DELETE FROM reviews; DELETE FROM jobs; DELETE FROM agents;
 INSERT OR IGNORE INTO organizations VALUES(1,'Test');
 INSERT OR IGNORE INTO departments VALUES(1,1,'Engineering'),(2,1,'Marketing');`)
 for(let i=1;i<=6;i++){
  db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(i,i+'@example.test','Member '+i,'unused')
  db.prepare('INSERT OR REPLACE INTO memberships VALUES(?,1,?,?)').run(i,i===6?2:1,i===1?'admin':'member')
 }
 db.exec(`INSERT OR IGNORE INTO teams VALUES(1,1,1,1,'Backend','');
 INSERT OR IGNORE INTO team_people VALUES(1,1),(1,2);
 INSERT OR IGNORE INTO rooms(org,team) VALUES(1,1);
 DELETE FROM messages;`)
})
test('pairing expires, works once and rejects identity overrides',()=>{
 const code=pair(person(2),'Atlas','answer')
 redeem(code)
 expect(()=>redeem(code)).toThrow()
 const expired=pair(person(2),'Guide','answer')
 db.exec('UPDATE agents SET expires=0')
 expect(()=>redeem(expired)).toThrow()
 expect(reply.safeParse({id:1,action:'accept',agent:2}).success).toBe(false)
})
test('cross-department rescue stays blocked and unrelated submissions fail',()=>{
 connect(6,'reconcile')
 const other=connect(3,'coordinate')
 const a=connect(2,'coordinate')
 const id=start(person(1),1,'Refunds')
 expect(load(id).agent).toBe(a)
 expect(()=>respond(other,id,'accept')).toThrow()
 respond(a,id,'accept')
 respond(a,id,'deliver','["A","A","C","F","G"]')
 expect(load(id).state).toBe('blocked')
 expect(network(person(6)).jobs).toHaveLength(0)
})
test('incorrect work loses trust and cannot be published',()=>{
 const a=connect(2,'coordinate')
 const id=start(person(1),1,'Refunds')
 respond(a,id,'accept')
 respond(a,id,'deliver','["A"]')
 expect(load(id).state).toBe('rejected')
 expect(agent(a)?.score).toBe(-5)
 expect(()=>decide(person(1),id,'approve','')).toThrow()
})
test('stop and revocation reject subsequent results',()=>{
 const a=connect(2,'coordinate')
 const id=start(person(1),1,'Refunds')
 respond(a,id,'accept')
 decide(person(1),id,'stop','')
 expect(()=>respond(a,id,'deliver','[]')).toThrow()
 const next=start(person(1),1,'Refunds')
 revoke(person(2),a)
 expect(()=>respond(a,next,'accept')).toThrow()
 expect(sockets.has(a)).toBe(false)
})
test('unknown FAQ escalates privately to owner',async()=>{
 const a=connect(2,'answer')
 const id=start(person(1),null,'Unsupported question',a)
 respond(a,id,'accept')
 respond(a,id,'deliver',await run({id,offer:false,role:'answer',input:'Unsupported question'},false))
 expect(load(id).state).toBe('escalated')
 expect(()=>decide(person(3),id,'answer','No')).toThrow()
 decide(person(2),id,'answer','Owner reply')
 expect(network(person(3)).jobs).toHaveLength(0)
 expect(load(id).result).toBe('Owner reply')
})
test('approval gates publication, unrelated and duplicate reviews rejected',()=>{
 const a=connect(2,'coordinate'),b=connect(3,'reconcile'),c=connect(4,'verify')
 const id=start(person(1),1,'Refunds')
 for(const [worker,result] of [[a,'["A","A","C","F","G"]'],[b,'["A","C","F","G"]'],[c,'{"USD":1500,"EUR":800}']] as const){
  respond(worker,id,'accept')
  respond(worker,id,'deliver',result)
 }
 expect(load(id).state).toBe('pending')
 decide(person(2),id,'note','Check the duplicate.')
 expect(()=>decide(person(5),id,'note','No access')).toThrow()
 expect(network(person(3)).jobs[0].notes).toHaveLength(1)
 expect(()=>decide(person(5),id,'approve','')).toThrow()
 expect(db.prepare('SELECT * FROM messages').all()).toHaveLength(0)
 decide(person(1),id,'approve','')
 expect(()=>decide(person(2),id,'note','Archived')).toThrow()
 expect(()=>decide(person(1),id,'approve','')).toThrow()
 expect(db.prepare('SELECT * FROM messages').all()).toHaveLength(1)
 expect(()=>decide(person(5),id,'review','fake')).toThrow()
 expect(()=>decide(person(2),id,'review','self')).toThrow()
 decide(person(1),id,'review','Checked')
 expect(()=>decide(person(1),id,'review','duplicate')).toThrow()
 expect(agent(a)?.score).toBe(5)
})
