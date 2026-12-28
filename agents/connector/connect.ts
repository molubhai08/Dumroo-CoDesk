import {createInterface} from 'node:readline/promises'
import WebSocket from 'ws'
import {resolveProvider} from '../adapters/provider'
import {run} from './runtime'
import type {Work} from '../../shared/protocol'
import {credential,credentialPath,readCredential,saveCredential,forgetCredential} from './credentials'

const port=Number(process.env.PORT||4317)
const url=new URL(process.env.SERVER_URL||'http://127.0.0.1:'+port)
if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw Error('SERVER_URL must be an HTTP or HTTPS server URL.')
const base=url.toString().replace(/\/+$/,'')
const wsBase=base.replace(/^http/,'ws')
const profile=process.env.AGENT_PROFILE||'default'
const file=credentialPath(base,profile)
if(process.argv.includes('--forget')){
 await forgetCredential(file)
 console.error('Saved pairing removed for profile '+profile)
 process.exit(0)
}
const live=!process.argv.includes('--rules')
const provider=live?resolveProvider():'rules'
let saved=await readCredential(file)
if(!saved){
 let code=(process.env.AGENT_CODE||'').trim()
 if(!code){
  const input=createInterface({input:process.stdin,output:process.stdout})
  code=(await input.question('Single-use connection code: ')).trim()
  input.close()
 }
 const response=await fetch(base+'/api/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error('Pairing failed. Generate a fresh code.')
 saved=credential.parse(await response.json())
 await saveCredential(file,saved)
 console.error('Pairing saved for profile '+profile)
}
const identity=saved
let stopped=false
let attempt=0
let socket:WebSocket|undefined
let retry:NodeJS.Timeout|undefined
function stop(){
 stopped=true
 clearTimeout(retry)
 socket?.terminate()
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
function connect(){
 if(stopped)return
 let confirmed=false
 const ws=new WebSocket(wsBase+'/connect',{headers:{Authorization:'Bearer '+identity.secret,'X-Runtime':provider},handshakeTimeout:15000})
 socket=ws
 let alive=true
 const heartbeat=setInterval(()=>{if(!alive)ws.terminate();alive=false},45000)
 ws.on('ping',()=>{alive=true})
 ws.on('error',()=>console.error('Connection interrupted.'))
 ws.on('close',(code)=>{
  clearInterval(heartbeat)
  if(stopped)return
  if(code===1008){
   stopped=true
   console.error('Pairing rejected or revoked. Clear it with --forget and pair again.')
   return
  }
  const delay=Math.min(30000,1000*2**Math.min(attempt++,5))
  console.error('Disconnected. Reconnecting in '+delay/1000+' seconds.')
  retry=setTimeout(connect,delay)
 })
 ws.on('message',async raw=>{
  let data
  try{data=JSON.parse(raw.toString())}catch{return}
  if(data.connected){confirmed=true;attempt=0;console.log('Connected',data.connected,identity.role,provider,'profile',profile);return}
  if(data.error){console.error(data.error);return}
  if(!confirmed)return
  const work:Work=data
  if(work.role!==identity.role)return
  const send=(action:string,result?:string)=>{
   if(!stopped&&socket===ws&&ws.readyState===1)ws.send(JSON.stringify({id:work.id,action,result}))
  }
  if(work.offer){send('accept');return}
  try{send('deliver',await run(work,live))}catch{send('error')}
 })
}
connect()
