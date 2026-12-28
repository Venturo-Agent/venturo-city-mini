// Local test fixture only. No server port or network API. Browser identities
// are supplied by the Python harness and never compiled into the release.
import { build } from 'esbuild'
import { createInterface } from 'node:readline'
import { readFileSync,writeFileSync } from 'node:fs'
import { court } from './fixture.mjs'
const fixture=court({libsql:true})
const output=process.argv[2]
const app=await build({
  stdin:{contents:`
    import { StrictMode } from 'react'
    import { createRoot } from 'react-dom/client'
    import { App } from './muse/space/client/src/App.tsx'
    const host=createRoot(document.querySelector('#space'))
    host.render(<StrictMode><App /></StrictMode>)
  `,resolveDir:process.cwd(),loader:'tsx'},
  bundle:true,jsx:'automatic',write:false,format:'iife',platform:'browser',outdir:'dist',
  define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{
    name:'offline-space',
    setup(build){
      build.onResolve({filter:/^@hatch\/space-sdk\/client$/},()=>({path:'sdk',namespace:'test'}))
      build.onLoad({filter:/.*/,namespace:'test'},()=>({resolveDir:process.cwd(),contents:`
        import {createElement} from 'react'
        export const OneScreen=Object.assign(
          ({children})=>createElement('div',{style:{height:'calc(100dvh - 96px)',marginTop:'44px',display:'flex',flexDirection:'column'}},children),
          {Fill:({children})=>createElement('div',{style:{flex:1,minHeight:0}},children)}
        )
        export function createActionClient(){
          return {miniRead:args=>window.callAction('read',args),miniAct:args=>window.callAction('act',args)}
        }
        export async function getSpaceViewer(){
          window.snapshots=(window.snapshots||0)+1
          return window.readPresence ? window.readPresence() : window.fakeViewer
        }
        export function subscribeSpaceViewer(fn){
          window.viewerEvent=fn
          // A stable page-level roster need not generate another event per room.
          window.subscriptions=(window.subscriptions||0)+1
          if(!window.changesOnly||window.subscriptions===1)fn(window.fakeViewer)
          return ()=>{window.viewerEvent=null}
        }`}))
      build.onResolve({filter:/^\.\/game\.js$/},()=>({path:process.cwd()+'/dist/game.js'}))
      build.onResolve({filter:/^\.\/mini\.css$/},()=>({path:process.cwd()+'/src/mini.css'}))
    }
  }]
})
const js=app.outputFiles.find(f=>f.path.endsWith('.js')).text
const css=app.outputFiles.find(f=>f.path.endsWith('.css')).text
writeFileSync(output,`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><style>body{margin:0;background:#edf2ef}${css}</style><div id="space"></div><script>${js.replaceAll('</script','<\\/script')}</script></html>`)
console.log('ready')
const input=createInterface({input:process.stdin})
for await(const line of input){
  try{
    const {who,role,method,args}=JSON.parse(line)
    const v=who==='owner'?{source:'local',isOwner:true}:{source:'peer',museId:who,role,isOwner:false}
    const client=fixture.client(v)
    const before=fixture.changes()
    const value=method==='read'?await client.read(args.room):await client.act(args)
    console.log(JSON.stringify({value,change:fixture.changes()>before}))
  }catch(e){console.log(JSON.stringify({error:e.message}))}
}
fixture.db.close()
