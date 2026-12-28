import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
export async function infer(prompt:string){
 const cwd=await mkdtemp(join(tmpdir(),'codesk-'))
 try{
  return await new Promise<string>((resolve,reject)=>{
   const proc=spawn('codex',['exec','--ignore-user-config','--ephemeral','--no-subagents','--no-read-memories',
    '--web-search','disabled','--disable','shell_tool','--sandbox','read-only','--skip-git-repo-check','--effort','low','-'],
    {cwd,windowsHide:true,timeout:90000})
   let answer=''
   proc.stdout.on('data',chunk=>answer+=chunk)
   proc.stderr.resume()
   proc.stdin.on('error',reject)
   proc.on('error',reject)
   proc.on('close',code=>code===0?resolve(answer.trim()):reject(Error('CLI failed')))
   proc.stdin.end(prompt)
  })
 }finally{await rm(cwd,{recursive:true,force:true})}
}
