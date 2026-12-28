import {z} from 'zod'
export const roles=['coordinate','reconcile','verify','answer'] as const
export const role=z.enum(roles)
export type Role=z.infer<typeof role>
export const reply=z.strictObject({
 id:z.number().int().positive(),
 action:z.enum(['accept','decline','deliver','error']),
 result:z.string().max(1500).optional()
})
export type Work={outsource?:boolean;sourceDepartment?:string;targetDepartment?:string;repository?:{sha:string;files:{path:string;url:string;excerpt:string}[]};chat?:boolean;peers?:string[];review?:boolean;id:number;offer:boolean;role:Role;input:string}
export type Agent={id:number;name:string;owner:number;person:string;department:string;role:Role;online:boolean;score:number;busy:boolean;runtime:string;revoked:number|null}
export type Job={id:number;owner:number;team:number|null;question:string;state:string;agent:number;result:string;events:string[];reviewed:boolean;canReview:boolean;notes?:{name:string;body:string;created:number}[]}
export type Network={externalRequests?:{job:number;roomName:string;sourceName:string;draft:string;question:string;requester:string;agent:string;unread:number}[];agents:Agent[];jobs:Job[]}

export const sensitive=(question:string)=>/password|credential|secret|private|personal|confidential|restricted|salary|payroll|email|phone|token|api key|home address|medical|internal/i.test(question)
