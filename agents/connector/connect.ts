import {createInterface} from 'node:readline/promises'
import WebSocket from 'ws'
import {resolveProvider} from '../adapters/provider'
import {run} from './runtime'
import type {Work} from '../../shared/protocol'
import {credential,credentialPath,readCredential,saveCredential,forgetCredential} from './credentials'

const port=Number(process.env.PORT||4317)
const address=process.env.SERVER_URL||'http://127.0.0.1:'+port
if(!URL.canParse(address))throw Error('Invalid SERVER_URL.')
const url=new URL(address)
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
function diagnostic(error:unknown){
 const e=error as NodeJS.ErrnoException
 const code=(e?.cause as NodeJS.ErrnoException)?.code||e?.code
 if(code==='ENOTFOUND'||code==='EAI_AGAIN')return code+' Check DNS and SERVER_URL.'
 if(code?.startsWith('ERR_SSL_')||code?.startsWith('ERR_TLS_')||code?.includes('CERT'))return 'TLS failed. Check the HTTPS hostname and certificate.'
 if(e?.name==='TimeoutError'||e?.message==='Opening handshake has timed out')return 'Connection timed out.'
 const status=e?.message?.match(/^Unexpected server response: (\d{3})$/)
 if(status)return 'HTTP '+status[1]+' Check WebSocket forwarding for /connect.'
 return code&&['ECONNREFUSED','ETIMEDOUT','ECONNRESET','EACCES','ENOENT','ENETUNREACH','UND_ERR_CONNECT_TIMEOUT'].includes(code)?code:'Check network and server availability.'
}
class PairingError extends Error{}
async function loadIdentity(){
 const existing=await readCredential(file).catch(()=>{throw new PairingError('Cannot read saved pairing. Check profile and file permissions.')})
 if(existing)return existing
 let code=(process.env.AGENT_CODE||'').trim()
 if(!code){
  const input=createInterface({input:process.stdin,output:process.stdout})
  code=(await input.question('Single-use connection code: ')).trim()
  input.close()
 }
 let response
 try{
  response=await fetch(base+'/api/connect',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),signal:AbortSignal.timeout(15000)})
 }catch(error){throw new PairingError('Pairing failed. '+diagnostic(error))}
 if(!response.ok){
  const hint=response.status<400?'Use the final HTTPS hostname in SERVER_URL.':
   [400,403].includes(response.status)?'Check the server and use a fresh code.':'Check server availability and rate limits.'
  throw new PairingError('Pairing HTTP '+response.status+'. '+hint)
 }
 const saved=credential.safeParse(await response.json().catch(()=>null)).data
 if(!saved)throw new PairingError('Invalid pairing response. Check /api/connect.')
 await saveCredential(file,saved)
 console.error('Pairing saved for profile '+profile)
 return saved
}
console.error('Starting',url.host,'profile',profile,'provider',provider)
const identity=await loadIdentity().catch(error=>{
 console.error(error instanceof PairingError?error.message:'Check pairing input and credential file permissions.')
 process.exit(1)
})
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
 let pings=0
 const heartbeat=setInterval(()=>{
  if(!alive){console.error('No server ping for 45 seconds.');ws.terminate()}
  alive=false
 },45000)
 ws.on('ping',()=>{
  alive=true
  if(++pings%4===0&&confirmed)console.log(new Date().toISOString(),'Server pings received',pings)
 })
 ws.on('error',error=>console.error('WebSocket failed.',diagnostic(error)))
 ws.on('close',(code)=>{
  clearInterval(heartbeat)
  if(stopped)return
  console.error(new Date().toISOString(),'WebSocket closed',code,confirmed?'after confirmation':'before confirmation')
  if(code===1013)console.error('Identity already connected. Check for another connector using this profile.')
  if(code===1008){
   stopped=true
   process.exitCode=1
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
  if(Number.isSafeInteger(data?.connected)){confirmed=true;attempt=0;console.log('Connected',data.connected,identity.role,provider,'profile',profile,new Date().toISOString());return}
  if(data?.error){console.error('Server rejected message. Check assignment status.');return}
  if(data?.delivered){console.log(new Date().toISOString(),'Server acknowledged delivery.');return}
  if(!data)return
  if(!confirmed)return
  const work:Work=data
  if(work.role!==identity.role)return
  const send=(action:string,result?:string)=>{
   if(!stopped&&socket===ws&&ws.readyState===1)ws.send(JSON.stringify({id:work.id,action,result}))
  }
  if(work.offer){send('accept');return}
  try{send('deliver',await run(work,live))}catch(error){
   console.error('Assignment failed.',provider,provider==='codex'?'Check codex CLI installation, login and usage limits.':diagnostic(error))
   send('error')
  }
 })
}
connect()
