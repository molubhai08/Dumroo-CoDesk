import {test,expect,vi} from 'vitest'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Conversation} from '../client/components/conversation/Conversation'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {mkdtemp,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {workspace} from './setup'
import {app} from '../server/app'
import {gateway} from '../server/realtime/gateway'
import {sockets} from '../server/services/network'

test('stdio client pairs, resumes, accepts, delivers, reviews and handles stop and revocation',async()=>{
 const owner=await workspace('bridge')
 await owner.client.post('/api/teams').send({name:'Bridge',description:'',department:owner.department}).expect(200)
 const room='/api/rooms/'+(await owner.client.get('/api/rooms')).body[0].id
 const server=app.listen(0,'127.0.0.1')
 gateway(server)
 await once(server,'listening')
 const home=await mkdtemp(join(tmpdir(),'codesk-mcp-'))
 const address=server.address() as {port:number}
 async function open(profile:string){
  const client=new Client({name:'test',version:'1'})
  await client.connect(new StdioClientTransport({command:process.execPath,args:[resolve('node_modules/tsx/dist/cli.mjs'),resolve('agents/connector/antigravity.ts')],
   env:{HOME:home,USERPROFILE:home,SERVER_URL:'http://127.0.0.1:'+address.port,AGENT_PROFILE:profile}}))
  return client
 }
 async function call(client:Client,name:string,args={}){
  const result=await client.callTool({name:'codesk_'+name,arguments:args})
  return JSON.parse((result.content as {text:string}[])[0].text)
 }
 async function pair(client:Client,name:string){
  const {body:{code}}=await owner.client.post(room+'/pair').send({name}).expect(200)
  expect(await call(client,'pair',{code})).toEqual({state:'connecting'})
  await vi.waitFor(async()=>expect((await call(client,'status')).state).toBe('connected'))
 }
 let a=await open('one')
 const b=await open('two')
 try{
  expect((await a.listTools()).tools).toHaveLength(4)
  await pair(a,'Primary')
  await a.close()
  await vi.waitFor(()=>expect(sockets.size).toBe(0))
  a=await open('one')
  await vi.waitFor(async()=>expect((await call(a,'status')).state).toBe('connected'))
  await pair(b,'Peer')
  async function pending(client:Client){
   await vi.waitFor(async()=>expect((await call(client,'pending')).work).toBeTruthy())
   return (await call(client,'pending')).work
  }
  const sha='a'.repeat(40),source=Buffer.from('export const refund = paid - fee')
  const github=vi.spyOn(globalThis,'fetch')
   .mockResolvedValueOnce(Response.json([{sha,commit:{tree:{sha}}}]))
   .mockResolvedValueOnce(Response.json({truncated:false,tree:[{mode:'100644',type:'blob',sha,size:source.length,path:'src/refund.ts'}]}))
   .mockResolvedValueOnce(Response.json({encoding:'base64',content:source.toString('base64')}))
  await owner.client.post(room+'/repository').send({url:'https://github.com/example/refunds.git'}).expect(200)
  await owner.client.post(room).send({body:'@Primary Where is the refund calculation?'}).expect(200)
  github.mockRestore()
  const question=await pending(a)
  expect(question.repository.files[0].excerpt).toBe(source.toString())
  await call(a,'reply',{id:question.id,text:'See src/refund.ts'})
  const data=(await owner.client.get(room)).body
  const link='https://github.com/example/refunds/blob/'+sha+'/src/refund.ts'
  expect(data.messages.at(-1).body).toContain(link)
  const html=renderToStaticMarkup(createElement(Conversation,{data,reload:async()=>{}}))
  expect(html).toContain('href="'+link+'"')
  expect(html).toContain('src/refund.ts @ aaaaaaaa')
  await owner.client.post(room+'/repository').send({url:null}).expect(200)
  await owner.client.post(room).send({body:'@Primary check'}).expect(200)
  const {id}=await pending(a)
  expect(await call(a,'reply',{id:id+1,text:'wrong'})).toMatch(/Stale/)
  expect(await call(a,'reply',{id,text:'HELP @Peer check'})).toEqual({delivered:id})
  const review=await pending(b)
  expect(review.review).toBe(true)
  expect(await call(b,'reply',{id:review.id,text:'HELP @Primary loop'})).toMatch(/unavailable/)
  expect(await call(b,'reply',{id:review.id,text:'Reviewed'})).toEqual({delivered:review.id})
  expect((await owner.client.get(room)).body.messages.at(-1).body).toBe('Reviewed')
  await owner.client.post(room).send({body:'@Primary stop'}).expect(200)
  const next=await pending(a)
  await owner.client.post('/api/agents/decide').send({id:next.id,action:'stop'}).expect(200)
  await vi.waitFor(async()=>expect((await call(a,'pending')).work).toBeNull())
  expect(await call(a,'reply',{id:next.id,text:'late'})).toMatch(/closed/)
  const agent=(await owner.client.get(room)).body.agents.find((v:{name:string})=>v.name==='Primary')
  await owner.client.post('/api/agents/revoke').send({id:agent.id}).expect(200)
  await vi.waitFor(async()=>expect((await call(a,'status')).state).toBe('revoked'),{timeout:5000})
 }finally{
  vi.restoreAllMocks()
  await Promise.all([a.close(),b.close()])
  server.close()
  await rm(home,{recursive:true,force:true})
 }
},30000)
