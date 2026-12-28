// Small, offline SVG landscape. No request to a font or image host.
import {places,ids} from './world.mjs'
export function backdrop() {
  const random=i=>Math.abs(Math.sin(i*29.901)*3456%1)
  const row=(from,to)=>{
    let p=''
    for(let i=0;i<50;i++){
      const x=from+(to-from)*i/49
      const h=(1-Math.sin(x/1400*Math.PI)*.85)*(.24+random(i+6)*.64)
      p+=' <use href="#vc-tree" transform="translate('+x+' '+(450-random(i)*42)+') scale('+h+')"/>'
    }
    return p
  }
  const stars=Array.from({length:120},(_,i)=>'<circle cx="'+random(i+5)*1280+'" cy="'+random(i+203)*500+'" r="'+(.45+random(i+90)*1.9)+'"/>').join('')
  return `<div class="world" aria-hidden="true"><div class="sun"></div>
  <svg class="air" viewBox="0 0 1280 800" preserveAspectRatio="none">
   <g fill="#fff6cd" class="stars">${stars}</g>
   <g fill="none" stroke="var(--pine)" stroke-width="1.9" opacity=".64" stroke-linecap="round"><path d="M122 213q11-6 20 4 3-11 15-12M151 236q9-3 14 4 3-9 12-10M92 239q7-2 10 3 2-6 9-7"/></g>
   <path d="M0 333 Q25 320 51 323 Q84 292 130 313 Q175 309 210 327 L0 347Z M1280 300Q1254 282 1212 292Q1172 274 1134 299L1280 316Z" fill="var(--sun)" opacity=".45"/></svg>
  <svg class="terrain" viewBox="0 0 1400 660" preserveAspectRatio="none">
    <path fill="currentColor" opacity=".25" d="M0 55 L126 141 209 71 227 80 295 29 443 187 719 25 916 214 1144 92 1193 130 1278 46 1400 135 V320H0Z"/>
    <path fill="currentColor" opacity=".36" d="M0 163 Q60 140 118 203L162 213 248 171 481 236 806 263 989 201 1133 229 1292 150 1336 169 1400 135V284H0Z"/>
    <path fill="currentColor" opacity=".55" d="M0 204 Q106 211 210 274 L370 296H0Z M1400 186 Q1210 276 1020 295H1400Z"/>
    <path fill="var(--water)" d="M0 295H1400V660H0Z" opacity=".78"/>
    <g fill="none" stroke="var(--sun)" stroke-width="2" stroke-linecap="round" opacity=".53">${Array.from({length:48},(_,i)=>'<path d="M'+random(i+55)*1390+' '+(300+random(i)*165)+'h'+(12+random(i+5)*84)+'"/>').join('')}</g>
  </svg>
  <svg class="trees" viewBox="0 0 1400 440" preserveAspectRatio="none">
    <defs><path id="vc-tree" d="M0 -365L-33 -262 -18 -268 -57 -174 -34 -182 -78 -83 -49 -99 -89 -20 89 -20 49 -99 78 -83 34 -182 57 -174 18 -268 33 -262Z"/></defs>
    <g fill="currentColor">${row(-20,345)}${row(1060,1420)}<path d="M0 321Q121 313 369 431H0Z M1400 315Q1264 323 1010 440H1400Z"/></g>
  </svg><div class="ground"></div></div>`
}

export function photo(source,id,theme,earned){
  const c=document.createElement('canvas'),w=c.width=1450,h=c.height=1160,ctx=c.getContext('2d')
  ctx.fillStyle='#fffbed';ctx.fillRect(0,0,w,h)
  const gradient=ctx.createLinearGradient(0,20,0,990)
  const palette=[['#d4ebeb','#ffedc7','#8ab7ad'],['#819db2','#ffd6a1','#c78d82'],['#17253d','#586f9c','#1a3746']][theme]
  palette.forEach((color,i)=>gradient.addColorStop(i*.5,color))
  ctx.fillStyle=gradient;ctx.fillRect(36,36,w-72,h-198)
  ctx.fillStyle='#fff7d280';ctx.beginPath();ctx.arc(1160,189,92,0,Math.PI*2);ctx.fill()
  ctx.save();ctx.beginPath();ctx.rect(36,36,w-72,h-198);ctx.clip()
  for(let i=0;i<3;i++){
    ctx.fillStyle=['#566e8424','#2b6b693a','#20525560'][i]
    ctx.beginPath();ctx.moveTo(0,1080)
    for(let x=0;x<=1510;x+=58)ctx.lineTo(x,340+i*245+Math.sin(x/110+i)*78+Math.sin(x/51)*28)
    ctx.lineTo(1520,1110);ctx.fill()
  }
  const d=Math.max(1378/source.width,952/source.height)
  // Keep the near floor visible even on a portrait screen.
  const k=Math.min(d,Math.min(1640/source.width,2130/source.height))
  ctx.drawImage(source,(w-source.width*k)*.5,518-source.height*k*.5,source.width*k,source.height*k)
  ctx.restore()
  ctx.fillStyle='#264c46';ctx.font='bold 49px sans-serif';ctx.fillText(places[id].name,56,1075)
  ctx.font='600 23px sans-serif';ctx.fillText('VENTURO CITY    /    MINI',58,1118)
  ctx.textAlign='center'
  ids.forEach((key,i)=>{
    const p=places[key],won=earned&(1<<i)
    ctx.save();ctx.translate(1100+i*120,1079);ctx.rotate(-.16)
    ctx.fillStyle=ctx.strokeStyle=won?p.tone:'#bbb6a3'
    ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,48,0,Math.PI*2);ctx.stroke()
    if(won){ctx.beginPath();ctx.arc(0,0,42,0,Math.PI*2);ctx.stroke()}
    ctx.font='bold 23px sans-serif';ctx.fillText(won?p.stamp:'·',0,8);ctx.restore()
  })
  return c.toDataURL('image/png')
}
