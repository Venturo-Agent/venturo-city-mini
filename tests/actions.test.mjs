// Exercise actual action handlers and parameterized SQL with a local memory database.
// The SDK supplies identity in production. Here it is explicitly simulated.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {court} from './fixture.mjs'
const owner={source:'local',isOwner:true}
const peer={source:'peer',museId:'guest-A',isOwner:false,role:'use'}
const find=(item,round=0)=>({op:'collect',round,item})
const reset={op:'reset',round:0}
const move={op:'pose',pose:{x:1,z:0,palette:3,wave:0}}

test('Drizzle libSQL 第一次進空房可讀取，讀取不寫入，之後仍可同房與收集',async t=>{
  const {db,client,changes}=court({libsql:true})
  t.after(()=>db.close())
  const me=client(owner), friend=client(peer), guest=client({...peer,role:'view'})
  const empty={round:0,revision:0,mask:0,players:[]}
  for(const name of ['lodge','cafe','library']){
    assert.deepEqual(await me.read(name),{...empty,access:'host'})
    assert.deepEqual(await friend.read(name),{...empty,access:'play'})
    assert.deepEqual(await guest.read(name),{...empty,access:'watch'})
  }
  assert.equal(changes(),0)
  assert.equal(db.prepare('SELECT count(*) AS n FROM mini_trails').get().n,0)
  assert.equal(db.prepare('SELECT count(*) AS n FROM mini_visitors').get().n,0)
  await assert.rejects(guest.act(move))
  await me.act(move)
  assert.deepEqual((await friend.read()).players,[{actor:'owner',...move.pose}])
  assert.equal((await friend.act(find(1))).mask,2)
  assert.equal((await me.read()).mask,2)
  await me.act({op:'leave'})
  assert.deepEqual((await friend.read()).players,[])
  assert.equal((await me.read('cafe')).mask,0)
})

test('不同人同時找兩件，重複只計一次，舊回合無法寫進新回合',async()=>{
  const {client,changes,db}=court(), me=client(owner), friend=client(peer)
  assert.equal((await me.read()).mask,0)
  await Promise.all([me.act(find(0)),friend.act(find(1)),friend.act(find(1))])
  const r=await friend.read()
  assert.deepEqual([r.mask,r.revision,changes()],[3,2,2])
  await assert.rejects(friend.act(reset))
  await Promise.all([me.act(reset),me.act(reset)])
  await friend.act(find(0))
  const current=await me.read()
  assert.deepEqual([current.round,current.mask,current.revision,changes()],[1,0,3,3])
  assert.equal((await friend.act(find(1,1))).mask,2)
  db.close()
})
test('不同房間與不同 Space 的資料完全分開，旁觀者及冒名請求不能寫入',async()=>{
  const {client,changes,db}=court()
  await client(owner).act(find(1))
  assert.equal((await client(owner,'else').read()).mask,0)
  assert.equal((await client(peer).read('cafe')).mask,0)
  const guest=client({...peer,role:'view'})
  assert.equal((await guest.read()).mask,2)
  for(const op of [move,find(0),reset,{op:'leave'}])await assert.rejects(guest.act(op))
  for(const v of [null,{...peer,authenticated:false},{...peer,role:'bad'},{...owner,isOwner:false},
    {...peer,spaceSlug:'other'},{...owner,delegate:'schedule'},{...peer,delegate:'agent'},
    {...owner,onBehalfOf:peer},{...peer,museId:''},{source:'cloudflare',isOwner:true}]){
    await assert.rejects(client(v).read())
    await assert.rejects(client(v).act(move))
  }
  for(const op of [{...find(1),actor:'owner'},find(3),{...move,pose:{...move.pose,x:7}}, {...move,pose:{...move.pose,notes:'no'}}])
    await assert.rejects(client(peer).act(op))
  assert.equal(changes(),1)
  assert.equal((await client({...peer,role:'edit'}).act(find(0))).mask,3)
  db.close()
})
test('只存每人最新位置，換房後原房看不到，離開時清掉位置',async()=>{
  const {client,db}=court(), me=client(owner), visitor=client(peer)
  await me.act(move)
  await visitor.act(move)
  assert.deepEqual((await me.read()).players,[{actor:'peer:guest-A',...move.pose}])
  assert.equal((await visitor.read()).players[0].actor,'owner')
  assert.equal((await client(owner,'else').read()).players.length,0)
  await visitor.act(move,'library')
  assert.equal((await me.read()).players.length,0)
  assert.equal((await me.read('library')).players.length,1)
  await visitor.act({op:'leave'},'library')
  assert.equal((await me.read('library')).players.length,0)
  assert.equal(db.prepare('select count(*) as n from mini_visitors').get().n,1)
  db.close()
})
