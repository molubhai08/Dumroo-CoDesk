import {afterEach,describe,expect,test,vi} from 'vitest'
import {infer,resolveProvider} from '../agents/adapters/provider'
import {run} from '../agents/connector/runtime'

afterEach(()=>{
 vi.unstubAllGlobals()
})

describe('universal agent provider',()=>{
 test('resolves provider from explicit setting or environment keys',()=>{
  expect(resolveProvider({})).toBe('codex')
  expect(resolveProvider({OPENAI_API_KEY:'k'})).toBe('openai')
  expect(resolveProvider({AGENT_BASE_URL:'http://127.0.0.1:11434/v1'})).toBe('openai')
  expect(resolveProvider({GEMINI_API_KEY:'g'})).toBe('gemini')
  expect(resolveProvider({ANTHROPIC_API_KEY:'a'})).toBe('claude')
  expect(resolveProvider({AGENT_PROVIDER:'anthropic'})).toBe('claude')
  expect(resolveProvider({AGENT_WEBHOOK_URL:'https://bot.example.test/hook'})).toBe('webhook')
  expect(resolveProvider({AGENT_PROVIDER:'webhook',GEMINI_API_KEY:'g'})).toBe('webhook')
 })

 test('calls OpenAI-compatible, Gemini, and Webhook endpoints',async()=>{
  const fetchMock=vi.fn()
  vi.stubGlobal('fetch',fetchMock)

  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({choices:[{message:{content:'Hello from OpenAI'}}]}),{status:200,headers:{'content-type':'application/json'}}))
  expect(await infer('hi',undefined,{AGENT_API_KEY:'sk',AGENT_BASE_URL:'http://localhost:11434/v1/',AGENT_MODEL:'llama3'})).toBe('Hello from OpenAI')

  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({candidates:[{content:{parts:[{text:'Hello from Gemini'}]}}]}),{status:200,headers:{'content-type':'application/json'}}))
  expect(await infer('hi',undefined,{GEMINI_API_KEY:'gk'})).toBe('Hello from Gemini')

  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({content:[{type:'text',text:'Hello from Claude'}]}),{status:200,headers:{'content-type':'application/json'}}))
  expect(await infer('hi',undefined,{ANTHROPIC_API_KEY:'ak'})).toBe('Hello from Claude')

  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({reply:'Hello from Webhook'}),{status:200,headers:{'content-type':'application/json'}}))
  expect(await infer('hi',{id:1,offer:false,role:'answer',input:'hi',chat:true},{AGENT_WEBHOOK_URL:'https://bot.example.test/hook',AGENT_WEBHOOK_SECRET:'sec'})).toBe('Hello from Webhook')
 })

 test('rule-based chat responds cleanly without Codex CLI',async()=>{
  expect(await run({id:1,offer:false,role:'answer',input:'small talk',chat:true},false)).toContain('Rule-based agent received:')
  expect(await run({id:2,offer:false,role:'answer',input:'check this',chat:true,review:true},false)).toContain('Rule-based advisory review:')
 })
})
