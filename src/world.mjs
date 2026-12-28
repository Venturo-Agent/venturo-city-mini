// A location is a collection of three objects. Each bit in mask represents one object.
export const places = {
  lodge: {
    name:'山窗旅舍', title:'Pine Lodge', time:'午後', icon:'home', tone:'#336f67',
    quest:'尋找紙飛機', reward:'窗邊的摩天輪', stamp:'松林',
    labels:['松針來信','留給你的茶','雲上的家'],
    notes:['信封裡夾著兩根松針，一根歸你，一根留給晚到的朋友。','窗邊多放了一隻杯子。等霧散了，一起去看湖吧。','從摩天輪最高處望下去，旅舍只剩下一點橘色的光。'],
    end:'三封信把摩天輪帶回湖邊。去角落咖啡，把午後留給朋友。'
  },
  cafe: {
    name:'角落咖啡', title:'Corner Café', time:'黃昏', icon:'cup', tone:'#a55435',
    quest:'準備下午茶', reward:'兩人份的下午茶', stamp:'肉桂',
    labels:['研磨咖啡豆','烤肉桂捲','留一張桌子'],
    notes:['磨好的豆子像烤榛果，還帶著一點蜜香。','最後一道糖霜剛淋好，沿著肉桂捲的紋路慢慢融化。','把桌子挪到窗邊。這裡可以看見整座小鎮的屋頂。'],
    end:'桌上多了一份下午茶。帶上肉桂捲，去漫途書房看一本書吧。'
  },
  library: {
    name:'漫途書房', title:'Book Studio', time:'入夜', icon:'book', tone:'#5d5478',
    quest:'尋找散落的書頁', reward:'會發光的旅行書', stamp:'月光',
    labels:['第一頁・出發','第二頁・相遇','第三頁・回家'],
    notes:['她的行李只有一件外套、一張地圖和一張空白的明信片。','第二天，一隻小狗跟著她走過木橋，從此多了一雙腳印。','她把門前的燈留著。誰也不知道，下一位旅人會在幾點到。'],
    end:'把三頁裝訂好，書脊上出現一顆星星。帶回旅舍讀給旅伴聽吧。'
  }
}
export const ids=Object.keys(places)
export const colors = ['#267b72','#c65339','#5a5991','#d38b24','#2972a4','#994c71']
export const animals=['小柴','白狐','花貓']
export const outfits=['松石綠','山茶紅','暮光紫','蜂蜜黃','湖水藍','野莓粉']
export const count=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1)
export const nextRoom=id=>ids[(ids.indexOf(id)+1)%ids.length]
export const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
export const bound=(x,z)=>({x:clamp(x,-2.25,2.25),z:clamp(z,-1.02,2.35)})
const integer=(x,max,fallback=0)=>Number.isInteger(x)&&x>=0&&x<=max?x:fallback
export function profile(input) {
  const s=input??{}
  return {
    room:ids.includes(s.room)?s.room:'lodge',
    palette:integer(s.palette,colors.length-1),
    pet:integer(s.pet,animals.length-1),
    theme:integer(s.theme,2),
    masks:Object.fromEntries(ids.map(k=>[k,integer(s.masks?.[k],7)])),
    earned:integer(s.earned,7),
    quiet:s.quiet===true
  }
}
const saveKey='venturo-mini-v1'
export function readProfile(){
  try{return profile(JSON.parse(localStorage.getItem(saveKey)))}catch{return profile()}
}
export function writeProfile(s){
  try{localStorage.setItem(saveKey,JSON.stringify(profile(s)));return true}catch{return false}
}
export function stamp(s,id) {
  if(s.masks[id]===7)s.earned|=1<<ids.indexOf(id)
}
export function collect(s,id,item) {
  if(!ids.includes(id)||!Number.isInteger(item)||item<0||item>2)return false
  const before=s.masks[id]
  s.masks[id]|=1<<item
  stamp(s,id)
  return before!==s.masks[id]
}
export function safePose(x) {
  if(!x||!Number.isFinite(x.x)||!Number.isFinite(x.z))return null
  return {...bound(x.x,x.z),palette:integer(x.palette,colors.length-1),wave:integer(x.wave,1e14)}
}
