import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkEndpoint,createBridge,inputFor,keys,capabilities} from '../src/bridge.mjs'

const url='http://127.0.0.1:8765/room'
const sample={
 'desk.note':{text:'寫封信'},'calendar.add':{text:'搭船',date:'2028-02-29'},
 'shelf.save':{text:'雨日詩集'},'frame.set':{image:'data:image/jpeg;base64,/9j/2Q=='},
 'pet.ask':{text:'你好'},'computer.run':{text:'收行李'},'trip.plan':{text:'湖畔'}
}
test('七件家具在離線時獨立可用，未授權的欄位不會進入請求',async()=>{
 const bridge=createBridge({transport:()=>{throw Error('不該連線')}})
 assert.deepEqual(keys,Object.keys(sample))
 assert.ok(Object.isFrozen(bridge)&&Object.isFrozen(keys))
 for(const key of keys){
   assert.deepEqual(inputFor(key,{...sample[key],token:'private',look:{},book:[{}]}),sample[key])
   const res=await bridge.invoke(key,sample[key])
   assert.ok(res.text);assert.equal(res.mode,'local')
 }
 assert.match((await bridge.invoke('trip.plan',{text:'沙灘'})).text,/碼頭/)
 await assert.rejects(bridge.invoke('not.supported',{text:'火車'}),/沒有/)
})
test('日期、內容長度、圖檔和連接器網址檢查',()=>{
 for(const key of keys)if(key!=='frame.set'){
   for(const text of [null,{},42,' ','a'.repeat(capabilities[key].limit+1)])
     assert.throws(()=>inputFor(key,{text}))
 }
 for(const d of [0,'2029-02-29','2028-04-31','2028-11','2028-1-2','2028-13-11'])
   assert.throws(()=>inputFor('calendar.add',{text:'記一筆',date:d}))
 for(const image of ['abc','data:image/jpeg;base64,/9j/" src=x','data:image/png;base64,dead','data:image/jpeg;base64,/9j/'+'a'.repeat(460000)])
   assert.throws(()=>inputFor('frame.set',{image}))
 for(const endpoint of ['https://a.invalid/room',url,'http://localhost:8765/room','http://[::1]:8888/room'])
   assert.equal(checkEndpoint(endpoint),endpoint)
 for(const blocked of ['','file:///v','javascript:void(0)','http://example.org','https://example.org#','https://test.invalid/?token=abc','https://user:password@localhost/','http://localhost.example.org'])
   assert.throws(()=>checkEndpoint(blocked))
})
test('外掛更換與移除，事件只提供方法、識別碼、狀態和模式',async()=>{
 const api=createBridge(),events=[]
 const unsubscribe=api.on(event=>events.push(event))
 api.on(()=>{throw Error('ignore')})
 const drop=api.register('desk.note',()=>{throw Error('old')})
 const off=api.register('desk.note',({input,version},ctx)=>{
   assert.equal(version,'1.0');assert.ok(Object.isFrozen(input));assert.equal(ctx.signal.aborted,false)
   return {text:'紙上 · '+input.text}
 })
 drop()
 const answer=await api.invoke('desk.note',sample['desk.note'],{mode:'plugin'})
 assert.equal(answer.text,'紙上 · 寫封信')
 assert.deepEqual(events,['start','complete'].map(type=>({type,method:'desk.note',id:answer.id,mode:'plugin'})))
 assert.ok(events.every(Object.isFrozen))
 off();unsubscribe();assert.equal(api.has('desk.note'),false)
 await assert.rejects(api.invoke('desk.note',sample['desk.note'],{mode:'plugin'}),/中斷/)
 await api.invoke('desk.note',sample['desk.note'])
 assert.equal(events.length,2)
})
test('HTTP 各方法使用相同信封，禁止憑證、來源網址與轉址',async()=>{
 let count=0
 const bridge=createBridge({transport:async(endpoint,o)=>{
   assert.equal(endpoint,url)
   assert.equal(o.credentials,'omit');assert.equal(o.referrerPolicy,'no-referrer')
   assert.equal(o.redirect,'error');assert.equal(o.method,'POST');assert.equal(o.cache,'no-store')
   const e=JSON.parse(o.body)
   assert.deepEqual(e,{id:e.id,version:'1.0',method:e.method,input:sample[e.method]})
   count++
   return Response.json({version:'1.0',id:e.id,ok:true,result:{text:'已收到'}})
 }})
 for(const method of keys){
  const r=await bridge.invoke(method,{...sample[method],extra:'勿傳'},{mode:'http',endpoint:url})
  assert.equal(r.text,'已收到')
 }
 assert.equal(count,7)
})
test('伺服器錯誤、中途回覆不完整、ID 不合與超量回覆都不報成功',async()=>{
 for(const reply of [
  ()=>new Response('fail',{status:503}),()=>new Response('{}'),
  ()=>new Response('{',{headers:{'content-type':'application/json'}}),
  data=>Response.json({...data,id:'not-mine'}),data=>Response.json({...data,ok:false}),
  data=>Response.json({...data,version:'9'}),data=>Response.json({...data,result:{text:''}}),
  data=>Response.json({...data,result:{text:'a'.repeat(1501)}}),
  data=>Response.json({...data,padding:'a'.repeat(16500)})
 ]){
  const api=createBridge({transport:async(_,options)=>reply({id:JSON.parse(options.body).id,version:'1.0',ok:true,result:{text:'好'}})})
  let events=[];api.on(e=>events.push(e.type))
  await assert.rejects(api.invoke('desk.note',{text:'無紀錄'},{mode:'http',endpoint:url}),/未確認/)
  assert.deepEqual(events,['start','error'])
 }
})
test('取消或逾時後不重試，向外掛傳遞中止信號',async()=>{
 const api=createBridge({timeout:35});let calls=0,signal
 api.register('pet.ask',(_input,ctx)=>{calls++;signal=ctx.signal;return new Promise(()=>{})})
 const run=s=>api.invoke('pet.ask',{text:'hi'},{signal:s,mode:'plugin'})
 const gate=new AbortController()
 const p=run(gate.signal);gate.abort()
 await assert.rejects(p,/已取消/);assert.equal(signal.aborted,true)
 await assert.rejects(run(gate.signal),/已取消/)
 await assert.rejects(run(),/逾時/)
 assert.equal(calls,2);assert.equal(signal.aborted,true)
})
