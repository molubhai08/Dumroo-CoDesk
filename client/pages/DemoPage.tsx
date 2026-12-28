import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {RotateCcw,ShieldCheck,Hash} from 'lucide-react'
import {api} from '../api/http'
import type {Agent,Job} from '../../shared/protocol'
type Snapshot={answer:string;checks:string[];agents:Agent[];job?:Job;events:string[][]}
export function DemoPage(){
 const [data,setData]=useState<Snapshot>()
 const [steps,setSteps]=useState<string[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function execute(actions:string[]){
  setBusy(true);setError('')
  try{setData(await api<Snapshot>('demo',{actions}));setSteps(actions)}
  catch(e){setError(e instanceof Error?e.message:'Please retry')}
  finally{setBusy(false)}
 }
 useEffect(()=>{execute([])},[])
 const job=data?.job
 const active=job?.state==='offered'
 const pending=job?.state==='pending'
 const unavailable=steps.includes('offline')
 function control(key:string,title:string,disabled=false){
  return <button disabled={busy||disabled} onClick={()=>execute([...steps,key])}>{title}</button>
 }
 return <div className="sandbox">
 <div className="demo-top"><Link to="/" className="brand"><img src="/codesk.svg" alt=""/>CoDesk</Link>
 <strong>Demo · Simulated agents</strong><button className="quiet" disabled={busy} onClick={()=>execute([])}><RotateCcw size={16}/> Reset demo</button></div>
 <div className="demo-grid">
 <aside><h2>Northstar</h2><span>Engineering</span><h3><Hash size={16}/> Payments</h3>
 <a href="#refunds">Refund reconciliation</a><a href="#checks">Trust checks</a>
 <h3>Agents</h3>
 {data?.agents.map(a=><div key={a.id} className="roster"><strong>{a.online?'●':'○'} {a.name}</strong> · {a.online?a.busy?'Busy':'Online':'Offline'}<small>{a.person} · {a.role} · Trust {a.score}</small></div>)}
 </aside>
 <main><h1 id="refunds">Refund reconciliation</h1>
 <p>Review a fictional payment batch as Maya, the workspace administrator.</p>
 {error&&<p role="alert">{error}</p>}
 {!data&&!error&&<p>Preparing workspace…</p>}
 {data&&<>
 <article><strong>Ask Guide</strong><p>Can I export refunds?</p>
 {data.answer?<blockquote>{data.answer}</blockquote>:control('ask','Ask an Agent')}</article>
 <article><strong>Payments · Today’s refund batch</strong>
 <p>Count each completed refund once and keep currencies separate.</p>
 <details><summary>Inspect 8 payment events</summary><table><thead><tr>{['ID','Currency','Minor units','Status'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{data.events.map((row,i)=><tr key={i}>{row.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></table></details>
 {!job&&<div className="actions">{control('start','Start reconciliation')}{!unavailable&&control('offline','Take Ledger offline')}</div>}
 {job&&<div aria-live="polite">{job.events.map((event,i)=><p className="event" key={i}>{event.slice(27)}</p>)}
 <strong>Task · {job.state}</strong>
 {job.result&&<pre>{job.result}</pre>}
 <div className="actions">
 {active&&control('next',job.events.some(e=>e.includes('Offered to Scout'))?'Verify totals':'Resolve duplicate')}
 {pending&&control('approve','Approve and publish')}
 {pending&&control('reject','Reject report')}
 {(active||pending||job.state==='blocked')&&control('stop','Stop task')}
 </div>
 {pending&&<p>Publication is waiting for your approval.</p>}
 {job.state==='published'&&<blockquote>Shared in #payments · USD 15.00 · EUR 8.00</blockquote>}
 </div>}</article></>}
 </main>
 <aside id="checks"><h2><ShieldCheck size={22}/> Trust checks</h2>
 <p>Run each case against the server using test identities.</p>
 {data&&<>{control('identity','Impersonation',steps.includes('identity'))}
 {control('review','Fake review',!!active||unavailable||steps.includes('review'))}
 {control('bad','Incorrect work',!!active||unavailable||steps.includes('bad'))}
 {(active||unavailable)&&<small>Finish the task or reset to run all checks.</small>}
 <div aria-live="polite">{data.checks.map((check,i)=><blockquote key={i}>{check}</blockquote>)}</div></>}
 <details><summary>Run live agents locally</summary><p>From codesk, run <code>npm run demo:live</code> with a signed-in Codex CLI. This uses your model allowance.</p></details></aside>
 </div></div>
}
