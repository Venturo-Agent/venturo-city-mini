// Only direct, private Space viewers can participate. Identity never comes from a form.
import { defineAction, z, type Ctx, type ActionsModule } from '@hatch/space-sdk'
import { sql } from 'drizzle-orm'

const room = z.enum(['lodge','cafe','library'])
const turn = z.number().int().min(0).max(2_147_483_647)
const pose = z.object({
  x: z.number().min(-2.25).max(2.25), z: z.number().min(-1.02).max(2.35),
  palette: z.number().int().min(0).max(5), wave: z.number().int().min(0).max(1e14)
}).strict()
const state = z.object({
  access: z.enum(['host','play','watch']), round: turn, revision: turn,
  mask: z.number().int().min(0).max(7),
  players: z.array(pose.extend({actor:z.string()})).max(24)
})
const input = z.discriminatedUnion('op',[
  z.object({room,op:z.literal('collect'),round:turn,item:z.number().int().min(0).max(2)}).strict(),
  z.object({room,op:z.literal('reset'),round:turn}).strict(),
  z.object({room,op:z.literal('pose'),pose}).strict(),
  z.object({room,op:z.literal('leave')}).strict()
])

function caller(ctx:Ctx){
  const v=ctx.viewer
  if(!v || !ctx.slug || !v.authenticated || v.spaceSlug!==ctx.slug ||
     v.source==='cloudflare' || v.delegate!==undefined)
    throw new Error('請從私人空間進入。')
  if(v.source==='local' && v.isOwner && !v.onBehalfOf)
    return {actor:'owner',access:'host'} as const
  if(v.source==='peer' && v.isOwner===false && v.museId?.trim() &&
     (v.role==='view'||v.role==='use'||v.role==='edit'))
    return {actor:'peer:'+v.museId,access:v.role==='view'?'watch':'play'} as const
  throw new Error('無法確認來訪身分。')
}

async function read(ctx:Ctx, name:string) {
  const {access,actor}=caller(ctx), db=ctx.db(), space=ctx.slug
  const [progress]=await db.all<{round:number;revision:number;mask:number}>(sql`
    SELECT round, revision, mask FROM mini_trails WHERE space=${space} AND room=${name}`)
  const players=await db.all<{actor:string;x:number;z:number;palette:number;wave:number}>(sql`
    SELECT actor,x,z,palette,wave FROM mini_visitors
    WHERE space=${space} AND room=${name} AND actor<>${actor} AND seen>=${Date.now()-3600000}
    ORDER BY seen DESC LIMIT 24`)
  return state.parse({access,players,...(progress??{round:0,revision:0,mask:0})})
}

export const Actions={
  miniRead: defineAction({
    description:'讀取私人漫途市房間內的任務進度與同行旅人。',
    request:z.object({room}).strict(),response:state,
    async handler(ctx, data){return read(ctx,data.room)}
  }),
  miniAct: defineAction({
    description:'由私人空間頁面操作紙飛機、下午茶、書頁與旅人位置。',
    request:input,response:state,
    async handler(ctx, cmd) {
      const {access,actor}=caller(ctx)
      if(access==='watch'||(cmd.op==='reset'&&access!=='host'))throw new Error('沒有操作權限。')
      const db=ctx.db(), space=ctx.slug, name=cmd.room
      let changed = true
      if(cmd.op==='pose') {
        const p=cmd.pose, now=Date.now()
        // A single location per account. No movement history, names or notes.
        await db.run(sql`INSERT INTO mini_visitors(space,actor,room,x,z,palette,wave,seen)
          VALUES(${space},${actor},${name},${p.x},${p.z},${p.palette},${p.wave},${now})
          ON CONFLICT(space,actor) DO UPDATE SET room=excluded.room,x=excluded.x,z=excluded.z,
          palette=excluded.palette,wave=excluded.wave,seen=excluded.seen`)
        await db.run(sql`DELETE FROM mini_visitors WHERE space=${space} AND seen<${now-3600000}`)
      } else if(cmd.op==='leave'){
        const gone=await db.all(sql`DELETE FROM mini_visitors WHERE space=${space} AND actor=${actor} AND room=${name} RETURNING actor`)
        changed=gone.length>0
      } else {
        await db.run(sql`INSERT OR IGNORE INTO mini_trails(space,room) VALUES(${space},${name})`)
        // The round check and change are part of the SAME conditional write.
        // Two readers never overwrite each other's finds. A replay from last round is harmless.
        const changedRows=cmd.op==='reset'
          ?await db.all(sql`UPDATE mini_trails SET mask=0,round=round+1,revision=revision+1
             WHERE space=${space} AND room=${name} AND round=${cmd.round} RETURNING revision`)
          :await db.all(sql`UPDATE mini_trails SET mask=mask | ${1<<cmd.item},revision=revision+1
             WHERE space=${space} AND room=${name} AND round=${cmd.round}
             AND (mask & ${1<<cmd.item})=0 RETURNING revision`)
        changed=changedRows.length>0
      }
      if(changed)ctx.invalidateQueries()
      return read(ctx,name)
    }
  })
} satisfies ActionsModule
