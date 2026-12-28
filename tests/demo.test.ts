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
