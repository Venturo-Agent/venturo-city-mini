import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildRoom } from './rooms.mjs'
import { makeGuest,makePet,makePrize } from './actors.mjs'
import { clamp, bound, colors } from './world.mjs'

// A shelf may have 300 books, but they only need a few draw calls.
// Keep moving parts and all glass separate so transparency still sorts correctly.
export function batch(root) {
  root.updateMatrixWorld(true)
  const batches=new Map()
  function scan(obj) {
    if(obj.userData.moving)return
    if(obj.isMesh&&!obj.material.transparent&&!obj.material.isMeshBasicMaterial){
      const m=obj.material
      if(!batches.has(m))batches.set(m,[])
      batches.get(m).push(obj)
    }
    for(const child of obj.children)scan(child)
  }
  scan(root)
  for(const [material,meshes] of batches){
    if(meshes.length<2)continue
    const pieces=meshes.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld))
    const joined=mergeGeometries(pieces)
    for(const piece of pieces)piece.dispose()
    if(!joined)continue
    const mesh=new T.Mesh(joined,material)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    for(const part of meshes)part.removeFromParent()
  }
}
function vignette(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const g=c.getContext('2d'),gradient=g.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#ffffffcf')
  gradient.addColorStop(.6,'#ffffff70')
  gradient.addColorStop(1,'#ffffff00')
  g.fillStyle=gradient;g.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
function disposeAll(roots) {
  const all=new Set()
  for(const root of roots)root.traverse(o=>{
    if(o.geometry)all.add(o.geometry)
    for(const m of [o.material].flat().filter(Boolean)){
      if(m.map)all.add(m.map)
      all.add(m)
    }
  })
  for(const x of all)x.dispose()
}

export function createStage(canvas, events, initial) {
  const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  gl.setClearColor(0x000000,0)
  gl.shadowMap.enabled=true
  gl.shadowMap.type=T.PCFShadowMap
  gl.shadowMap.autoUpdate=false
  gl.toneMapping=T.ACESFilmicToneMapping
  gl.toneMappingExposure=1.15
  gl.outputColorSpace=T.SRGBColorSpace
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-6,6,5,-5,.1,70)
  const key=new T.DirectionalLight(0xffebc3,2.5), ambient=new T.HemisphereLight(0xfffaf3,0xffd8ad,1.65)
  const rim=new T.DirectionalLight(0xcaf1ff,.85)
  key.position.set(3,9,5.4)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:25})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.0004;key.shadow.normalBias=.025;key.shadow.radius=2
  rim.position.set(-4,5,-3)
  const lantern=new T.PointLight(0xffcc94,.1,5,1.9)
  lantern.position.set(.15,2.9,1.55)
  scene.add(ambient,key,rim,lantern)
  const size=new T.Vector2(),ray=new T.Raycaster(),xy=new T.Vector2()
  const floor=new T.Plane(new T.Vector3(0,1,0),0)
  const soft=vignette()
  function shadow(o,w){
    const shadow=new T.Mesh(new T.PlaneGeometry(w,w*.72),new T.MeshBasicMaterial({
      map:soft,transparent:true,depthWrite:false,color:0x371d17,opacity:.63
    }))
    shadow.rotation.x=-Math.PI/2
    shadow.position.y=.01
    o.root.add(shadow)
    scene.add(o.root)
    return o
  }
  const costumes=colors, hero=shadow(makeGuest(costumes[initial.palette]),1.08)
  const pets=new Map(),guests=new Map(),rooms=new Map(),spare=[]
  let sceneObject,pet,skin,mask=0,target=null,stepTo,walkId=-1
  let clock=0,previous,tone=initial.theme,night=[0,.53,1][tone],dirty=true
  let zoom=1,yaw=.48,tilt=.515,low=initial.quiet
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const held=new Set()
  const hp=hero.root.position
  const lightDay=new T.Color(0xfff7e8),lightNight=new T.Color(0xb7bef9)
  const white=new T.Color(0xffebc3),moon=new T.Color(0xafcbff)
  const heroYaw=()=>Math.atan2(camera.position.x-hp.x,camera.position.z-hp.z)
  function pose(){
    return {x:+hp.x.toFixed(2),z:+hp.z.toFixed(2),palette:skin}
  }
  function setupPet(kind){
    if(pet)pet.root.visible=false
    if(!pets.has(kind))pets.set(kind,shadow(makePet(kind),.8))
    pet=pets.get(kind)
    pet.root.visible=true
    pet.root.position.set(hp.x+.7,.04,hp.z+.28)
    pet.root.rotation.y=.5
    dirty=true
  }
  function fit(){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1
    const compact=w<=700,squat=h<520
    const dpr=Math.min(window.devicePixelRatio||1,low?1:1.75,Math.sqrt(3400000/(w*h)))
    if(gl.getPixelRatio()!==dpr)gl.setPixelRatio(dpr)
    gl.getSize(size)
    if(size.x!==w||size.y!==h)gl.setSize(w,h,false)
    const top=squat?53:compact?123:87, bottom=squat?65:compact?125:98
    const roomW=10.4,roomH=7.82
    const px=Math.max(1,Math.min((w-(compact?8:54))/roomW,Math.max(h*.52,h-top-bottom)/roomH)*zoom)
    const off=(bottom-top)/2/px-(compact&&!squat?.14:.43)
    Object.assign(camera,{left:-w/(2*px),right:w/(2*px),top:h/(2*px)-off,bottom:-h/(2*px)-off})
    const radius=18
    const focus=new T.Vector3(0,1.38,0)
    camera.position.set(Math.sin(yaw)*Math.cos(tilt)*radius,Math.sin(tilt)*radius,Math.cos(yaw)*Math.cos(tilt)*radius)
    camera.position.add(focus)
    camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld()
    dirty=true
    if(sceneObject)markers()
  }
  const at=new T.Vector3()
  function project(x,y,z){
    at.set(x,y,z).project(camera)
    return {x:(at.x+1)*canvas.clientWidth/2,y:(1-at.y)*canvas.clientHeight/2}
  }
  function markers(){
    events.project(sceneObject.targets.map(p=>project(p.x,p.y+.12,p.z)))
  }
  function change(name,progress){
    if(sceneObject)scene.remove(sceneObject.root)
    if(!rooms.has(name)){
      const room=buildRoom(name)
      batch(room.root)
      room.prize=makePrize(name)
      room.prize.root.position.set(1.45,.04,1.9)
      room.prize.root.rotation.y=.27
      room.root.add(room.prize.root)
      rooms.set(name,room)
    }
    sceneObject=rooms.get(name)
    scene.add(sceneObject.root)
    stop()
    hp.set(-.31,.045,.86)
    pet.root.position.set(.47,.045,1.12)
    hero.root.rotation.y=.49;pet.root.rotation.y=.34
    setMask(progress)
    yaw=.48;tilt=.515;zoom=1;fit()
    clearGuests()
  }
  function setMask(value){
    mask=value
    sceneObject.prize.root.visible=value===7
    dirty=true
  }
  function color(i){
    skin=i;hero.color(costumes[i]);dirty=true
  }
  function go(x,z,id=-1){
    held.clear()
    target=bound(x,z);walkId=id
  }
  function visit(i){
    const dest=sceneObject.targets[i]
    if(dest)go(dest.tx,dest.tz,i)
  }
  function stop(){
    held.clear();target=null;walkId=-1;stepTo=null
  }
  function face(obj,x,z,dt,smooth=16){
    const delta=Math.atan2(x,z)-obj.rotation.y
    obj.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-smooth*dt))
  }
  function move(dt){
    let dist=0,arrived=false
    if(held.size){
      const dx=Number(held.has('right'))-Number(held.has('left'))
      const dz=Number(held.has('down'))-Number(held.has('up'))
      target=bound(hp.x+dx*Math.cos(yaw)+dz*Math.sin(yaw),hp.z+dz*Math.cos(yaw)-dx*Math.sin(yaw))
    }
    if(target){
      const dx=target.x-hp.x,dz=target.z-hp.z,d=Math.hypot(dx,dz)
      dist=Math.min(d,dt*3.85)
      if(d>.001){
        hp.x+=dx*dist/d;hp.z+=dz*dist/d
        face(hero.root,dx,dz,dt)
        dirty=true
      }
      if(d<=dist+.004&&!held.size){
        target=null;arrived=true
        stepTo=walkId;walkId=-1
      }
    }else face(hero.root,Math.sin(heroYaw()),Math.cos(heroYaw()),dt,8)
    hero.tick(clock,dt,Math.min(1,dist/(dt*3.4||1)))
    const pp=pet.root.position
    const diff=hp.x>1.43?-.71:.71
    const px=hp.x+diff-pp.x,pz=Math.min(2.57,hp.z+.26)-pp.z
    const gap=Math.hypot(px,pz)
    if(gap>.019){
      const k=Math.min(dt*5,dt*4.2/gap,1)
      pp.x+=px*k;pp.z+=pz*k;face(pet.root,px,pz,dt);dirty=true
    }else face(pet.root,.35,1,dt,6)
    pet.tick(clock,dt,Math.min(1,gap*2.2))
    if(arrived){
      const id=stepTo;stepTo=null
      events.pose(pose())
      if(id!==null&&id>=0)events.reach(id)
    }
    if(held.size&&dist>0)events.pose(pose(),true)
  }
  function clearGuests(){
    for(const item of guests.values()){item.o.root.visible=false;spare.push(item.o)}
    guests.clear()
  }
  function showVisitors(players){
    const seen=new Set()
    for(const p of players.slice(0,5)){
      seen.add(p.actor)
      if(!guests.has(p.actor)){
        const o=spare.pop()||shadow(makeGuest(costumes[p.palette]),1.08)
        o.root.visible=true
        o.root.position.set(p.x,.046,p.z)
        guests.set(p.actor,{o,last:p.wave,destination:p})
      }
      const entity=guests.get(p.actor)
      entity.o.color(costumes[p.palette])
      if(p.wave!==entity.last)entity.o.wave()
      entity.last=p.wave;entity.destination=p
    }
    for(const [id,entity] of guests)if(!seen.has(id)){
      entity.o.root.visible=false;spare.push(entity.o);guests.delete(id)
    }
    dirty=true
  }
  function animateGuests(dt){
    let n=0
    for(const entry of guests.values()){
      const {o,destination:p}=entry,pos=o.root.position
      const offset=Math.hypot(hp.x-p.x,hp.z-p.z)<.55?(p.x>0?-1:1)*(.67+(n%2)*.4):0
      n++
      const dx=p.x+offset-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz)
      if(d>.025){
        const factor=Math.min(1,dt*9,dt*4.5/d)
        pos.x+=dx*factor;pos.z+=dz*factor;face(o.root,dx,dz,dt);dirty=true
      }else face(o.root,.48,1,dt)
      o.tick(clock,dt,Math.min(1,d*3.2))
    }
  }
  function render(){
    if(dirty){gl.shadowMap.needsUpdate=true;dirty=false}
    gl.render(scene,camera)
  }
  function frame(ms){
    if(document.hidden||lost){previous=undefined;return}
    if(previous!==undefined&&ms-previous<(low?47:reduced?39:15))return
    const dt=previous===undefined?1/60:clamp((ms-previous)/1000,0,.082)
    previous=ms;clock+=dt
    const goal=[0,.53,1][tone]
    night=T.MathUtils.lerp(night,goal,reduced?1:Math.min(1,dt*6))
    ambient.color.lerpColors(lightDay,lightNight,night)
    key.color.lerpColors(white,moon,night)
    key.intensity=2.5-1.43*night;ambient.intensity=1.53-.51*night
    rim.intensity=.68+.2*night;lantern.intensity=.03+night*3.8
    sceneObject.tick(reduced?0:clock,night)
    if(mask===7)sceneObject.prize.tick(reduced?0:clock,dt)
    move(dt);animateGuests(dt)
    render()
  }
  const controller=new AbortController()
  const on=(el,key,fn,opts)=>el.addEventListener(key,fn,{...opts,signal:controller.signal})
  const pointers=new Map()
  let gesture=null, lost=false
  const distance=()=>{
    const [a,b]=pointers.values()
    return Math.hypot(b.x-a.x,b.y-a.y)
  }
  on(canvas,'pointerdown',e=>{
    if(e.button>0)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    gesture={x:e.clientX,y:e.clientY,yaw,tilt,zoom,pinch:pointers.size===2?distance():0,drag:pointers.size>1}
  })
  on(canvas,'pointermove',e=>{
    if(!gesture||!pointers.has(e.pointerId))return
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
    if(pointers.size===2&&gesture.pinch){
      zoom=clamp(gesture.zoom*distance()/gesture.pinch,.8,1.7);fit()
    }else if(!gesture.pinch&&Math.hypot(dx,dy)>6){
      gesture.drag=true
      yaw=clamp(gesture.yaw-dx*.004,.04,1.16)
      tilt=clamp(gesture.tilt+dy*.003,.32,1.06);fit()
    }
  })
  on(canvas,'pointercancel',e=>{pointers.delete(e.pointerId);gesture=null})
  on(canvas,'pointerup',e=>{
    pointers.delete(e.pointerId)
    const g=gesture
    if(pointers.size===0)gesture=null
    if(!g||g.drag||Math.hypot(e.clientX-g.x,e.clientY-g.y)>7)return
    const rect=canvas.getBoundingClientRect()
    xy.set(2*(e.clientX-rect.x)/rect.width-1,1-2*(e.clientY-rect.y)/rect.height)
    ray.setFromCamera(xy,camera)
    if(ray.intersectObject(hero.root,true).length){events.style();return}
    if(ray.intersectObject(pet.root,true).length){events.pet();return}
    const hit=ray.ray.intersectPlane(floor,new T.Vector3())
    if(hit&&Math.abs(hit.x)<4.2&&Math.abs(hit.z)<3.2)go(hit.x,hit.z)
  })
  on(canvas,'wheel',e=>{
    e.preventDefault();zoom=clamp(zoom*Math.exp(-.001*e.deltaY),.8,1.7);fit()
  },{passive:false})
  on(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;events.lost(true)})
  on(canvas,'webglcontextrestored',()=>{lost=false;dirty=true;fit();events.lost(false)})
  const resize=new ResizeObserver(fit)
  resize.observe(canvas)
  setupPet(initial.pet);color(initial.palette);change(initial.room,initial.masks[initial.room])
  frame(0)
  gl.setAnimationLoop(frame)
  return {
    change,stop,visit,color,pose,setMask,showVisitors,pet:setupPet,
    wave(){hero.wave()},
    theme(i){tone=i},
    quiet(v){low=v;fit()},
    resetView(){zoom=1;yaw=.48;tilt=.515;fit()},
    overhead(){tilt=tilt>.7?.515:.94;yaw=tilt>.7?.17:.48;zoom=1;fit()},
    input(direction,pressed){
      if(pressed){target=null;walkId=-1;held.add(direction)}
      else if(held.delete(direction)&&!held.size){target=null;events.pose(pose())}
    },
    snapshot(){render();return canvas},
    destroy(){
      controller.abort();resize.disconnect();gl.setAnimationLoop(null)
      disposeAll([scene,...Array.from(rooms.values(),r=>r.root)])
      gl.dispose()
    }
  }
}
