import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises'
import {z} from 'zod'

export const credential=z.object({secret:z.string().regex(/^[a-f0-9]{64}$/),role:z.enum(['answer','coordinate','reconcile','verify'])})
export type Credential=z.infer<typeof credential>
export function credentialPath(base:string,profile:string){
 if(!/^[a-zA-Z0-9_-]{1,48}$/.test(profile))throw Error('AGENT_PROFILE must contain 1–48 letters, numbers, underscores or hyphens.')
 const key=createHash('sha256').update(base).digest('hex').slice(0,20)
 return join(homedir(),'.codesk','agents',key,profile+'.json')
}
export async function readCredential(file:string){
 try{return credential.parse(JSON.parse(await readFile(file,'utf8')))}
 catch(error){
  if((error as NodeJS.ErrnoException).code==='ENOENT')return undefined
  throw Error('Cannot read saved pairing. Use --forget to clear it.')
 }
}
export async function saveCredential(file:string,value:Credential){
 const {dirname}=await import('node:path')
 await mkdir(dirname(file),{recursive:true,mode:0o700})
 const temporary=file+'.'+process.pid+'.tmp'
 try{
  await writeFile(temporary,JSON.stringify(value),{mode:0o600,flag:'wx'})
  await rename(temporary,file)
 }finally{await rm(temporary,{force:true})}
}
export const forgetCredential=(file:string)=>rm(file,{force:true})
