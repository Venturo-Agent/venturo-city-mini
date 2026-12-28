import {checkEndpoint,keys,inputFor} from './bridge.mjs'

export function journal({root,bridge,capabilities,show,close,note,button,alt,scope,guest,clue}){
 const $=s=>root.querySelector(s), storageKey='mini-note-v1-'+scope
 const store=()=>guest?sessionStorage:localStorage
 let entries=[],op='desk.note',review,endpoint='',mode='local',working,epoch=0
 try{
   const saved=JSON.parse(store().getItem(storageKey))
   if(Array.isArray(saved))entries=saved.filter(x=>keys.includes(x?.method)&&typeof x.text==='string').slice(0,24)
 }catch{}
 function journalPage(){
   show('journal','旅人手帳','book',
     '<p class="muted">私人手帳 · 僅存於本機</p>'+
     '<div class="line">'+button('write','新增一筆','plus')+alt('services','服務串接','link')+'</div><div class="stack records"></div>')
   const list=$('.records')
   if(!entries.length)list.textContent='還沒有紀錄。從一張便條開始吧。'
   for(const entry of entries){
     const row=document.createElement('p'),label=document.createElement('small')
     row.className='entry';label.textContent=capabilities[entry.method].title+'  ·  '+entry.when
     row.append(label,document.createTextNode(entry.text))
     if(entry.method==='frame.set'&&/^data:image\/jpeg;base64,\/9j\//.test(entry.image||'')){
        const img=document.createElement('img');img.alt='照片縮圖';img.className='postcard'
        img.src=entry.image;row.append(img)
     }
     list.append(row)
   }
 }
 function services(){
   show('services','服務串接','link',`<p class="muted">輸入你自己的連接器網址。只在這次開啟時保留，送出前會顯示內容與目的地。請勿填入金鑰。</p>
    <label>連接器網址<input id="vc-url" type="url" autocomplete="off" placeholder="https://example.org/room"></label>
    ${button('endpoint','套用到這次遊戲','check')}${alt('offline','切回離線模式')}
    ${alt('journal','回到手帳')}`)
   $('#vc-url').value=endpoint
 }
 function edit(){
   const list=keys.map(key=>'<option value="'+key+'">'+capabilities[key].title+'</option>').join('')
   show('write','新增紀錄','book',`<label>用途<select id="vc-op">${list}</select></label><div id="vc-body"></div>
   <label>處理方式<select id="vc-mode"></select></label>${button('review','預覽內容','arrow')}${alt('journal','回到手帳')}`)
   const choose=$('#vc-op')
   choose.value=op
   const change=()=>{
     op=choose.value;const c=capabilities[op]
     $('#vc-body').innerHTML=op==='frame.set'?'<label>選擇照片<input id="vc-pic" type="file" accept="image/jpeg,image/png,image/webp"></label>':
      (op==='calendar.add'?'<label>日期<input type="date" id="vc-date"></label>':'')+
      '<label>'+c.hint+'<textarea id="vc-text" maxlength="'+c.limit+'"></textarea></label>'
     $('#vc-mode').innerHTML='<option value="local">本機紀錄</option>'+(endpoint?'<option value="http">個人連接器</option>':'')+
         (bridge.has(op)?'<option value="plugin">已註冊的外掛</option>':'')
     $('#vc-mode').value=endpoint?'http':'local'
   }
   choose.onchange=change;change()
   if(review&&review.method===op){
      if($('#vc-text'))$('#vc-text').value=review.body.text
      if($('#vc-date'))$('#vc-date').value=review.body.date
   }
 }
 async function preview(){
   const token=++epoch, method=op, source=$('#vc-mode')
   mode=source.value
   let obj
   try{
     if(method==='frame.set'){
       const file=$('#vc-pic').files[0]
       if(!file||file.size>8000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('請選擇 8 MB 以內的 JPG、PNG 或 WebP。')
       const image=await createImageBitmap(file)
       if(token!==epoch||!source.isConnected||op!==method){image.close();return}
       const k=Math.min(1,580/Math.max(image.width,image.height))
       const canvas=document.createElement('canvas')
       canvas.width=Math.max(1,Math.round(image.width*k));canvas.height=Math.max(1,Math.round(image.height*k))
       canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
       image.close()
       obj={image:canvas.toDataURL('image/jpeg',.79)}
     }else obj={text:$('#vc-text').value,date:$('#vc-date')?.value}
     const body=inputFor(method,obj)
     review={method,body,mode,endpoint}
     show('review','確認內容','link','<p id="vc-dest" class="entry"></p><div id="vc-check" class="entry"></div>'+
        button('send',mode==='local'?'記在這台裝置':'確認送出','check')+alt('write','返回編輯'))
     $('#vc-dest').textContent=mode==='local'?'僅限本機':mode==='http'?endpoint:'個人外掛 · '+method
     if(body.image){
       const image=document.createElement('img');image.className='postcard';image.alt='將使用的縮圖'
       image.src=body.image;$('#vc-check').append(image)
     }else $('#vc-check').textContent=[body.date,body.text].filter(Boolean).join(' · ')
   }catch(err){note(err.message||'讀取失敗，請換一個檔案。')}
 }
 async function submit(){
   if(!review||working)return
   const {method,body,mode,endpoint}=review,btn=$('[data-do="send"]')
   working=new AbortController()
   btn.disabled=true;btn.textContent='處理中…'
   try{
     const reply=await bridge.invoke(method,body,{mode,endpoint,signal:working.signal})
     const text=(body.date?body.date+' · ':'')+(body.text||'')+
       (mode!=='local'||['pet.ask','trip.plan'].includes(method)?'\n'+reply.text:'')
     entries.unshift({method,text,when:new Date().toLocaleDateString('zh-TW'),image:body.image})
     entries=entries.slice(0,24)
     let persisted=true
     try{store().setItem(storageKey,JSON.stringify(entries))}catch{persisted=false}
     review=undefined
     if(btn.isConnected&&$('dialog').open){
       journalPage()
       if(!persisted)note('裝置儲存空間不足，這筆紀錄只在本頁保留。')
     }
   }catch(err){
     if(btn.isConnected){btn.textContent='未確認';note(err.message)}
   }finally{working=null}
 }
 function handle(command){
   const actions={journal:journalPage,services,write:edit,review:preview,send:submit,
     endpoint(){try{endpoint=checkEndpoint($('#vc-url').value);edit()}catch{note('請使用 HTTPS 或本機 HTTP，不含參數及帳密。')}},
     offline(){endpoint='';edit()}}
   if(Object.hasOwn(actions,command))actions[command]()
 }
 return {handle,destroy(){epoch++;working?.abort()}}
}
