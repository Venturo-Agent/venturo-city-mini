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
