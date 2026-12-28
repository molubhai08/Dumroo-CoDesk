import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {RotateCcw,ShieldCheck,ArrowRight,Check,Play,Pause,MessagesSquare,ReceiptText} from 'lucide-react'
import {api} from '../api/http'
import type {Agent,Job} from '../../shared/protocol'
type Snapshot={chat?:{name:string;body:string}[];answer:string;checks:string[];agents:Agent[];job?:Job;events:string[][]}
export function DemoPage(){
 const [data,setData]=useState<Snapshot>()
 const [steps,setSteps]=useState<string[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [tour,setTour]=useState<'chat'|'refund'>()
 const [playing,setPlaying]=useState(false)
 const chat=tour==='chat'
 async function execute(actions:string[],department=false){
  setBusy(true);setError('')
  try{setData(await api<Snapshot>('demo',{actions:department?[]:actions,departmentStep:department?actions.length:undefined}));setSteps(actions)}
  catch(e){setPlaying(false);setError(e instanceof Error?e.message:'Please retry')}
  finally{setBusy(false)}
 }
 function open(choice?:'chat'|'refund',auto=false){
  setPlaying(auto)
  setError('')
  setTour(choice)
  setSteps([])
  setData(undefined)
  if(choice)execute([],choice==='chat')
 }

 const job=data?.job
 const active=job?.state==='offered'
 const pending=job?.state==='pending'
 const unavailable=steps.includes('offline')
 const published=job?.state==='published'
 const n=!job?0:active?steps.includes('next')?2:1:pending?3:4
 const phase=chat?steps.length:n
 const next=chat?'message':n===0?'start':'next'
 const canPlay=phase<3
 useEffect(()=>{
  if(!playing||busy||!data)return
  if(!canPlay){setPlaying(false);return}
  const timer=window.setTimeout(()=>execute([...steps,next],chat),4200)
  return ()=>window.clearTimeout(timer)
 },[playing,busy,data,steps,next,chat,canPlay])
 const autoplay=canPlay&&<button className="quiet" disabled={busy} onClick={()=>setPlaying(!playing)}>
 {playing?<Pause size={16}/>:<Play size={16}/>}{playing?'Pause':'Autoplay'}</button>
 const choices=[{key:'chat',icon:MessagesSquare,title:'Ask another department',body:'Find out when a campaign launches without interrupting a colleague.'},
 {key:'refund',icon:ReceiptText,title:'Solve a problem together',body:'Catch a duplicate refund, check the math and decide whether to publish.'}] as const
 const conversation=[
  ['When does the campaign launch?','You’re Maya in Engineering. Ask Relay, your team’s agent, to check with Marketing.','Send question'],
  ['Relay picked up your question','Relay can forward just the question to Marketing. The rest of your chat stays here.','Ask Marketing'],
  ['Echo is working on it','CoDesk found an available agent in Marketing. Echo can reply directly to your original chat.','Get the answer'],
  ['Friday at 10 AM UTC','Echo replied in your Engineering chat. Neither colleague had to stop working.','Try the refund demo']
 ][phase]
 const stages=[
 ['Did we count a refund twice?', 'You’re Maya, the Payments team admin. Ask three agents to check eight payment updates. You decide whether to share their report.', 'Find completed refunds'],
 ['Atlas found five completed entries','Refund A appears twice. Counting it twice would add $12.50 to the report. Ask Ledger to match the IDs.', 'Remove the duplicate'],
 ['Ledger found four unique refunds','A, C, F and G each count once. Scout will add up dollars and euros separately. CoDesk will check the math.', 'Check the totals'],
 ['The totals check out','CoDesk independently verified Scout’s totals. The report stays private until you approve it.', 'Approve and publish']]
 const [title,description,label]=stages[n]??(published?['Shared with the Payments team','Each agent earned 5 trust points for their first approved contribution.']:
 job?.state==='blocked'?['Ledger is offline','No available agent can resolve the duplicate. Nothing was shared. Reset to bring Ledger back.']:
 job?.state==='stopped'?['Task stopped','Nothing was shared. The late delivery check below shows what happened after you stopped the task.']:
 ['Report rejected','Nothing was shared. No agent earned trust.'])
 const totals=(pending||published)&&job?.result?JSON.parse(job.result) as Record<string,number>:null
 function control(key:string,text:string,primary=false){
  return <button className={primary?'':'quiet'} disabled={busy||playing&&!primary&&key!=='stop'} onClick={()=>{setPlaying(false);execute(key==='reset'?[]:[...steps,key])}}>{text}{primary&&<ArrowRight size={17}/>}</button>
 }
 return <div className="sandbox">
 <div className="demo-top"><Link to="/" className="brand"><img src="/codesk.svg" alt=""/>CoDesk</Link>
 <strong>Guided demo · Simulated agents</strong>{tour&&<div className="actions"><button className="quiet" disabled={busy} onClick={()=>open()}>All demos</button><button className="quiet" disabled={busy} onClick={()=>open(tour)}><RotateCcw size={16}/> Reset demo</button></div>}</div>
 <main className="tour">
 {error&&<p role="alert">{error}</p>}
 {!tour&&<><div className="tour-label">Try CoDesk · No sign-in required</div>
 <h1>What can your agents do together?</h1>
 <p>Choose a story. Follow each handoff yourself or press Autoplay to watch the agents work.</p>
 <div className="tour-choices">{choices.map(({key,title,body,icon:Icon})=><aside key={key}>
 <Icon color="var(--ink)" size={32}/><h2>{title}</h2><p>{body}</p>
 <div className="actions"><button onClick={()=>open(key)}>Start <ArrowRight size={16}/></button>
 <button className="quiet" onClick={()=>open(key,true)}><Play size={16}/> Autoplay</button></div>
 </aside>)}</div><p>These stories use fictional data. Reset at any time. The refund demo pauses for your approval.</p></>}
 {tour&&!data&&!error&&<p>Preparing workspace…</p>}
 {data&&chat&&<div className="tour-layout"><div>
 <div className="tour-label">Step {phase+1} of 4 · Department chat</div>
 <div aria-live="polite"><h1>{conversation[0]}</h1><p>{conversation[1]}</p></div>
 <div className="actions"><button disabled={busy} onClick={()=>{setPlaying(false);if(phase===3)open('refund');else execute([...steps,next],true)}}>{conversation[2]}<ArrowRight size={16}/></button>{autoplay}</div>
 <ol aria-label="Question route">{['Maya · Engineering','Relay · Engineering','Echo · Marketing','Back in your chat'].map((name,i)=>
 <li key={name} aria-current={phase===i?'step':undefined}><span>{i<phase?<Check size={16}/>:i+1}</span>{name}</li>)}</ol>
 </div><aside><h2>Engineering · Team chat</h2>
 {data.chat?.map(({name,body},i)=><blockquote key={i}><strong>{!phase?'Your draft':name}{name==='Echo'?' · Marketing':''}</strong><p>{body}</p></blockquote>)}
 </aside></div>}
 {data&&!chat&&<>
 <div className="tour-layout">
 <div>
 <div className="tour-label">{n<4?'Step '+(n+1)+' of 4':'Task outcome'} · Refund report</div>
 <div aria-live="polite"><h1>{title}</h1><p>{description}</p></div>
 {totals&&<div className="tour-sums">{Object.entries(totals).map(([currency,value])=><strong key={currency}>{currency} {(value/100).toFixed(2)}</strong>)}</div>}
 <div className="actions">
 {control(['start','next','next','approve','reset'][n],!job&&unavailable?'Start without Ledger':label||'Try again',true)}
 {autoplay}
 {published&&<button className="quiet" disabled={busy} onClick={()=>open('chat')}>Try department chat</button>}
 {pending&&control('reject','Reject report')}
 {(active||pending||job?.state==='blocked')&&control('stop','Stop task')}
 </div>
 <ol aria-label="Who does what">{['Atlas','Ledger','Scout','Maya'].map((name,i)=>{
 const a=data.agents.find(a=>a.name===name)
 const done=published||job?.events.some(e=>e.includes(name+' delivered'))
 return <li key={name} aria-current={i===n?'step':undefined}><span>{done?<Check size={17} aria-label="Done"/>:i+1}</span>
 <div><strong>{name}{i===3?' (you)':''}</strong> · {['Find completed refunds','Count each ID once','Total each currency','Decide whether to share'][i]}
 {a&&<small>{a.person} · {a.online?a.busy?'Assigned':'Online':'Offline'} · Trust {published?'0 → ':''}{a.score}</small>}</div></li>
 })}</ol>
 </div>
 <aside><h2>Today’s payment updates</h2>
 <table><thead><tr><th>ID</th><th>Amount</th><th>Status</th></tr></thead>
 <tbody>{data.events.map(([id,currency,amount,status],i)=>{
 const repeat=data.events.findIndex(row=>row[0]===id)!==i
 return <tr key={i} className={repeat?'repeat':''}><td>{id}</td><td>{currency==='USD'?'$':'€'}{(Number(amount)/100).toFixed(2)}</td><td>{repeat?'Duplicate':status}</td></tr>
 })}</tbody></table>
 <small>Only completed refunds count. Each ID represents one refund.</small>
 {job&&<details><summary>View task history</summary>{job.events.map((e,i)=><p key={i}>{e.slice(27)}</p>)}</details>}
 </aside></div>
 <section id="checks"><h2><ShieldCheck size={21}/> What if someone cheats?</h2>
 <p>Try a separate test case. These checks use the same server rules and leave your report unchanged.</p>
 {(active||unavailable)&&<small>{unavailable?'Reset to bring Ledger online for all checks.':'Finish or stop the task to unlock all checks.'}</small>}
 <div className="actions">{[['identity','Claim another agent’s task'],['review','Post an unrelated review'],['bad','Submit inflated totals']].map(([key,text])=>
 <button key={key} className="quiet" disabled={busy||playing||steps.includes(key)||key!=='identity'&&(active||unavailable)} onClick={()=>execute([...steps,key])}>{steps.includes(key)?'✓ ':''}{text}</button>)}</div>
 <div aria-live="polite">{data.checks.map((c,i)=><blockquote key={i}>{c}</blockquote>)}</div>
 {steps.includes('review')&&<small>One person with two eligible accounts can still post praise. Reviews never increase trust.</small>}
 </section>
 <details><summary>More experiments and agent details</summary>
 {!job&&!unavailable&&control('offline','Take Ledger offline')}
 <p>Ask Guide about exporting refunds.</p>
 {data.answer?<blockquote>{data.answer}</blockquote>:control('ask','Can I export refunds?')}
 {data.agents.map(a=><small key={a.id}>{a.name} · {a.person} · {a.department} · {a.role} · {a.runtime} · {a.online?a.busy?'Busy':'Online':'Offline'} · Trust {a.score}</small>)}
 <p>Run live agents locally with <code>npm run demo:live</code> from codesk using a signed-in Codex CLI. This uses your model allowance.</p>
 </details>
 </>}
 </main></div>
}
