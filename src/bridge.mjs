// Public extension point. Transport is chosen by the player, never by saved content.
export const capabilities=Object.freeze({
 'desk.note':{title:'便條',hint:'留一句話給明天的自己',verb:'收進手帳',limit:520},
 'calendar.add':{title:'日曆',hint:'要記得做的事',verb:'記下日期',limit:160},
 'shelf.save':{title:'書架',hint:'書名、文章或網址',verb:'收藏',limit:350},
 'frame.set':{title:'相框',hint:'從裝置選一張照片',verb:'放進相框'},
 'pet.ask':{title:'旅伴',hint:'問問旅伴房裡有什麼',verb:'問旅伴',limit:280},
 'computer.run':{title:'工作桌',hint:'寫下手邊要完成的事',verb:'加入待辦',limit:280},
 'trip.plan':{title:'旅行箱',hint:'目的地或想做的事',verb:'挑一條路線',limit:220}
})
for(const c of Object.values(capabilities))Object.freeze(c)
export const keys=Object.freeze(Object.keys(capabilities))
export function checkEndpoint(raw){
 const url=new URL(raw)
 if(url.username||url.password||url.hash||url.search||raw.includes('?')||raw.includes('#')||
   !(url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))
   throw Error('請用 HTTPS 或本機 HTTP 網址，不要加入帳密、參數或片段。')
 return url.href
}
function validText(s,limit){
 if(typeof s!=='string'||!s.trim()||s.length>limit)throw Error(`請輸入 1 到 ${limit} 個字。`)
 return s.trim()
}
export function inputFor(method,raw){
 if(!keys.includes(method))throw Error('沒有這項房間功能。')
 if(method==='frame.set'){
  let body=raw?.image
  if(typeof body!=='string'||body.length>460000||!/^data:image\/jpeg;base64,\/9j\/[a-z\d+/]+=*$/i.test(body))throw Error('照片必須是旅舍縮圖。')
  return {image:body}
 }
 const text=validText(raw?.text,capabilities[method].limit)
 if(method!=='calendar.add')return {text}
 const d=raw?.date
 if(typeof d!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error('請選有效的日期。')
 return {text,date:d}
}
export const journeys=[
 {keywords:/湖|海|船|水|泳|沙|浪|港/,title:'乘著海風',route:'海風小舖 → 木棧碼頭 → 珊瑚灣'},
 {keywords:/書|咖啡|畫|茶|甜|吃|寫|拍|相|小鎮/,title:'街角編輯部',route:'角落咖啡 → 漫途書房 → 照相館'},
 {keywords:/飛|雲|風|天|星|光|高/,title:'雲端漫遊',route:'松林 → 湖畔草甸 → 觀星岬'},
 {keywords:/.*/,title:'白狐的山路',route:'山腳果園 → 霧中林間 → 山頂營火'}
]
export function localReply(method,input,clue){
 switch(method){
  case 'desk.note':return '便條已收進手帳。'
  case 'calendar.add':return '已記下 '+input.date+' 的行程。'
  case 'shelf.save':return '書架多了一筆收藏。'
  case 'computer.run':return '待辦已記下，做完可以打勾。'
  case 'frame.set':return '照片已掛上牆。'
  case 'pet.ask':
   if(/餓|吃|點心/.test(input.text))return '我聞到剛出爐的肉桂捲了！要一起坐在窗邊嗎？'
   if(/早安|你好|嗨|哈囉|晚安/.test(input.text))return '你回來啦！今天窗外的湖水很漂亮，一起拍張照吧。'
   if(/照片|拍照/.test(input.text))return '按下方的「拍照」，可以把我們印在同一張明信片上。'
   return clue||'三架紙飛機已經到齊，你看見窗邊的小摩天輪了嗎？'
  case 'trip.plan':{
    const trip=journeys.find(j=>j.keywords.test(input.text))??journeys[3]
    return trip.title+' · '+trip.route
  }
 }
}
export const version='1.0'
export function createBridge({timeout=9000,transport=globalThis.fetch?.bind(globalThis),local=localReply}={}){
 const providers=new Map(),subscribers=new Set()
 let count=0
 function on(fn){
  if(typeof fn!=='function')throw TypeError('請傳入接收事件的函式。')
  subscribers.add(fn)
  return ()=>subscribers.delete(fn)
 }
 // Only the event name and the operation ID are observable. No notebook or image.
 function emit(type,method,id,mode){
   const info=Object.freeze({type,method,id,mode})
   for(const sub of subscribers)try{sub(info)}catch{ /* extensions cannot block UI */ }
 }
 function register(method,handler){
   if(!keys.includes(method)||typeof handler!=='function')throw TypeError('請傳入支援的操作名稱與函式。')
   const binding={handler}
   providers.set(method,binding)
   return ()=>{if(providers.get(method)===binding)providers.delete(method)}
 }
 async function invoke(method,data,opts={}){
   const input=Object.freeze(inputFor(method,data))
   const id=globalThis.crypto?.randomUUID?.()??('room-'+Date.now()+'-'+(++count))
   const provider=providers.get(method)
   const {mode='local',signal,endpoint}=opts
   if(!['local','http','plugin'].includes(mode))throw Error('未知的連線方式。')
   if(mode==='plugin'&&!provider)throw Error('這個外掛已中斷。')
   const url=mode==='http'?checkEndpoint(endpoint):''
   const controller=new AbortController()
   const envelope=Object.freeze({version,id,method,input})
   const abort=()=>controller.abort()
   if(signal?.aborted)throw new Error('已取消。')
   signal?.addEventListener('abort',abort,{once:true})
   let expired=false
   const timer=setTimeout(()=>{expired=true;abort()},timeout)
   emit('start',method,id,mode)
   async function run(){
    if(mode==='local')return {text:await local(method,input)}
    if(mode==='plugin')return provider.handler(envelope,{signal:controller.signal})
    const res=await transport(url,{
      method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:controller.signal,body:JSON.stringify(envelope)
    })
    if(!res.ok)throw Error('服務狀態 '+res.status)
    if(!/^application\/json\b/i.test(res.headers.get('content-type')||''))throw Error('連接器沒有回傳 JSON。')
    const reader=res.body.getReader(),chunks=[],decoder=new TextDecoder()
    let length=0
    for(;;){
     const {value,done}=await reader.read()
     if(done)break
     length+=value.byteLength
     if(length>16384){await reader.cancel();throw Error('回覆過長。')}
     chunks.push(decoder.decode(value,{stream:true}))
    }
    const reply=JSON.parse(chunks.join('')+decoder.decode())
    if(reply?.version!==version||reply.id!==id||reply.ok!==true)throw Error('連接器未確認這筆操作。')
    return reply.result
   }
   try{
     const cancelled=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('已取消。')),{once:true}))
     const result=await Promise.race([cancelled,run()])
     if(controller.signal.aborted)throw Error('已取消。')
     const text=validText(result?.text,1500)
     emit('complete',method,id,mode)
     return {text,mode,id}
   }catch(e){
     emit(controller.signal.aborted?'cancel':'error',method,id,mode)
     if(expired)throw Error('等候逾時，未確認結果。請先查看對方的紀錄。')
     if(controller.signal.aborted)throw Error('已取消，對方可能已收到請求。')
     if(mode==='local')throw e
     throw Error('連線或回覆格式異常，未確認結果。請查看服務紀錄，或切回本機。')
   }finally{
    clearTimeout(timer);signal?.removeEventListener('abort',abort)
   }
 }
 return Object.freeze({version,keys,invoke,register,on,has:key=>providers.has(key)})
}
