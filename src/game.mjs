import {places,ids,colors,animals,outfits,count,nextRoom,readProfile,writeProfile,collect} from './world.mjs'
import {createStage} from './stage.mjs'
import {localParty,joinSpace} from './shared.mjs'
import {icon,mark} from './icons.mjs'
import {backdrop,photo} from './art.mjs'
import {capabilities,createBridge} from './bridge.mjs'
import {journal} from './journal.mjs'
import lodge from '../assets/lodge.webp'
import cafe from '../assets/cafe.webp'
import library from '../assets/library.webp'
import positions from '../assets/targets.json'
const stills={lodge,cafe,library}

const icons={lodge:'plane',cafe:'cup',library:'book'}
const times=['午後','黃昏','星夜'], skies=['sun','sunset','moon']
const issues={
 viewer:'Muse 尚未提供玩家身分。請從自己的私人空間或已接受的邀請進入。',
 read:'無法讀取共同房間的進度，請稍後再試。',
 pose:'旅人的位置沒有同步成功，請重新加入。',
 progress:'尚未確認這次收集或重玩。重新加入後，請先查看共同進度。',
 format:'房間資料不完整，請重新開啟這個空間。',
}
const btn=(id,title,label='',glyph='',style='disk',other='')=>`<button type="button" data-do="${id}" title="${title}" aria-label="${title}" class="${style}" ${other}>${glyph?icon(glyph):''}${label}</button>`
const action=(id,title,glyph='',style='primary')=>btn(id,title,title,glyph,style)
const alt=(id,title,glyph='')=>action(id,title,glyph,'secondary')

