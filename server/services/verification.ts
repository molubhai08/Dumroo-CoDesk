import type {Role} from '../../shared/protocol'
// Synthetic payment events. Amounts are in minor currency units.
export const events=[
 ['A','USD',1250,'completed'],['B','EUR',400,'pending'],
 ['A','USD',1250,'completed'],['C','EUR',700,'completed'],
 ['D','USD',300,'reversed'],['E','EUR',200,'failed'],
 ['F','USD',250,'completed'],['G','EUR',100,'completed']
] as const
// Versioned, fixed dataset shared by room and department assignments.
export const totalsCommand='/totals-v1'
export const totalsPrompt='Sum completed refunds once per transaction ID. Return only JSON mapping currency to integer minor units. Rows [id,currency,amount,status]: '+JSON.stringify(events)
export function valid(role:Role,raw:string){
 if(role==='answer')return !!raw.trim()
 try{
  const value=JSON.parse(raw)
  if(role==='verify'){
   const totals:Record<string,number>={}
   const seen=new Set<string>()
   for(const [id,currency,amount,status] of events){
    if(status!=='completed'||seen.has(id))continue
    seen.add(id)
    totals[currency]=(totals[currency]||0)+amount
   }
   return Object.keys(value).length===Object.keys(totals).length&&
    Object.entries(totals).every(([currency,total])=>value[currency]===total)
  }
  const ids=events.filter(([, , ,status])=>status==='completed').map(row=>row[0])
  const expected=role==='coordinate'?ids:[...new Set(ids)]
  return JSON.stringify(value)===JSON.stringify(expected)
 }catch{return false}
}
