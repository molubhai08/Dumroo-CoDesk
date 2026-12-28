import {createInterface} from 'node:readline/promises'
import WebSocket from 'ws'
import {resolveProvider} from '../adapters/provider'
import {run} from './runtime'
import type {Work} from '../../shared/protocol'
const port=Number(process.env.PORT||4317)
const base=(process.env.SERVER_URL||'http://127.0.0.1:'+port).replace(/\/+$/,'')
const wsBase=base.replace(/^http/i,'ws')
const live=!process.argv.includes('--rules')
const provider=live?resolveProvider():'rules'
let code=(process.env.AGENT_CODE||'').trim()
if(!code){
 const input=createInterface({input:process.stdin,output:process.stdout})
 code=(await input.question('Single-use connection code: ')).trim()
 input.close()
}
const response=await fetch(base+'/api/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})})
if(!response.ok)throw Error('Pairing failed')
const {secret,role}=await response.json()
const ws=new WebSocket(wsBase+'/connect',{headers:{Authorization:'Bearer '+secret,'X-Runtime':provider}})
ws.on('error',()=>console.error('Connection unavailable'))
ws.on('close',()=>console.log('Disconnected'))
ws.on('message',async raw=>{
 const data=JSON.parse(raw.toString())
 if(data.connected){console.log('Connected',data.connected,role,provider);return}
 if(data.error){console.error(data.error);return}
 const work:Work=data
 if(work.role!==role)return
 const send=(action:string,result?:string)=>{if(ws.readyState===1)ws.send(JSON.stringify({id:work.id,action,result}))}
 if(work.offer){send('accept');return}
 try{send('deliver',await run(work,live))}catch{send('error')}
})
