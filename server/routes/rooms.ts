import {attach,pin,sources,writable} from '../services/github'
import {fail} from '../middleware/errors'
import {z} from 'zod'
import {db} from '../db/database'
import {destination,outsource,pair,mention,chatAgents} from '../services/network'
import {Router} from 'express'
import {rooms,direct,history,send} from '../services/messaging'
import {validate} from '../middleware/validate'
import {targetInput,messageInput} from '../../shared/schemas'
export const roomRoutes=Router()
roomRoutes.post('/:id/pair',validate(z.strictObject({name:z.string().trim().min(1).max(48)})),(req,res)=>{
 res.json({code:pair(res.locals.user,req.body.name,'answer',Number(req.params.id))})
})
roomRoutes.post('/:id/repository',validate(z.strictObject({url:z.string().trim().max(200).nullable()})),async(req,res)=>{
 const id=Number(req.params.id)
 await attach(res.locals.user,id,req.body.url)
 res.json({repository:pin(id)})
})
roomRoutes.get('/',(_req,res)=>{res.json(rooms(res.locals.user))})
roomRoutes.post('/direct',validate(targetInput),(req,res)=>{res.json({id:direct(res.locals.user,req.body.target)})})
roomRoutes.get('/:id',(req,res)=>{const id=Number(req.params.id);res.json({...history(res.locals.user,id),repository:pin(id),agents:chatAgents(id)})})
roomRoutes.post('/:id',validate(messageInput),async(req,res)=>{
 const id=Number(req.params.id),user=res.locals.user,body=req.body.body
 writable(user,id)
 const name=/^@([\w-]+)\s+/.exec(body)
 const target=destination(user,body)
 const repo=target?await sources(id,target.question):name&&chatAgents(id).some(a=>a.online&&a.name.toLowerCase()===name[1].toLowerCase())
  ?await sources(id,body.slice(name[0].length)):undefined
 db.transaction(()=>{
  send(user,id,body)
  const active=pin(id)
  if(repo&&(active?.sha!==repo.sha||active.slug!==repo.slug))fail(409,'Repository changed. Retry.')
  if(target)outsource(user,id,target,repo)
  else mention(user,id,body,repo)
 })()
 res.json({ok:true})
})
