import {db,one,execute} from '../db/database'
import {scope} from './teams'
import {fail} from '../middleware/errors'
import type {User} from '../../shared/types'
export function rooms(user:User,id?:number){
 return db.prepare(`SELECT r.id, COALESCE(t.name,pj.name,u.name) name,r.team,pj.id project,pj.state FROM rooms r
 LEFT JOIN teams t ON t.id=r.team LEFT JOIN projects pj ON pj.room=r.id
 LEFT JOIN users u ON u.id=CASE WHEN r.first=? THEN r.second ELSE r.first END
 WHERE r.org=? AND (EXISTS(SELECT 1 FROM team_people p WHERE p.team=r.team AND p.user=?) OR r.first=? OR r.second=? OR EXISTS(SELECT 1 FROM project_people pp WHERE pp.project=pj.id AND pp.user=?))
 AND (? IS NULL OR r.id=?) ORDER BY name`).all(user.id,scope(user).org,user.id,user.id,user.id,user.id,id??null,id??null) as {id:number;name:string;team:number|null;project:number|null;state:string|null}[]
}
export const direct=db.transaction((user:User,target:number)=>{
 const {org}=scope(user)
 if(target===user.id||!one('SELECT user FROM memberships WHERE org=? AND user=?',org,target)) fail(404,'Colleague unavailable.')
 const first=Math.min(user.id,target),second=Math.max(user.id,target)
 return one<{id:number}>('SELECT id FROM rooms WHERE org=? AND first=? AND second=?',org,first,second)?.id
   ?? execute('INSERT INTO rooms(org,first,second) VALUES(?,?,?)',org,first,second)
})
export function room(user:User,id:number){
 const entry=rooms(user,id)[0]
 if(!entry) fail(404,'Conversation unavailable.')
 return entry
}
export function history(user:User,id:number){
 const entry=room(user,id)
 const participants=db.prepare(`SELECT u.id,u.name FROM users u JOIN rooms r ON r.id=?
 WHERE u.id IN(r.first,r.second) OR EXISTS(SELECT 1 FROM team_people p WHERE p.team=r.team AND p.user=u.id) OR EXISTS(SELECT 1 FROM project_people pp JOIN projects pj ON pj.id=pp.project WHERE pj.room=r.id AND pp.user=u.id) ORDER BY u.name`).all(id)
 const messages=db.prepare('SELECT m.id AS id,u.name,m.body,m.created AS created,0 agent FROM messages m JOIN users u ON u.id=m.sender WHERE room=? UNION ALL SELECT -r.id AS id,coalesce((SELECT a.name || \' (\' || d.name || \' · External Agent)\' FROM external_requests x JOIN departments d ON d.id=x.target WHERE x.reply=r.id),a.name),r.body,r.created AS created,1 agent FROM chat_agent_replies r JOIN agents a ON a.id=r.agent WHERE r.room=? ORDER BY created DESC, id DESC LIMIT 100').all(id,id).reverse()
 return {...entry,participants,messages}
}
export function send(user:User,id:number,body:string){
 if(room(user,id).state==='archived')fail(409,'Project is archived.')
 execute('INSERT INTO messages(room,sender,body,created) VALUES(?,?,?,?)',id,user.id,body,Date.now())
}
