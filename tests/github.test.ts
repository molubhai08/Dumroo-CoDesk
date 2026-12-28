import {expect,test,vi,afterEach} from 'vitest'
import {workspace} from './setup'
import {sources} from '../server/services/github'
afterEach(()=>vi.restoreAllMocks())

async function fixture(name:string){
 const owner=await workspace(name)
 await owner.client.post('/api/teams').send({name,description:'',department:owner.department}).expect(200)
 const id=(await owner.client.get('/api/rooms')).body[0].id
 const path='/api/rooms/'+id
 const attach=(url='https://github.com/org/repo')=>owner.client.post(path+'/repository').send({url})
 return {owner,id,path,attach}
}
const sha='b'.repeat(40)
const head=()=>Response.json([{sha,commit:{tree:{sha}}}])
test('rejects outsiders and noncanonical destinations before retrieval',async()=>{
 const {attach,path}=await fixture('Access')
 const outsider=await workspace('Outside')
 const fetch=vi.spyOn(globalThis,'fetch').mockRejectedValue(Error())
 await outsider.client.get(path).expect(404)
 await outsider.client.post(path+'/repository').send({url:'https://github.com/org/repo'}).expect(404)
 for(const url of ['http://github.com/org/repo','https://github.com@localhost/org/repo','https://github.com/org/..','https://github.com/org/repo?url=x','https://github.com/org/repo/tree/main','https://github.com/org/%2e%2e'])await attach(url).expect(400)
 expect(fetch).not.toHaveBeenCalled()
})
test('bounded API rejects rate limits, missing repos, redirects, huge responses and unsupported trees',async()=>{
 const {attach}=await fixture('Bounds')
 const fetch=vi.spyOn(globalThis,'fetch')
 for(const status of [429,404,302]){
  fetch.mockResolvedValueOnce(new Response(null,{status}))
  await attach().expect(status===429?429:422)
 }
 fetch.mockResolvedValueOnce(new Response('x'.repeat(2000001)))
 await attach().expect(413)
 const blob={sha,mode:'100644',type:'blob',size:20,path:'a.ts'}
 fetch.mockResolvedValueOnce(head()).mockResolvedValueOnce(Response.json({truncated:false,tree:[
  {...blob,size:65537},{...blob,path:'a.bin'},{...blob,mode:'120000'},{...blob,path:'../a.ts'}
 ]}))
 await attach().expect(422)
 for(const [url,options] of fetch.mock.calls){
  expect(String(url)).toMatch(/^https:\/\/api\.github\.com\/repos\/org\/repo\//)
  expect(options?.redirect).toBe('error')
 }
})
test('ranks matching paths, caps blob count and excerpts, skips binary bytes',async()=>{
 const {attach,id}=await fixture('Rank')
 const data=Buffer.from('x'.repeat(6000))
 const tree=Array.from({length:10},(_,i)=>({sha,mode:'100644',type:'blob',size:data.length,path:i===9?'auth.ts':i+'.ts'}))
 const fetch=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(head()).mockResolvedValueOnce(Response.json({truncated:false,tree}))
  .mockImplementation(async()=>Response.json({encoding:'base64',content:data.toString('base64')}))
 await attach().expect(200)
 const repo=await sources(id,'Explain authentication')
 expect(repo?.files[0].path).toBe('auth.ts')
 expect(repo?.files[0].excerpt.length).toBe(3200)
 expect(fetch).toHaveBeenCalledTimes(7)
 data.fill(0)
 await expect(sources(id,'auth')).rejects.toThrow(/binary/)
})
