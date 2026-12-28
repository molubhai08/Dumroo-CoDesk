import { execute } from '../db/database'
export function audit(actor: number, action: string, detail = '') {
  execute('INSERT INTO audit(actor,action,detail,created) VALUES(?,?,?,?)', actor, action, detail, Date.now())
}
