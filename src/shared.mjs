import {ids,safePose} from './world.mjs'

// Offline practice for two windows on the same device. Nothing here grants
// rights in Muse. The Space separately authenticates every request server-side.
export function localParty(token,host) {
  if(!/^[a-f0-9-]{36}$/.test(token))throw Error('邀請代號不正確')
  const bus=new BroadcastChannel('mini-demo-'+token)
  const local=host?'owner':'peer:friend'
  const remote=host?'peer:friend':'owner'
  const world=Object.fromEntries(ids.map(k=>[k,{round:0,revision:0,mask:0}]))
  const peer={online:false,here:null,pose:null}
  let stored=null,listener=null,last=Date.now()
  const self={owner:host,id:local,role:host?'edit':'use'}
  const viewer=()=>({you:self,present:[self,...(peer.online?[{id:remote,owner:!host,role:host?'use':'edit'}]:[])]})
  function publish(kind='data') {
    bus.postMessage({kind,from:local,world:host?world:null,here:stored?.room,pose:stored?.pose})
  }
  function apply(cmd) {
    const w=world[cmd.room]
    if(!ids.includes(cmd.room)||!w||w.round!==cmd.round)return false
    if(cmd.op==='reset'){
      w.round++;w.revision++;w.mask=0;return true
    }
    if(cmd.op==='collect'&&[0,1,2].includes(cmd.item)&&!(w.mask&(1<<cmd.item))){
      w.revision++;w.mask|=1<<cmd.item;return true
    }
    return false
  }
  bus.onmessage=e=>{
    const m=e.data
    if(m?.from!==remote)return
    const wasHere=peer.online
    peer.online=m.kind!=='bye'
    last=Date.now()
    if(m.kind==='ping'){
      if(!wasHere)publish()
      return
    }
    peer.here=ids.includes(m.here)?m.here:null
    peer.pose=safePose(m.pose)
    if(!host&&m.world)for(const k of ids){
      const w=m.world[k]
      if(Number.isSafeInteger(w?.revision)&&w.revision>=world[k].revision&&
        Number.isSafeInteger(w.round)&&w.round>=0&&Number.isInteger(w.mask)&&w.mask>=0&&w.mask<=7)
        world[k]={mask:w.mask,revision:w.revision,round:w.round}
    }
    if(host&&m.kind==='collect'&&m.cmd?.op==='collect'){
      apply(m.cmd);publish()
    }
    if(m.kind==='hello'||(!wasHere&&peer.online))publish()
    listener?.(viewer(),{type:peer.online?(wasHere?'change':'join'):'leave'})
  }
  function read({room}) {
    const players=peer.online&&peer.here===room&&peer.pose?[{actor:remote,...peer.pose}]:[]
    return {...world[room],players,access:host?'host':'play'}
  }
  return {
    type:'local',
    subscribe(fn){
      listener=fn
      fn(viewer())
      publish('hello')
      const timer=setInterval(()=>{
        if(peer.online&&Date.now()-last>13000){
          peer.online=false;listener?.(viewer(),{type:'leave'})
        }
        publish('ping')
      },4000)
      return ()=>{clearInterval(timer);listener=null;publish('bye');bus.close()}
    },
    read,
    act(cmd){
      if(cmd.op==='pose'){stored={room:cmd.room,pose:safePose(cmd.pose)};publish()}
      else if(cmd.op==='leave'){stored=null;publish()}
      else if(host){if(apply(cmd))publish()}
      else if(cmd.op==='collect'&&peer.online)
        bus.postMessage({from:local,kind:'collect',cmd,here:stored?.room,pose:stored?.pose})
      else throw Error('旅伴已離開')
      return read(cmd)
    }
  }
}

function checked(state,view){
  if(!state||
     !Number.isSafeInteger(state.round)||state.round<0||
     !Number.isSafeInteger(state.revision)||state.revision<0||
     !Number.isInteger(state.mask)||state.mask<0||state.mask>7||
     !['host','play','watch'].includes(state.access)||!Array.isArray(state.players))
    throw Error('無法確認空間狀態')
  // A successful signed action confirms access. The optional presence list
  // only describes who is here. Never infer attendance from old coordinates.
  const present=view?.you&&Array.isArray(view.present)&&view.present.some(p=>p?.id===view.you.id)
    ?view.present:null
  const others=new Set((present||[]).filter(p=>p?.id&&p.id!==view.you.id&&p.role!=='view')
    .map(p=>p.owner?'owner':'peer:'+p.id))
  const players=[]
  for(const p of state.players){
    const pose=safePose(p)
    if(pose&&others.delete(p.actor))players.push({actor:p.actor,...pose})
  }
  return {round:state.round,revision:state.revision,mask:state.mask,
    access:!view?.you?.owner&&view?.you?.role==='view'?'watch':state.access,
    players,online:present?.length??null}
}