export function mountMini(container,connection=null){
 const root=document.createElement('section')
 root.className='vc';root.lang='zh-Hant';root.setAttribute('aria-label','漫途市 Mini')
 container.replaceChildren(root)
 const $=s=>root.querySelector(s)
 const $$=s=>[...root.querySelectorAll(s)]
 const state=readProfile()
 const visit=!connection&&location.hash.match(/^#mini=([a-f0-9-]{36}):(lodge|cafe|library)$/)
 if(visit){state.room=visit[2];state.palette=(state.palette+1)%colors.length}
 const save=()=>{if(!visit&&!writeProfile(state))note('裝置限制儲存，這次進度只留在本頁。')}
 const place=()=>places[state.room]
 const tabs=ids.map(k=>btn('room/'+k,places[k].name,places[k].name,places[k].icon,'','style="--accent:'+places[k].tone+'"')).join('')
 root.innerHTML=backdrop()+`
 <canvas class="stage" tabindex="0" aria-label="3D 房間，點地面走路，拖曳轉動視角"></canvas>
 <div class="alt" hidden></div>
 <div class="spots"></div>
 <div class="top">
   <div class="brand">${mark}<div><b>漫途市</b><small>VENTURO MINI</small></div></div>
   <nav class="tabs" aria-label="切換房間">${tabs}</nav>
   <div class="options">${btn('sky','切換時段','','sun')}${btn('people','朋友來訪','','people')}${btn('bag','旅行背包','','bag')}</div>
 </div>
 <div class="hint" role="status" hidden></div>
 <div class="btm">
   <button type="button" class="mission" data-do="quest"></button>
   <nav class="tools" aria-label="旅人動作">
    ${btn('wave','揮手','','wave','')}${btn('outfit','換裝與旅伴','','coat','')}${btn('view','切換視角','','view','')}${btn('photo','拍照','','camera','')}
   </nav>
 </div>
 <div class="toast" hidden role="status"></div>
 <dialog aria-labelledby="vc-panel-title"></dialog>`
 const dialog=$('dialog'),stageCanvas=$('canvas'),toast=$('.toast'),hint=$('.hint')
 const main=$('.mission'),friends=$('[data-do=people]')
 const controller=new AbortController()
 const on=(el,key,fn)=>el.addEventListener(key,fn,{signal:controller.signal})
 const bridge=createBridge()
 let stage,panel='',toastTimer,hintTimer,party,channel,shared,joinedRoom,dead=false
 let wave=0,rewarded=0,lastProgress,coordinates=[],pendingItem,joinIssue=''
 const mask=()=>shared?shared.mask:state.masks[state.room]
 const earned=()=>party?rewarded:state.earned
 const watching=()=>party&&(!shared||shared.access==='watch')
 const api=Object.freeze({...bridge,
   room:()=>Object.freeze({id:state.room,mask:mask(),mode:party?(channel?.type||'space'):'solo'}),
   chooseRoom(id){if(!ids.includes(id))throw TypeError('未知房間');switchTo(id)}
 })
 // No cross-window messaging, token or personal record is exposed by this handle.
 if(!Object.hasOwn(window,'VenturoRoom'))Object.defineProperty(window,'VenturoRoom',{value:api,configurable:true})
 function note(text,ms=3200){
   if(dead)return
   if(dialog.open&&$('.status')){$('.status').textContent=text;return}
   clearTimeout(toastTimer);toast.textContent=text;toast.hidden=false
   toastTimer=setTimeout(()=>toast.hidden=true,ms)
 }
 function tip(text,ms=3800){
   clearTimeout(hintTimer);hint.textContent=text;hint.hidden=!text
   if(ms)hintTimer=setTimeout(()=>hint.hidden=true,ms)
 }
 function show(key,title,glyph,body){
   panel=key;stage?.stop();toast.hidden=true
   dialog.innerHTML=`<header><h2 id="vc-panel-title">${icon(glyph)}${title}</h2>${btn('close','關閉','','close','x')}</header><div class="panel">${body}<p role="status" class="status"></p></div>`
   dialog.scrollTop=0
   if(!dialog.open)dialog.showModal()
 }
 function close(){
   panel=''
   if(dialog.open)dialog.close()
 }
 function markers(points) {
   coordinates=points
   $$('.spot').forEach((el,i)=>{
     const {x,y}=points[i]
     el.style.left=x+'px';el.style.top=y+'px'
   })
 }
 function badges(){
   return '<div class="badges">'+ids.map((k,i)=>{
     const won=earned()&(1<<i),p=places[k]
     return `<div class="badge ${won?'won':''}" style="--seal:${p.tone}"><span>${icon(won?p.icon:'stamp')}</span>${p.name}</div>`
   }).join('')+'</div>'
 }
 function stageLess(){
   const target=$('.alt')
   target.hidden=false
   target.innerHTML='<figure><img draggable="false"><div></div><figcaption>輕量版 · 點金色標記收集物品</figcaption></figure>'
   const image=target.querySelector('img')
   image.alt=place().name;image.src=stills[state.room]
   const overlay=target.querySelector('figure>div')
   overlay.innerHTML=place().labels.map((text,i)=>{
     const [x,y]=positions[state.room][i]
     return btn('find/'+i,text,'<span>'+icon(icons[state.room])+'</span>','','spot',
       'style="left:'+x+'%;top:'+y+'%"'+(mask()&(1<<i)||watching()?' hidden':''))
   }).join('')
   for(const id of ['photo','view','wave','outfit'])$('[data-do='+id+']').disabled=true
 }
 function paint(){
   const p=place(),found=mask(),done=found===7
   root.dataset.room=state.room;root.dataset.time=String(state.theme)
   root.style.setProperty('--accent',p.tone)
   for(const tab of $$('.tabs button'))tab.setAttribute('aria-pressed',String(tab.dataset.do==='room/'+state.room))
   const sun=$('[data-do=sky]')
   sun.innerHTML=icon(skies[state.theme])
   sun.title=times[state.theme]+' · 切換至'+times[(state.theme+1)%3]
   friends.innerHTML=icon('people')+(shared&&shared.online!==null?'<b class="num">'+shared.online+'</b>':'')
   friends.dataset.on=String(!!party)
   const title=done?p.stamp+'印章到手':p.quest
   main.innerHTML=`<span class="ticket">${icon(done?'stamp':icons[state.room])}</span>
   <span><strong>${title}</strong><i>${count(found)} / 3</i>
   <span class="meter">${[1,2,4].map(k=>'<em class="'+(found&k?'done':'')+'"></em>').join('')}</span></span>${icon('arrow')}`
   main.setAttribute('aria-label',title+'，進度 '+count(found)+'/3')
   const spots=$('.spots')
   spots.innerHTML=stage?p.labels.map((text,i)=>btn('find/'+i,text,'<span>'+icon(icons[state.room])+'</span>','','spot',(found&(1<<i)||watching())?'hidden':'')).join(''):''
   if(stage){
     if(coordinates.length)markers(coordinates)
     stage.setMask(found)
   }else stageLess()
   if(shared){
     const mode=channel?.type==='local'?'本機雙人':'Muse'
     const status=shared.access==='watch'?'旁觀中':stage&&shared.online!==null?(shared.players.length+1)+' 人同房':'共同收集'
     tip(mode+'  ·  '+status+'  ·  '+(shared.online===null?'名單暫缺':shared.online+' 人在線'),0)
   }
 }
 function completed(){
   const p=place()
   show('win',p.stamp+'印章到手','stamp',`<p>${p.end}</p>${badges()}<p class="muted">解鎖了「${p.reward}」</p>${stage? action('photo','拍張紀念照','camera'):''}${alt('room/'+nextRoom(state.room),'前往'+places[nextRoom(state.room)].name,'arrow')}${alt('close','留在這裡')}`)
 }
 function quest(){
   const p=place(),current=mask()
   const rows=p.labels.map((label,i)=>{
     const taken=current&(1<<i)
     return btn('find/'+i,label,'<b>'+label+'</b><span>'+(taken?'回顧':watching()?'未找到':'帶路')+'</span>',taken?'check':'pin','row',!taken&&watching()?'disabled':'')
   }).join('')
   show('quest',p.quest,icons[state.room],`<div class="stack">${rows}</div>${badges()}${current===7?action('room/'+nextRoom(state.room),'前往'+places[nextRoom(state.room)].name,'arrow'):''}
   ${current===7&&(!party||shared?.access==='host')?alt('reset',party?'一起重玩這間房':'重玩這間房','reset'):''}`)
 }
 function read(i){
   show('letter',place().labels[i],icons[state.room],'<p class="entry">'+place().notes[i]+'</p>'+alt('quest','回到任務')+action('close','繼續散步'))
 }
 function foundItem(i) {
   if(watching())return
   if(mask()&(1<<i)){read(i);return}
   if(party){
     pendingItem=i
     if(party.act('collect',i)){note('正在和旅伴確認…',1400)}
     else note('暫時無法更新進度。')
     return
   }
   if(!collect(state,state.room,i))return
   save();paint();stage?.wave()
   if(mask()===7)completed()
   else note(place().notes[i],4000)
 }
 function switchTo(id){
   close()
   if(id===state.room)return
   stage?.stop()
   const together=!!party,local=channel?.type==='local'
   if(together&&local){note('本機雙人請先結束來訪，再換房間。');return}
   if(together)disconnect()
   state.room=id;save()
   stage?.change(id,state.masks[id])
   paint()
   if(together)connect(connection)
   else tip(places[id].name+'  ·  '+(mask()===7?'已集章':places[id].quest),1900)
 }
 function outfit(){
   show('outfit','旅行衣櫃','coat',`<h3>${outfits[state.palette]}</h3><div class="palette">${colors.map((color,i)=>btn('color/'+i,outfits[i],i===state.palette?icon('check'):'','','swatch','aria-pressed="'+(i===state.palette)+'" style="background:'+color+';color:white"')).join('')}</div>
   <h3>旅伴</h3><div class="line">${animals.map((name,i)=>btn('pet/'+i,name,name,'','secondary','aria-pressed="'+(i===state.pet)+'"')).join('')}</div>${action('close','穿好了','check')}`)
 }
 function bag(){
   show('bag','旅行背包','bag',`${badges()}<div class="stack">
    ${alt('quest',place().quest,'map')}${alt('journal','旅人手帳','book')}${alt('services','服務串接','link')}
    ${alt('reset-view','回到原視角','view')}${alt('power',state.quiet?'關閉省電模式':'開啟省電模式','sun')}
    ${alt('help','玩法與版本','star')}</div>`)
 }
 function people(){
   if(party){
     const label=channel.type==='local'?'本機雙人':'Muse 私人空間'
     const presence=shared?.online===null?'未取得在線名單':shared?.online+' 人在線'
     show('people','朋友來訪','people',`<h3>${label}</h3>
       <p>${shared?presence+' · '+(shared.access==='watch'?'旁觀中':'共同收集 '+count(mask())+' / 3'):'連線中…'}</p>
       ${shared?.online===null?'<p class="muted">目前看不到其他旅人，可手動更新共同進度。</p>'+action('refresh-room','更新進度'):''}
       <p class="muted">離開後回到單人進度，手帳與照片不會同步</p>
       ${alt('alone','結束這次來訪')}${action('close','回房間')}`)
   }else if(connection&&joinIssue){
     show('people','朋友來訪','people','<h3>已回到單人模式</h3><p role="alert">'+joinIssue+'</p>'+
       action('join','重新加入','people')+alt('close','繼續單人'))
   }else if(connection){
     show('people','朋友來訪','people',
       '<p>在 Muse 的私人空間選單裡點「Invite collaborators」，從 Connections 邀請朋友。</p><p class="muted">各自進入同一房，選擇一起玩。會共用位置、衣色、揮手及任務。旁觀者只能看進度。離開後回到單人存檔。</p>'+action('join','一起玩','people')+alt('close','繼續單人'))
   }else{
     show('people','朋友來訪','people',
       '<p>在同一台電腦開兩個分頁，一起找道具、揮手和合照</p><p class="muted">跨裝置同玩需在私人 Muse Space 裡邀請朋友。這個按鈕只開本機分頁。</p>'+action('pair','開啟訪客分頁','people')+alt('close','繼續單人'))
   }
 }
 function disconnect(){
   party?.close()
   party=null;channel=null;shared=null;joinedRoom=null;pendingItem=undefined
   stage?.showVisitors([])
   tip('')
   paint()
 }
 function lostRoom(reason,status){
   if(dead)return
   disconnect()
   if(!connection){note('本機雙人已中斷，請重新開啟訪客分頁。');return}
   const message=[401,403].includes(status)?'請用有權使用這個私人空間的帳號進入。':issues[reason]||issues.read
   joinIssue=message+(status?'（'+status+'）':'')
   // Leave the journal, any unsent form, or a photo open.
   if(!dialog.open||panel==='people')people()
   else note('已回到單人模式，請在「朋友來訪」查看連線狀態。')
 }
 function connect(adapter){
   if(!adapter||party)return
   close()
   joinIssue=''
   channel=adapter
   joinedRoom=state.room
   tip('正在加入…',0)
   lastProgress=undefined
   try{
     party=joinSpace(adapter,state.room,stage?{...stage.pose(),wave}:null,data=>{
       if(dead||joinedRoom!==state.room)return
       const before=lastProgress
       const unchanged=shared&&data.mask===shared.mask&&data.access===shared.access&&data.online===shared.online&&data.players.length===shared.players.length
       shared=data;lastProgress=data.mask
       if(data.mask===7)rewarded|=1<<ids.indexOf(state.room)
       stage?.showVisitors(data.players)
       if(!unchanged){
         paint()
         if(panel==='people')people()
         if(panel==='quest')quest()
       }
       if(before!==undefined&&before!==data.mask){
         const own=pendingItem!==undefined&&(data.mask&(1<<pendingItem))
         if(own){note(place().notes[pendingItem]);stage?.wave();pendingItem=undefined}
         else note(data.mask===0?'旅人們開始新一輪。':'旅伴找到了新物品！')
         if(data.mask===7&&!dialog.open)completed()
       }
     },lostRoom)
     paint()
   }catch{lostRoom('viewer')}
 }
 function pose(value){party?.sendPose({...value,wave})}
 function waveHello(){
   wave=Date.now();stage?.wave()
   if(party&&stage&&!watching())pose(stage.pose())
   else note(watching()?'你正在旁觀。':'旅人向你揮揮手。',1600)
 }
 function snap(){
   if(!stage)return
   const data=photo(stage.snapshot(),state.room,state.theme,earned())
   show('photo','紀念明信片','camera',`<img class="postcard" alt="${place().name}的明信片"><a class="primary" download="Venturo-${state.room}.png">${icon('sav')}儲存明信片</a>${alt('close','回到房間')}`)
   $('.postcard').src=data;$('.panel a').href=data
 }
 function help(){
   show('help','漫途市 Mini','star',
    '<p>點金色標記拿物品，收齊三件可蓋章。點地面移動，拖曳旋轉，滑輪或雙指縮放。</p><p class="muted">方向鍵或 WASD 走路，按 1、2、3 換房，空白鍵揮手，J 開手帳，P 拍照，Esc 關閉。存檔留在這個裝置與瀏覽器。</p><p class="muted">v1.0.1 · MIT · Made with Three.js</p>'+action('close','回到遊戲'))
 }
 const notebook=journal({root,bridge,capabilities,show,close,note,button:action,alt,scope:visit?'guest':'owner',guest:!!visit,clue:()=>place().labels.find((_,i)=>!(mask()&(1<<i)))})
 function click(command){
   const [key,n]=command.split('/')
   if(key==='room'&&ids.includes(n)){switchTo(n);return}
   if(key==='find'){
     if(mask()&(1<<n)){read(+n);return}
     close()
     if(watching())return
     if(stage)stage.visit(+n)
     else foundItem(+n)
     return
   }
   const handlers={
     close,help,quest,people,bag,outfit,photo:snap,
     wave:waveHello,
     view:()=>stage?.overhead(),
     'reset-view':()=>{stage?.resetView();close()},
     sky:()=>{state.theme=(state.theme+1)%3;save();stage?.theme(state.theme);paint()},
     power:()=>{state.quiet=!state.quiet;save();stage?.quiet(state.quiet);bag()},
     color:()=>{state.palette=+n;stage?.color(+n);save();if(stage)pose(stage.pose());outfit()},
     pet:()=>{state.pet=+n;stage?.pet(+n);save();outfit()},
     reset:()=>{close();if(party)party.act('reset');else{state.masks[state.room]=0;save();paint()}},
     pair:()=>{
       const id=globalThis.crypto?.randomUUID?.()
       if(!id||!globalThis.BroadcastChannel){note('請用支援分頁通訊的瀏覽器或本機預覽。');return}
       try{
         const url=location.href.split('#')[0]+'#mini='+id+':'+state.room
         connect(localParty(id,true))
         if(party)window.open(url,'_blank','noopener')
         if(party)note('若沒有新分頁，請允許彈出視窗後再試。',2700)
       }catch{disconnect();note('無法開啟本機雙人。')}
     },
     join:()=>connect(connection),
     'refresh-room':async()=>{
       const current=party,control=$('[data-do="refresh-room"]')
       if(!current||!control)return
       control.disabled=true
       const task=current.refresh()
       if(task)await task
       if(current!==party||!dialog.open||panel!=='people')return
       control.disabled=false
       note(task?'已更新共同進度。':'正在讀取進度…')
     },
     alone:()=>{close();disconnect();note('回到自己的房間了。')}
   }
   if(Object.hasOwn(handlers,key))handlers[key]()
   else notebook.handle(command)
 }
 on(root,'click',e=>{
   const button=e.target.closest('button[data-do]')
   if(button&&!button.disabled)click(button.dataset.do)
 })
 on(dialog,'click',e=>{
   if(e.target!==dialog)return
   const b=dialog.getBoundingClientRect()
   if(e.clientX<b.x||e.clientX>b.right||e.clientY<b.y||e.clientY>b.bottom)close()
 })
 on(dialog,'close',()=>{if(!dialog.open)panel=''})
 const directions={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right'}
 const shortcuts={Digit1:'room/lodge',Digit2:'room/cafe',Digit3:'room/library',KeyJ:'journal',KeyP:'photo',KeyV:'view',KeyC:'outfit',KeyH:'help',Space:'wave'}
 on(window,'keydown',e=>{
   if(dialog.open||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||(!stage&&['KeyP','KeyV','KeyC','Space'].includes(e.code)))return
   if(e.code==='Escape')stage?.stop()
   if(Object.hasOwn(directions,e.code)){
     e.preventDefault();stage?.input(directions[e.code],true)
   }else if(!e.repeat&&Object.hasOwn(shortcuts,e.code)){
     if(e.code==='Space'&&e.target.closest?.('button'))return
     e.preventDefault();click(shortcuts[e.code])
   }
 })
 on(window,'keyup',e=>{if(Object.hasOwn(directions,e.code))stage?.input(directions[e.code],false)})
 on(window,'blur',()=>stage?.stop())
 on(window,'pagehide',()=>{if(party)disconnect()})
 try {
   stage=createStage(stageCanvas,{
     project:markers,style:outfit,pet:()=>{stage?.wave();note(animals[state.pet]+'蹭了蹭你的手。')},
     reach:foundItem,pose,lost:v=>tip(v?'正在恢復 3D 畫面…':'',0)
   },state)
 } catch(error) {
   console.warn('Mini 3D renderer unavailable',error)
   stageCanvas.hidden=true
 }
 paint()
 root.dataset.ready=stage?'3d':'light'
 if(visit)try{connect(localParty(visit[1],false))}catch{note('請使用相同瀏覽器的分頁。')}
 if(!visit&&stage&&state.room==='lodge'&&!state.earned&&!mask())tip('點一下金色紙飛機，旅人就會去找信',4200)
 return ()=>{
   dead=true;controller.abort();clearTimeout(hintTimer);clearTimeout(toastTimer)
   party?.close();notebook.destroy();stage?.destroy()
   if(window.VenturoRoom===api)delete window.VenturoRoom
   root.remove()
 }
}
