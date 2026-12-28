import {test,expect} from 'vitest'
import {workspace,account} from './setup'
test('approval opens a scoped project room and archival blocks writes',async()=>{
 const admin=await workspace()
 const colleague=await account('marketing')
 const outsider=await workspace('outside')
 const org='/api/organizations'
 const {body:dept}=await admin.client.post(org+'/departments').send({name:'Marketing'}).expect(200)
 await admin.client.post(org+'/assign').send({user:admin.id,department:admin.department}).expect(200)
 const {body:invite}=await admin.client.post('/api/invitations').send({email:colleague.email,department:dept.id}).expect(200)
 await colleague.client.post('/api/invitations/accept').send(invite).expect(200)
 await admin.client.post('/api/teams').send({name:'Private',description:'Private channel'}).expect(200)
 const {body:rooms}=await admin.client.get('/api/rooms').expect(200)
 const teamRoom='/api/rooms/'+rooms[0].id
 const path='/api/projects'
 const input={name:'Launch',description:'Prepare launch copy',people:[admin.id]}
 await colleague.client.post(path).send({...input,people:[outsider.id]}).expect(400)
 const {body:{id}}=await colleague.client.post(path).send(input).expect(200)
 await outsider.client.get(path+'/'+id+'/participants').expect(404)
 await colleague.client.post(path+'/'+id).send({action:'approve'}).expect(403)
 expect((await colleague.client.get('/api/rooms')).body).toHaveLength(0)
 await admin.client.post(path+'/'+id).send({action:'approve'}).expect(200)
 await admin.client.post(path+'/'+id).send({action:'approve'}).expect(403)
 const {body:[room]}=await colleague.client.get('/api/rooms').expect(200)
 const url='/api/rooms/'+room.id
 await outsider.client.get(url).expect(404)
 await colleague.client.get(teamRoom).expect(404)
 await colleague.client.post(url).send({body:'Launch draft'}).expect(200)
 expect((await admin.client.get(url).expect(200)).body.messages[0].body).toBe('Launch draft')
 await colleague.client.post(path+'/'+id).send({action:'archive'}).expect(200)
 await colleague.client.post(url).send({body:'Closed'}).expect(409)
 await colleague.client.get(url).expect(200)
})
