import {test,expect} from 'vitest'
import {workspace,account} from './setup'
test('direct conversations are scoped and keep the authenticated sender',async()=>{
 const lead=await workspace()
 const colleague=await account('peer')
 const outsider=await workspace('outsider')
 const invitation=await lead.client.post('/api/invitations').send({email:colleague.email,department:lead.department}).expect(200)
 await colleague.client.post('/api/invitations/accept').send(invitation.body).expect(200)
 await lead.client.post('/api/rooms/direct').send({target:outsider.id}).expect(404)
 const {body:{id}}=await lead.client.post('/api/rooms/direct').send({target:colleague.id}).expect(200)
 expect((await colleague.client.post('/api/rooms/direct').send({target:lead.id}).expect(200)).body.id).toBe(id)
 const url='/api/rooms/'+id
 await outsider.client.get(url).expect(404)
 await outsider.client.post(url).send({body:'Denied'}).expect(404)
 await colleague.client.post(url).send({body:'Forged',sender:lead.id}).expect(400)
 await colleague.client.post(url).send({body:'Hello'}).expect(200)
 expect((await lead.client.get(url).expect(200)).body.messages).toMatchObject([{name:'peer',body:'Hello'}])
})
