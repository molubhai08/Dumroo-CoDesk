import {Router} from 'express'
import {rooms,direct,history,send} from '../services/messaging'
import {validate} from '../middleware/validate'
import {targetInput,messageInput} from '../../shared/schemas'
export const roomRoutes=Router()
roomRoutes.get('/',(_req,res)=>{res.json(rooms(res.locals.user))})
roomRoutes.post('/direct',validate(targetInput),(req,res)=>{res.json({id:direct(res.locals.user,req.body.target)})})
roomRoutes.get('/:id',(req,res)=>{res.json(history(res.locals.user,Number(req.params.id)))})
roomRoutes.post('/:id',validate(messageInput),(req,res)=>{send(res.locals.user,Number(req.params.id),req.body.body);res.json({ok:true})})
