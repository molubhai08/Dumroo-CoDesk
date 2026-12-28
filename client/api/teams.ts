import {api} from './http'
import type {Directory,TeamProfile} from '../../shared/types'
export const directory=()=>api<Directory>('teams')
export const profile=(id:number)=>api<TeamProfile>('teams/'+id)
export const createTeam=(name:string,description:string)=>api<{id:number}>('teams',{name,description})
export const teamAction=(id:number,action:string,body:object={})=>api('teams/'+id+'/'+action,body)
