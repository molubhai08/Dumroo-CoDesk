import {expect,test} from 'vitest'
import request from 'supertest'
import {app} from '../server/app'
import {db} from '../server/db/database'
import {sockets} from '../server/services/network'
test('public demo enforces decisions and rolls back every run',async()=>{
 const act=(...actions:string[])=>request(app).post('/api/demo').send({actions}).expect(200)
 const path=['ask','start','next','next']
 expect((await act(...path)).body.job.state).toBe('pending')
 const report=(await act(...path,'approve','identity','review','bad')).body
 expect(report.job.state).toBe('published')
 expect(report.checks.join(' ')).toMatch(/Blocked.*Blocked.*rejected/)
 expect((await act('start','stop')).body.checks[0]).toContain('Blocked')
 expect((await act('offline','start')).body.job.state).toBe('blocked')
 expect((await act()).body.job).toBeUndefined()
 expect(db.prepare('SELECT * FROM users').all()).toHaveLength(0)
 expect(sockets.size).toBe(0)
})

test('department walkthrough routes the question and returns one answer without saving demo data',async()=>{
 const run=async(departmentStep:number)=>(await request(app).post('/api/demo').send({actions:[],departmentStep}).expect(200)).body
 const before=db.prepare('SELECT count(*) n FROM external_requests').get()
 expect((await run(1)).chat).toHaveLength(1)
 expect((await run(2)).chat[1].body).toContain('asked Marketing')
 const result=await run(3)
 expect(result.chat.map((m:{name:string})=>m.name)).toEqual(['Maya (you)','Relay','Echo'])
 expect(result.chat[2].body).toContain('Friday')
 expect(db.prepare('SELECT count(*) n FROM external_requests').get()).toEqual(before)
 expect(sockets.size).toBe(0)
})
