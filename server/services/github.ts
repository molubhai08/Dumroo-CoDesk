import {z} from 'zod'
import {one,execute} from '../db/database'
import {fail} from '../middleware/errors'
import {room} from './messaging'
import type {User} from '../../shared/types'

const hash=z.string().regex(/^[a-f0-9]{40}$/)
const entry=z.object({path:z.string(),sha:hash,size:z.number().int().optional(),type:z.string(),mode:z.string()})
type File=z.infer<typeof entry>
type Pin={slug:string;sha:string}

async function github<T>(path:string,schema:z.ZodType<T>,limit=2000000){
 try{
  const res=await fetch('https://api.github.com/repos/'+path,{
   redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/vnd.github+json'}
  })
  if([403,429].includes(res.status))fail(429,'GitHub denied access or reached its rate limit. Retry later.')
  if(!res.ok||!res.body)fail(422,'Public repository or source unavailable.')
  const chunks:Buffer[]=[]
  for await(const chunk of res.body as unknown as AsyncIterable<Uint8Array>){
   limit-=chunk.byteLength
   if(limit<0)fail(413,'GitHub response too large.')
   chunks.push(Buffer.from(chunk))
  }
  return schema.parse(JSON.parse(Buffer.concat(chunks).toString()))
 }catch(error){
  if(error instanceof Error&&'status' in error)throw error
  fail(422,'GitHub unavailable or returned an unsupported response.')
 }
}
export function pin(id:number){
 return one<Pin>('SELECT slug,sha FROM repositories WHERE room=?',id)
}
export function writable(user:User,id:number){
 if(room(user,id).state==='archived')fail(409,'Project is archived.')
}
export async function attach(user:User,id:number,url:string|null){
 writable(user,id)
 if(url===null){execute('DELETE FROM repositories WHERE room=?',id);return}
 const match=/^https:\/\/github\.com\/([a-z0-9-]{1,39})\/([a-z0-9_.-]{1,100})\/?$/i.exec(url)
 const name=match?.[2].replace(/\.git$/i,'')
 if(!match||!name||/^\.+$/.test(name))fail(400,'Use https://github.com/owner/repository')
 const slug=match[1]+'/'+name
 const [head]=await github(slug+'/commits?per_page=1',z.array(z.object({sha:hash,commit:z.object({tree:z.object({sha:hash})})})).min(1))
 const tree=await github(slug+'/git/trees/'+head.commit.tree.sha+'?recursive=1',z.object({tree:z.array(entry),truncated:z.boolean()}))
 if(tree.truncated)fail(413,'Repository tree too large.')
 const files=tree.tree.filter(f=>f.type==='blob'&&/^100(644|755)$/.test(f.mode)&&f.size&&f.size<=65536&&
  /^[\w./-]{1,220}\.(tsx?|jsx?|mjs|py|go|rs|java|cs|cpp|c|h|php|rb|sql|md|vue|svelte|kt|swift|css)$/i.test(f.path)&&
  !/(^|\/)(node_modules|vendor|dist|build|\.\.?)(\/|$)|\.min\./i.test(f.path))
 if(!files.length)fail(422,'No supported source files up to 64 KiB.')
 writable(user,id)
 execute('INSERT OR REPLACE INTO repositories VALUES(?,?,?,?)',id,slug,head.sha,JSON.stringify(files))
}
export async function sources(id:number,question:string){
 const repo=one<Pin&{files:string}>('SELECT * FROM repositories WHERE room=?',id)
 if(!repo)return
 const terms=[...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g))].filter(t=>!['the','where','what','explain','which','how','does','files','this','for'].includes(t)).slice(0,15)
 const score=(path:string)=>terms.reduce((s,t)=>s+(path.includes(t)?10:path.includes(t.slice(0,4))?5:0),0)
 const files=(JSON.parse(repo.files) as File[]).map(f=>{
  const p=f.path.toLowerCase()
  return {...f,rank:score(p)+score(p.split('/').pop()!)+(/(readme|app|index|main)\./.test(p)?2:0)-(/test|spec/.test(p)?3:0)}
 }).sort((a,b)=>b.rank-a.rank).slice(0,5)
 const results=await Promise.all(files.map(async f=>{
  const blob=await github(repo.slug+'/git/blobs/'+f.sha,z.object({encoding:z.literal('base64'),content:z.string()}),100000)
  const bytes=Buffer.from(blob.content,'base64')
  if(bytes.length!==f.size||bytes.includes(0))return
  let text:string
  try{text=new TextDecoder('utf8',{fatal:true}).decode(bytes)}catch{return}
  const lower=text.toLowerCase()
  const hit=terms.map(t=>lower.indexOf(t)).find(i=>i>=0)??0
  const start=Math.max(0,hit-800)
  return {url:'https://github.com/'+repo.slug+'/blob/'+repo.sha+'/'+f.path,path:f.path,excerpt:text.slice(start,start+3200)}
 }))
 const filesRead=results.filter(f=>!!f)
 if(!filesRead.length)fail(422,'Selected files are empty, binary or unsupported.')
 return {slug:repo.slug,sha:repo.sha,files:filesRead}
}
