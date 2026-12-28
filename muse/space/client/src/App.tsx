import { useEffect, useRef } from 'react'
import { OneScreen, getSpaceViewer, subscribeSpaceViewer } from '@hatch/space-sdk/client'
import { api } from './api'
import { mountMini } from './game.js'
import './mini.css'

// An unchanged roster may not emit an event when we switch rooms.
// Subscribe first. A live event (even null) wins over a late snapshot.
const followViewer: typeof subscribeSpaceViewer = listener => {
  let closed=false, notified=false
  const stop=subscribeSpaceViewer((viewer,event)=>{
    if (closed) return
    notified=true
    listener(viewer,event)
  })
  if (!notified) {
    void Promise.resolve().then(()=>closed||notified?null:getSpaceViewer()).then(viewer=>{
      if (!closed && !notified && viewer) listener(viewer)
    },()=>{ /* Progress still uses authenticated actions when presence is unavailable. */ })
  }
  return ()=>{closed=true;stop()}
}

// A plain TypeScript Space already supplies the typed action client, React root,
// SDK theme and query provider. Join is a deliberate in-game action.
export function App() {
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if (!host.current) return
    return mountMini(host.current, {
      type:'space',
      subscribe: followViewer,
      read: args=>api.miniRead(args),
      act: args=>api.miniAct(args)
    })
  },[])
  return <OneScreen maxWidth="100%">
    <OneScreen.Fill>
      <div className="mini-shell" ref={host} style={{width:'100%',height:'100%',overflow:'hidden'}}/>
    </OneScreen.Fill>
  </OneScreen>
}
