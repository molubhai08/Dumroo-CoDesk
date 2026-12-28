import {Router} from 'express'
import {z} from 'zod'
import {validate} from '../middleware/validate'
import {incomingRequests,reviewExternal,network,pair,start,decide,revoke,redeem} from '../services/network'
import {role} from '../../shared/protocol'
import {rateLimit} from 'express-rate-limit'
const id=z.number().int().positive()
const text=z.string().trim().min(1).max(600)
export const connector=Router()
connector.post('/',rateLimit({limit:25,windowMs:60000}),validate(z.strictObject({code:z.string().length(64),chatOnly:z.boolean().optional()})),(req,res)=>{res.json(redeem(req.body.code,req.body.chatOnly))})
export const agents=Router()
agents.get('/incoming/:department',(req,res)=>{
 const department=z.coerce.number().int().positive().safeParse(req.params.department)
 if(!department.success){res.status(400).json({error:'Invalid department.'});return}
 res.json(incomingRequests(res.locals.user,department.data))
})
agents.get('/',(_req,res)=>{res.json(network(res.locals.user))})
agents.post('/pair',validate(z.strictObject({name:text.max(48),role})),(req,res)=>{res.json({code:pair(res.locals.user,req.body.name,req.body.role)})})
agents.post('/revoke',validate(z.strictObject({id})),(req,res)=>{revoke(res.locals.user,req.body.id);res.json({ok:true})})
agents.post('/ask',validate(z.strictObject({id,question:text})),(req,res)=>{res.json({id:start(res.locals.user,null,req.body.question,req.body.id)})})
agents.post('/rescue',validate(z.strictObject({team:id})),(req,res)=>{res.json({id:start(res.locals.user,req.body.team,'Reconcile completed refunds')})})
agents.post('/decide',validate(z.strictObject({id,action:z.enum(['accept','note','answer','approve','reject','stop','review']),text:text.optional()})),(req,res)=>{
 decide(res.locals.user,req.body.id,req.body.action,req.body.text||'')
 res.json({ok:true})
})

agents.post('/external',validate(z.strictObject({id,action:z.enum(['read','approve','reject','stop']),text:z.string().max(1500).optional()})),(req,res)=>{
 reviewExternal(res.locals.user,req.body.id,req.body.action,req.body.text)
 res.json({ok:true})
})
