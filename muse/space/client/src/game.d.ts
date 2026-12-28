import type { subscribeSpaceViewer } from '@hatch/space-sdk/client'
import type { api } from './api'
type Channel = {
  type:'space'
  subscribe: typeof subscribeSpaceViewer
  read: typeof api.miniRead
  act: typeof api.miniAct
}
export function mountMini(host: HTMLElement, channel: Channel): () => void