// Serialize requests and coalesce viewer notifications. A late reply for an
// old room cannot change the new one. Pose writes are never sent per frame.
export function joinSpace(adapter,room,initial,changed,failed) {
  if(!ids.includes(room))throw Error('未知房間')
  const signed=adapter.type==='space'
  let live=true,viewer=null,state=null,stop=null,watchdog,pumpTimer,pendingPose=null,posting=false,latest=initial
  let pendingRead=false,serial=Promise.resolve(),joined=false,lastPose=0
  let priorViewer
  // Only a local category and numeric HTTP status reach the UI.
  function fail(kind,error) {
    if(!live)return
    close(false)
    const status=error?.status
    failed(kind,Number.isInteger(status)&&status>=400&&status<600?status:undefined)
  }
  function queue(kind,operation) {
    serial=serial.then(async()=>{
      if(!live)return
      let timeout
      try{
        const result=await Promise.race([
          Promise.resolve().then(operation),
          new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('共享逾時')),12000)})
        ])
        return result
      }finally{clearTimeout(timeout)}
    }).catch(error=>fail(kind,error))
    return serial
  }
  function update(data) {
    if(!live)return
    let next
    try{next=checked(data,viewer)}catch{fail('format');return}
    if(state&&next.revision<state.revision)return
    state=next;clearTimeout(watchdog)
    changed(next)
    if(!joined&&state.access!=='watch'){joined=true;sendPose(latest)}
    if(state.access==='watch')joined=false
  }
  function refresh() {
    if(pendingRead||!live||(!signed&&!viewer))return
    pendingRead=true
    return queue('read',async()=>{
      pendingRead=false
      update(await adapter.read({room}))
    })
  }
  function sendPose(pose) {
    latest=safePose(pose)
    if(!latest||!state||state.access==='watch'||!live)return
    pendingPose=latest
    if(pumpTimer||posting)return
    pumpTimer=setTimeout(()=>{
      pumpTimer=null
      const p=pendingPose;pendingPose=null
      if(!p||!live||state?.access==='watch')return
      lastPose=Date.now();posting=true
      queue('pose',async()=>{
        if(state.access==='watch')return
        update(await adapter.act({room,op:'pose',pose:p}))
      }).finally(()=>{
        posting=false
        if(live&&pendingPose)sendPose(pendingPose)
      })
    },Math.max(0,lastPose+(adapter.type==='local'?80:440)-Date.now()))
  }
  function act(op,item) {
    if(!state||!live||state.access==='watch'||op==='reset'&&state.access!=='host')return false
    if(op!=='reset'&&!(op==='collect'&&[0,1,2].includes(item)))return false
    const cmd={room,op,round:state.round}
    if(op==='collect')cmd.item=item
    queue('progress',async()=>{
      if(state.access!=='watch')update(await adapter.act(cmd))
    })
    return true
  }
  function close(send=true) {
    if(!live)return
    live=false
    clearTimeout(watchdog);clearTimeout(pumpTimer)
    if(send&&state&&state.access!=='watch'){
      if(adapter.type==='local'){try{adapter.act({room,op:'leave'})}catch{}}
      else serial.then(()=>adapter.act({room,op:'leave'})).catch(()=>{})
    }
    try{stop?.()}catch{}
  }
  if(!signed)watchdog=setTimeout(()=>{if(!viewer)fail('viewer')},12000)
  try{
    stop=adapter.subscribe((view,event)=>{
      if(!live)return
      if(!view?.you){
        if(!signed){if(viewer)fail('viewer');return}
        const lostPresence=!!viewer
        viewer=null
        if(lostPresence||event?.type==='change')refresh()
        return
      }
      if(priorViewer&&priorViewer!==view.you.id){fail('viewer');return}
      priorViewer=view.you.id
      clearTimeout(watchdog)
      viewer=view
      if(state&&!view.you.owner&&view.you.role==='view'){
        state={...state,access:'watch'};changed(state)
      }
      refresh()
    })
    if(!live)stop?.()
  }catch(e){
    if(!signed){close(false);throw e}
  }
  // Some private Spaces never emit a roster. The server still authenticates
  // every action with ctx.viewer, including this first read and manual retries.
  if(signed)refresh()
  return {act,sendPose,refresh,close}
}
