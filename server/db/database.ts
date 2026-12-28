import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { migrate } from './migrate'
mkdirSync('data', { recursive: true })
export const db = new Database(process.env.DB_PATH || 'data/codesk.sqlite')
db.pragma('foreign_keys = ON')
migrate(db)
export function one<T>(sql: string, ...args: unknown[]) {
  return db.prepare(sql).get(...args) as T | undefined
}
export function execute(sql: string, ...args: unknown[]) {
  return Number(db.prepare(sql).run(...args).lastInsertRowid)
}
