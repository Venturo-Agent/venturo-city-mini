import { useEffect, useRef } from 'react'
import { OneScreen, subscribeSpaceViewer } from '@hatch/space-sdk/client'
import { api } from './api'
import { mountMini } from './game.js'
import './mini.css'

// A plain TypeScript Space already supplies the typed action client, React root,
// SDK theme and query provider. Join is a deliberate in-game action.
export function App() {
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if (!host.current) return
    return mountMini(host.current, {
      type:'space',
      subscribe: subscribeSpaceViewer,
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
