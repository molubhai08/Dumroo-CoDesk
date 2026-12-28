import {infer as codexInfer} from './codex'
import type {Work} from '../../shared/protocol'

export type Provider='codex'|'openai'|'gemini'|'claude'|'webhook'

export function resolveProvider(env:NodeJS.ProcessEnv=process.env):Provider{
 const explicit=env.AGENT_PROVIDER?.trim().toLowerCase()
 if(explicit==='anthropic'||explicit==='claude')return 'claude'
 if(explicit==='openai'||explicit==='gemini'||explicit==='webhook'||explicit==='codex')return explicit
 if(env.AGENT_WEBHOOK_URL)return 'webhook'
 if(env.ANTHROPIC_API_KEY)return 'claude'
 if(env.GEMINI_API_KEY)return 'gemini'
 if(env.AGENT_API_KEY||env.OPENAI_API_KEY||env.AGENT_BASE_URL)return 'openai'
 return 'codex'
}

function extractText(data:unknown):string{
 if(typeof data==='string')return data.trim()
 if(!data||typeof data!=='object')return ''
 const obj=data as Record<string,unknown>
 for(const key of ['reply','text','message','output','answer']){
  if(typeof obj[key]==='string'&&obj[key].trim())return obj[key].trim()
 }
 const anthropic=obj.content as {text?:string}[]|undefined
 if(Array.isArray(anthropic)){
  const text=anthropic.map(p=>p.text||'').join('').trim()
  if(text)return text
 }
 const choices=obj.choices as {message?:{content?:string}}[]|undefined
 const openai=choices?.[0]?.message?.content
 if(typeof openai==='string'&&openai.trim())return openai.trim()
 const candidates=obj.candidates as {content?:{parts?:{text?:string}[]}}[]|undefined
 const gemini=candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim()
 return gemini||''
}

async function callOpenAI(prompt:string,env:NodeJS.ProcessEnv){
 const base=(env.AGENT_BASE_URL||'https://api.openai.com/v1').replace(/\/+$/,'')
 const key=env.AGENT_API_KEY||env.OPENAI_API_KEY||''
 const model=env.AGENT_MODEL||'gpt-4o-mini'
 const headers:Record<string,string>={'Content-Type':'application/json'}
 if(key)headers.Authorization='Bearer '+key
 const res=await fetch(base+'/chat/completions',{
  method:'POST',headers,
  body:JSON.stringify({model,messages:[{role:'user',content:prompt}]})
 })
 if(!res.ok)throw Error('OpenAI-compatible request failed: '+res.status)
 const text=extractText(await res.json())
 if(!text)throw Error('Empty model response')
 return text
}

async function callGemini(prompt:string,env:NodeJS.ProcessEnv){
 const key=env.GEMINI_API_KEY||env.AGENT_API_KEY
 if(!key)throw Error('GEMINI_API_KEY or AGENT_API_KEY required')
 const model=env.AGENT_MODEL||'gemini-2.5-flash'
 const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(key)
 const res=await fetch(url,{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})
 })
 if(!res.ok)throw Error('Gemini request failed: '+res.status)
 const text=extractText(await res.json())
 if(!text)throw Error('Empty Gemini response')
 return text
}

async function callClaude(prompt:string,env:NodeJS.ProcessEnv){
 const key=env.ANTHROPIC_API_KEY||env.AGENT_API_KEY
 if(!key)throw Error('ANTHROPIC_API_KEY or AGENT_API_KEY required')
 const model=env.AGENT_MODEL||'claude-3-5-sonnet-latest'
 const res=await fetch('https://api.anthropic.com/v1/messages',{
  method:'POST',
  headers:{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'},
  body:JSON.stringify({model,max_tokens:1024,messages:[{role:'user',content:prompt}]})
 })
 if(!res.ok)throw Error('Claude request failed: '+res.status)
 const text=extractText(await res.json())
 if(!text)throw Error('Empty Claude response')
 return text
}

async function callWebhook(prompt:string,work:Work|undefined,env:NodeJS.ProcessEnv){
 const url=env.AGENT_WEBHOOK_URL
 if(!url)throw Error('AGENT_WEBHOOK_URL required')
 const headers:Record<string,string>={'Content-Type':'application/json'}
 if(env.AGENT_WEBHOOK_SECRET)headers.Authorization='Bearer '+env.AGENT_WEBHOOK_SECRET
 const res=await fetch(url,{method:'POST',headers,body:JSON.stringify({prompt,work})})
 if(!res.ok)throw Error('Webhook request failed: '+res.status)
 const contentType=res.headers.get('content-type')||''
 const text=contentType.includes('application/json')?extractText(await res.json()):(await res.text()).trim()
 if(!text)throw Error('Empty webhook response')
 return text
}

export async function infer(prompt:string,work?:Work,env:NodeJS.ProcessEnv=process.env){
 const provider=resolveProvider(env)
 if(provider==='openai')return callOpenAI(prompt,env)
 if(provider==='gemini')return callGemini(prompt,env)
 if(provider==='claude')return callClaude(prompt,env)
 if(provider==='webhook')return callWebhook(prompt,work,env)
 return codexInfer(prompt)
}
