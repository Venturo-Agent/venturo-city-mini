import test from 'node:test'
import assert from 'node:assert/strict'
import {buildRoom} from '../src/rooms.mjs'
import {makeGuest,makePet,makePrize} from '../src/actors.mjs'
import {batch} from '../src/stage.mjs'
import {profile,collect,ids,count,safePose,bound,colors} from '../src/world.mjs'
import {joinSpace} from '../src/shared.mjs'

test('9 objects are unique across rooms, stamps survive replays',()=>{
 const p=profile()
 for(const room of ids){
   assert.equal(count(p.masks[room]),0)
   for(let i=0;i<3;i++){
     assert.equal(collect(p,room,i),true)
     assert.equal(collect(p,room,i),false)
   }
   assert.equal(count(p.masks[room]),3)
 }
 assert.equal(p.earned,7)
 assert.equal(collect(p,'lodge',3),false)
 assert.equal(collect(p,'toString',0),false)
 p.masks.cafe=0
 assert.deepEqual(profile(JSON.parse(JSON.stringify(p))),p)
})
test('malformed profile and outside coordinates cannot move a character out of the room',()=>{
 const p=profile({room:'unknown',theme:3,pet:99,palette:NaN,masks:{lodge:'1',library:32},access:'host'})
 assert.deepEqual(p,profile())
 assert.deepEqual(safePose({x:-70,z:-2,palette:99,wave:'no',user:'ignored'}),{x:-2.25,z:-1.02,palette:0,wave:0})
 assert.equal(safePose({x:0,z:Infinity}),null)
})
test('each 3D room has three reachable targets and a working reward',()=>{
 for(const room of ids){
   const {root,targets,tick}=buildRoom(room)
   assert.equal(targets.length,3)
   for(const p of targets)assert.deepEqual(bound(p.tx,p.tz),{x:p.tx,z:p.tz})
   batch(root)
   for (const hour of [0,.5,1])tick(hour*9,hour)
   const prize=makePrize(room)
   prize.tick(3,.026)
   root.add(prize.root)
   let n=0
   root.updateMatrixWorld()
   root.traverse(o=>{if(o.isMesh)n++;assert.ok(o.matrixWorld.elements.every(Number.isFinite))})
   assert.ok(n>10&&n<390,n)
 }
})
test('costumes, waving and three companions animate without invalid transforms',()=>{
 const a=makeGuest(colors[0])
 for(const c of colors)a.color(c)
 a.wave()
 for(const entity of [a,makePet(0),makePet(1),makePet(2)]){
   for(let i=0;i<10;i++)entity.tick(i*.35,.04,i%2)
   entity.root.updateMatrixWorld()
   entity.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
 }
})
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
test('ignores late events after leaving, refuses mutations when viewer is read-only',async()=>{
 let emit,shown=0,bad=0,writes=0
 const adapter={
    subscribe(fn){emit=fn;return ()=>{}},
    async read(){return {round:0,mask:0,revision:0,access:'watch',players:[]}},
    act(){writes++}
 }
 const channel=joinSpace(adapter,'cafe',{x:0,z:0},()=>shown++,()=>bad++)
 const view={you:{id:'t',role:'view'},present:[{id:'t'}]}
 emit(view)
 await wait(15)
 assert.equal(shown,1)
 assert.equal(channel.act('collect',0),false)
 channel.sendPose({x:1,z:1})
 channel.close();emit(view)
 await wait(15)
 assert.deepEqual([writes,shown,bad],[0,1,0])
})
test('a failed read cleanly drops the channel without writing',async()=>{
 let bad=0,stops=0,calls=0
 const adapter={
    subscribe(fn){fn({you:{id:'host',owner:true},present:[]});return ()=>stops++},
    async read(){throw Error('offline')},
    act(){calls++}
 }
 const session=joinSpace(adapter,'library',{x:0,z:0},()=>{},()=>bad++)
 await wait(15)
 session.close()
 assert.deepEqual([stops,calls,bad],[1,0,1])
})

test('practice channel without server verification stops on loss of identity',async()=>{
 const me={id:'test',owner:true,role:'edit'}
 const view={you:me,host:me,present:[me]}
 const state={round:0,revision:0,mask:0,players:[],access:'host'}
 const calls=[],failures=[],seen=[]
 let emit,stops=0
 const session=joinSpace({
   subscribe(fn){emit=fn;fn(null);return ()=>stops++},
   async read(){calls.push('read');return state},
   async act(cmd){calls.push(cmd.op);return state}
 },'lodge',{x:0,z:0},v=>seen.push(v.online),kind=>failures.push(kind))
 emit(view)
 await wait(25)
 assert.deepEqual(calls,['read','pose'])
 assert.deepEqual(seen,[1,1])
 emit(null)
 emit(view)
 session.sendPose({x:0,z:0})
 assert.equal(session.act('collect',0),false)
 session.close()
 await wait(15)
 assert.deepEqual([failures,stops,calls],[['viewer'],1,['read','pose']])
})

