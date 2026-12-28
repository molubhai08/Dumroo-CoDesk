import type {Server} from 'node:http'
import {WebSocketServer} from 'ws'
import {db,one} from '../db/database'
import {digest} from '../services/auth'
import {sockets,respond,disconnect,load} from '../services/network'
import {reply} from '../../shared/protocol'
export function gateway(server:Server){
 const wss=new WebSocketServer({server,path:'/connect',maxPayload:8192})
 db.prepare("UPDATE jobs SET state='blocked' WHERE state IN ('offered','working')").run()
 wss.on('connection',(socket,req)=>{
  const key=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  const row=key&&one<{id:number}>('SELECT id FROM agents WHERE credential=? AND revoked IS NULL',digest(key))
  if(!row||req.headers.origin){socket.close(1008);return}
  if(sockets.has(row.id)){socket.close(1013,'Already connected');return}
  const id=row.id
  const runtimes:Record<string,string>={antigravity:'Antigravity MCP',codex:'Codex CLI',openai:'OpenAI-compatible',gemini:'Gemini API',claude:'Anthropic Claude',webhook:'Custom Webhook'}
  const runtime=runtimes[String(req.headers['x-runtime']||'')]||'Rule-based'
  db.prepare('UPDATE agents SET runtime=? WHERE id=?').run(runtime,id)
  sockets.set(id,socket)
  let alive=true
  const timer=setInterval(()=>{if(!alive)return socket.terminate();alive=false;socket.ping()},15000)
  socket.on('pong',()=>{alive=true})
  socket.on('error',()=>socket.terminate())
  socket.on('close',()=>{clearInterval(timer);if(sockets.get(id)===socket)disconnect(id)})
  socket.on('message',raw=>{
   try{
    if(sockets.get(id)!==socket)throw Error()
    const parsed=reply.safeParse(JSON.parse(raw.toString()))
    if(!parsed.success){
     socket.send(JSON.stringify({status:400,error:'Invalid reply. Identity is bound to the connector.'}))
     return
    }
    const data=parsed.data
    respond(id,data.id,data.action,data.result)
    if(data.action==='deliver'){
     const {state}=load(data.id)
     socket.send(JSON.stringify(state==='rejected'
      ?{id:data.id,status:422,state,error:'Independent verification failed.'}
      :{delivered:data.id,state}))
    }
   }catch(error){
    const known=error instanceof Error&&'status' in error
    socket.send(JSON.stringify(known?{status:error.status,error:error.message}:{status:400,error:'Invalid message.'}))
   }
  })
  socket.send(JSON.stringify({connected:id}))
 })
 return wss
}
