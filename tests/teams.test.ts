import {test,expect} from 'vitest'
import {account,workspace} from './setup'
test('department teams, invitations and private channel access',async()=>{
 const lead=await workspace()
 const other=await workspace('other')
 const member=await account('colleague')
 const path='/api/teams'
 const invitation=await lead.client.post('/api/invitations').send({email:member.email,department:lead.department}).expect(200)
 await member.client.post('/api/invitations/accept').send(invitation.body).expect(200)
 await member.client.post(path).send({name:'Launch',description:'Notes',department:other.department}).expect(400)
 const {body:{id}}=await member.client.post(path).send({name:'Launch',description:'Notes'}).expect(200)
 const list=await member.client.get('/api/rooms').expect(200)
 const room=list.body[0].id
 await other.client.get(path+'/'+id).expect(404)
 expect((await lead.client.get(path+'/'+id).expect(200)).body.department).toBe(lead.department)
 await lead.client.get('/api/rooms/'+room).expect(404)
 await lead.client.post(path+'/'+id+'/request').send({}).expect(200)
 await lead.client.post(path+'/'+id+'/invite').send({target:member.id}).expect(403)
 await member.client.post(path+'/'+id+'/invite').send({target:lead.id}).expect(200)
 await lead.client.post(path+'/'+id+'/decision').send({accept:false}).expect(200)
 await lead.client.get('/api/rooms/'+room).expect(404)
 await member.client.post(path+'/'+id+'/invite').send({target:lead.id}).expect(200)
 await lead.client.post(path+'/'+id+'/decision').send({accept:true}).expect(200)
 await lead.client.post(path+'/'+id+'/decision').send({accept:true}).expect(404)
 await lead.client.post('/api/rooms/'+room).send({body:'Ready'}).expect(200)
 expect((await member.client.get('/api/rooms/'+room)).body.messages[0].body).toBe('Ready')
})