test('signed rooms do not depend on a roster or replay stale visitors as online',async()=>{
 const me={id:'owner',role:'edit',owner:true}
 const peer={id:'visitor',role:'use',owner:false}
 const view={you:me,present:[me,peer],host:me}
 const state={round:0,revision:0,mask:0,players:[{actor:'peer:visitor',x:1,z:0,palette:2,wave:0}],access:'host'}
 for(const availability of ['null','silent','throws','normal']){
   const calls=[],seen=[],failed=[]
   let emit
   const channel=joinSpace({
     type:'space',
     subscribe(fn){
       emit=fn
       if(availability==='throws')throw Error('roster unavailable')
       if(availability==='normal')fn(view)
       else if(availability==='null')fn(null)
       return ()=>{}
     },
     read:async()=>{calls.push('read');return state},
     act:async cmd=>{calls.push(cmd.op);return state},
   },'lodge',{x:0,z:0},v=>seen.push(v),kind=>failed.push(kind))
   await wait(25)
   assert.deepEqual(calls,['read','pose'])
   if(availability==='normal'){
     assert.equal(seen.at(-1).online,2)
     assert.equal(seen.at(-1).players.length,1)
     emit(null)
     await wait(10)
   }
   assert.equal(seen.at(-1).online,null)
   assert.equal(seen.at(-1).players.length,0)
   await channel.refresh()
   assert.equal(calls.at(-1),'read')
   if(availability!=='throws'){
     emit(view)
     await wait(10)
     assert.equal(seen.at(-1).online,2)
     assert.equal(seen.at(-1).players.length,1)
   }
   assert.deepEqual(failed,[])
   channel.close()
   await wait(10)
   assert.equal(calls.at(-1),'leave')
 }
})

test('no roster grants no rights, denied reads and read-only records cannot cause writes',async()=>{
 for(const denied of [false,true]){
   const failed=[],shown=[],writes=[]
   const session=joinSpace({
     type:'space',subscribe(fn){fn(null);return ()=>{}},
     async read(){
       if(denied)throw Error('private cause')
       return {access:'watch',mask:0,round:0,revision:0,players:[]}
     },
     act(cmd){writes.push(cmd)}
   },'library',{x:0,z:0},v=>shown.push(v.access),kind=>failed.push(kind))
   await wait(20)
   assert.equal(session.act('collect',1),false)
   assert.equal(session.act('reset'),false)
   session.sendPose({x:0,z:0})
   session.close()
   await wait(10)
   assert.deepEqual(writes,[])
   assert.deepEqual(failed,denied?['read']:[])
   assert.deepEqual(shown,denied?[]:['watch'])
 }
})

test('room errors identify the failed step, keep private SDK errors out of the UI and do not replay',async()=>{
 const me={id:'owner',owner:true,role:'edit'}
 const view={you:me,host:me,present:[me]}
 const state={round:0,revision:0,mask:0,players:[],access:'host'}
 for(const kind of ['read','format','pose','progress']){
   let stops=0,attempts=0
   const failure=Promise.withResolvers()
   const session=joinSpace({
     subscribe(fn){fn(view);return ()=>stops++},
     async read(){
       if(kind==='read')throw Error('private detail')
       return kind==='format'?{...state,mask:-1}:state
     },
     async act(){
       attempts++
       throw Error('private detail')
     }
   },'lodge',kind==='pose'?{x:1,z:1}:null,v=>{
     if(kind==='progress')session.act('collect',1)
   },failure.resolve)
   const error=await failure.promise
   assert.equal(error,kind)
   session.close()
   assert.equal(stops,1)
   assert.equal(attempts,['pose','progress'].includes(kind)?1:0)
 }
})

test('only numeric error statuses pass from server failures to the game',async()=>{
 for(const status of [403,503,'<untrusted>',699]){
   const failure=Promise.withResolvers()
   const session=joinSpace({
     type:'space',subscribe:()=>()=>{},
     async read(){throw Object.assign(Error('private'),{status,detail:'private'})},
   },'lodge',null,()=>assert.fail(),(...info)=>failure.resolve(info))
   assert.deepEqual(await failure.promise,['read',typeof status==='number'&&status<=599?status:undefined])
   session.close()
 }
})
