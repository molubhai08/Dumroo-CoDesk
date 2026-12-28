import {test,expect} from 'vitest'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {credentialPath,readCredential,saveCredential,forgetCredential} from '../agents/connector/credentials'
test('pairings survive restart, isolate profiles and support forgetting',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'codesk-pairing-test-'))
 const file=join(directory,'agent.json')
 try{
  expect(await readCredential(file)).toBeUndefined()
  const value={secret:'a'.repeat(64),role:'answer' as const}
  await saveCredential(file,value)
  expect(await readCredential(file)).toEqual(value)
  expect(credentialPath('https://one.example','atlas')).not.toBe(credentialPath('https://two.example','atlas'))
  expect(credentialPath('https://one.example','atlas')).not.toBe(credentialPath('https://one.example','scout'))
  expect(()=>credentialPath('https://one.example','../bad')).toThrow()
  await forgetCredential(file)
  expect(await readCredential(file)).toBeUndefined()
 }finally{await rm(directory,{recursive:true,force:true})}
})
