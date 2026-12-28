import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { buildSync } from 'esbuild'
import { createRequire } from 'node:module'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'
import { construct } from 'drizzle-orm/libsql/driver-core'
import { z } from 'zod'
const path='muse/space/server/src/actions.ts'
const compiled=buildSync({entryPoints:[path],bundle:true,platform:'node',format:'cjs',write:false,packages:'external'})
const proxy={exports:{}}, req=createRequire(import.meta.url)
Function('module','exports','require',compiled.outputFiles[0].text)(proxy,proxy.exports,
  id=>id==='@hatch/space-sdk'?{z,defineAction:a=>a}:req(id))
const {miniRead,miniAct}=proxy.exports.Actions
const schema=readFileSync('muse/space/drizzle/mini.sql','utf8')
export function court({libsql=false}={}){
  const db=new DatabaseSync(':memory:'), dialect=new SQLiteSyncDialect()
  db.exec(schema)
  const query=kind=>async s=>{
    const {sql,params}=dialect.sqlToQuery(s)
    return db.prepare(sql)[kind](...params)
  }
  // Exercise the real Drizzle LibSQLSession mapping, including zero-row results.
  // Node SQLite replaces only the network client. No account or remote DB is used.
  const adapter=libsql?construct({
    async execute({sql,args}){return {rows:db.prepare(sql).all(...args)}}
  }):{get:query('get'),all:query('all'),run:query('run')}
  let changes=0
  const client=(v,slug='trip')=>{
    const ctx={slug,db:()=>adapter,invalidateQueries:()=>{changes++},viewer:v&&{spaceSlug:slug,authenticated:true,...v}}
    const run=async (action,input)=>action.response.parse(await action.handler(ctx,action.request.parse(input)))
    return {
      read:(room='lodge')=>run(miniRead,{room}),
      act:(payload,room='lodge')=>run(miniAct,{room,...payload})
    }
  }
  return {client,changes:()=>changes,db}
}
