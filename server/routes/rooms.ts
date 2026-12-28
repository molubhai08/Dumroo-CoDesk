import {z} from 'zod'
import {db} from '../db/database'
import {pair,mention,chatAgents} from '../services/network'
import {Router} from 'express'
import {rooms,direct,history,send} from '../services/messaging'
import {validate} from '../middleware/validate'
import {targetInput,messageInput} from '../../shared/schemas'
export const roomRoutes=Router()
roomRoutes.post('/:id/pair',validate(z.strictObject({name:z.string().trim().min(1).max(48)})),(req,res)=>{
 res.json({code:pair(res.locals.user,req.body.name,'answer',Number(req.params.id))})
})
roomRoutes.get('/',(_req,res)=>{res.json(rooms(res.locals.user))})
roomRoutes.post('/direct',validate(targetInput),(req,res)=>{res.json({id:direct(res.locals.user,req.body.target)})})
roomRoutes.get('/:id',(req,res)=>{const id=Number(req.params.id);res.json({...history(res.locals.user,id),agents:chatAgents(id)})})
roomRoutes.post('/:id',validate(messageInput),(req,res)=>{const id=Number(req.params.id);db.transaction(()=>{send(res.locals.user,id,req.body.body);mention(res.locals.user,id,req.body.body)})();res.json({ok:true})})
