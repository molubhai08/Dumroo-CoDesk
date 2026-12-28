import {checkDepartment} from './membership'
import {db,one,execute} from '../db/database'
import {fail} from '../middleware/errors'
import type {User} from '../../shared/types'
export function scope(user:User){
 if(!user.membership) fail(403,'Join a workspace first.')
 return user.membership
}
export function team(user:User,id:number){
 const item=one<{id:number;name:string;description:string;lead:number;department:number}>('SELECT * FROM teams WHERE id=? AND org=?',id,scope(user).org)
 if(!item) fail(404,'Team unavailable.')
 const membership=scope(user)
 if(!membership.isCreator&&membership.department!==item.department){
  const permitted=one(`SELECT user FROM team_people WHERE team=? AND user=?
   UNION SELECT user FROM team_access WHERE team=? AND user=? AND state='invited'`,id,user.id,id,user.id)
  if(!permitted) fail(404,'Team unavailable.')
 }
 return item
}
export const createTeam=db.transaction((user:User,name:string,description:string,selected?:number)=>{
 const {org,department:assigned,isCreator}=scope(user)
 if(selected!==undefined&&!isCreator) fail(400,'Your department is assigned by the workspace.')
 const department=selected??assigned
 if(!department) fail(403,'Ask an administrator to assign your department.')
 checkDepartment(org,department)
 const id=execute('INSERT INTO teams(org,department,lead,name,description) VALUES(?,?,?,?,?)',org,department,user.id,name,description)
 execute('INSERT INTO team_people VALUES(?,?)',id,user.id)
 execute('INSERT INTO rooms(org,team) VALUES(?,?)',org,id)
 return id
})
export function invite(user:User,id:number,target:number){
 if(team(user,id).lead!==user.id) fail(403,'Team lead access required.')
 if(!one('SELECT user FROM memberships WHERE org=? AND user=?',scope(user).org,target)) fail(404,'Member unavailable.')
 if(one('SELECT user FROM team_people WHERE team=? AND user=?',id,target)) fail(409,'Already a team member.')
 execute("INSERT INTO team_access VALUES(?,?,'invited') ON CONFLICT(team,user) DO UPDATE SET state='invited'",id,target)
}
export function requestJoin(user:User,id:number){
 team(user,id)
 if(one('SELECT user FROM team_people WHERE team=? AND user=?',id,user.id)) fail(409,'Already a team member.')
 execute("INSERT INTO team_access VALUES(?,?,'requested') ON CONFLICT DO NOTHING",id,user.id)
}
export const decide=db.transaction((user:User,id:number,accept:boolean)=>{
 team(user,id)
 if(!db.prepare("DELETE FROM team_access WHERE team=? AND user=? AND state='invited'").run(id,user.id).changes) fail(404,'Invitation unavailable.')
 execute('DELETE FROM team_codes WHERE team=? AND email=?',id,user.email)
 if(accept) execute('INSERT INTO team_people VALUES(?,?)',id,user.id)
})
