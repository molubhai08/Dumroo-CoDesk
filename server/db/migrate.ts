import { readFileSync } from 'node:fs'
import type Database from 'better-sqlite3'
export function migrate(db: Database.Database) {
  // Older databases allowed only one reviewer per parent. Preserve existing links.
  const indexes=db.pragma('index_list(chat_agent_handoffs)') as {origin:string}[]
  if(indexes.some(index=>index.origin==='u')){
    db.transaction(()=>{
      db.exec(`CREATE TABLE handoffs_new(job INTEGER PRIMARY KEY REFERENCES jobs, parent INTEGER NOT NULL REFERENCES jobs);
        INSERT INTO handoffs_new SELECT job,parent FROM chat_agent_handoffs;
        DROP TABLE chat_agent_handoffs;
        ALTER TABLE handoffs_new RENAME TO chat_agent_handoffs;`)
    })()
  }
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
}
