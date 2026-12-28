import {api} from './http'
import type {Room,ConversationData} from '../../shared/types'
export const roomList=()=>api<Room[]>('rooms')
export const conversation=(id:number)=>api<ConversationData>('rooms/'+id)
export const postMessage=(id:number,body:string)=>api('rooms/'+id,{body})
export const direct=(target:number)=>api<{id:number}>('rooms/direct',{target})
