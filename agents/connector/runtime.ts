import type {Work} from '../../shared/protocol'
import {infer} from '../adapters/codex'
export async function run(work:Work,live:boolean){
 if(work.role==='answer'){
  if(!/^(does (the )?(new )?(reporting feature|report|reporting) support (refund |csv )?exports?|can i export refunds)(\?)?$/i.test(work.input.trim()))return 'ESCALATE'
  const fact='Completed refund reports support CSV export. Scheduled exports are pending approval.'
  return live?infer('Answer whether refund reports support CSV export in one sentence using only this approved fact. '+fact):fact
 }
 const {events,previous}=JSON.parse(work.input) as {events:[string,string,number,string][];previous:string}
 const completed=events.filter(row=>row[3]==='completed')
 const ids=completed.map(row=>row[0])
 if(work.role==='coordinate')return live?infer('Output only a JSON array of completed event IDs in input order including duplicates. Fields are ID,currency,amount,status. '+JSON.stringify(events)):JSON.stringify(ids)
 if(work.role==='reconcile'){
  const input=JSON.parse(previous)
  return live?infer('Remove repeated IDs preserving first occurrence. Output only the resulting JSON array. '+JSON.stringify(input)):JSON.stringify([...new Set(input)])
 }
 if(live)return infer('Independently sum completed refund amounts by currency counting each ID once. Fields ID,currency,amount,status. Output only JSON object currency to integer totals. '+JSON.stringify(events))
 const totals:Record<string,number>={}
 for(const [,currency,amount] of new Map(completed.map(row=>[row[0],row])).values())totals[currency]=(totals[currency]||0)+amount
 return JSON.stringify(totals)
}
