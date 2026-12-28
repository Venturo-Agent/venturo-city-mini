// Narrow interface used solely for local checks. The real declarations are supplied by Muse.
// Compare with the public SDK snapshot linked from docs/muse.md when updating.
declare module '@hatch/space-sdk' {
  export { z } from 'zod'
  import type { z } from 'zod'
  import type { SQL } from 'drizzle-orm'
  type Who = { authenticated: true; spaceSlug: string; } & (
    {source:'local'; isOwner:boolean; delegate?:'agent'|'schedule'; onBehalfOf?: object} |
    {source:'peer'; isOwner:false; delegate?:'agent'|'schedule'; museId:string; role:'view'|'use'|'edit'} |
    {source:'cloudflare'; isOwner:boolean}
  )
  export interface Ctx {
    slug:string
    viewer?: Who
    db(): {
      get<T>(stmt: SQL): Promise<T|undefined>
      all<T=unknown>(stmt: SQL): Promise<T[]>
      run(stmt: SQL): Promise<unknown>
    }
    invalidateQueries():void
  }
  type Action<In extends z.ZodType,Out extends z.ZodType> = {
    description:string; request:In; response:Out;
    handler:(ctx:Ctx, data:z.infer<In>)=>Promise<z.infer<Out>>
  }
  export type ActionsModule = Record<string,Action<z.ZodType<any>,z.ZodType<any>>>
  export function defineAction<In extends z.ZodType,Out extends z.ZodType>(a: Action<In, Out>): Action<In,Out>
}
declare module '@hatch/space-sdk/client' {
  import type { z } from 'zod'
  import type { ActionsModule } from '@hatch/space-sdk'
  export function createActionClient<A extends ActionsModule>(): {
    [K in keyof A]: (arg:z.input<A[K]['request']>)=>Promise<z.output<A[K]['response']>>
  }
  type Box = import('react').ComponentType<import('react').PropsWithChildren<{maxWidth?:string}>>
  export const OneScreen: Box & {Fill:Box}
  type Person = { id:string; owner:boolean; role:'view'|'use'|'edit' }
  type Viewer = {you:Person;present:readonly Person[];host:Person}
  export function getSpaceViewer():Promise<Viewer|null>
  export function subscribeSpaceViewer(fn:(v:Viewer|null, event?:unknown)=>void):()=>void
}
declare module '*.css'
