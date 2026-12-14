// Bundle locally from the workspace copy of Three.js (MIT, see THREE-LICENSE.txt).
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

import {makeHabitat} from './atlas-habitat.mjs'
const V=T.Vector3
// A queued animation frame can predate select() or resume(). Three.js
// treats negative time at the start of a LoopOnce clip as its reverse end.
export function frameSeconds(now,last){
 return T.MathUtils.clamp((now-last)/1000,0,.08)
}
// Keep author/menu order intact. Only group a genuine flight sequence
// when this specimen has departure, sustained flight and landing clips.
export function playbackOrder(items,key=item=>item.key,sourceOrder=[]){
 const phases=['wing_open','takeoff','fly','flight','cruise_flight','fast_flight','glide','land','fold']
 const names=items.map(key)
 // A complete flight in the export may include other aerial behaviours.
 // Keep its recorded sequence without reordering the menu or omitting a clip.
 const lift=sourceOrder.indexOf('takeoff'),fly=sourceOrder.indexOf('fly'),down=sourceOrder.indexOf('land')
 if(lift>=0 && fly>lift && down>fly && sourceOrder.length===names.length &&
    new Set(sourceOrder).size===names.length && sourceOrder.every(k=>names.includes(k))){
  return sourceOrder.map(k=>items[names.indexOf(k)])
 }
 const chain=phases.filter(k=>names.includes(k))
 if(!chain.includes('takeoff')||!chain.includes('land')||!chain.some(k=>['fly','flight','cruise_flight','fast_flight'].includes(k)))return [...items]
 const start=names.findIndex(k=>chain.includes(k))
 const rest=items.filter(item=>!chain.includes(key(item)))
 rest.splice(start,0,...chain.map(k=>items[names.indexOf(k)]))
 return rest
}
// Overlap the outgoing stride with the incoming one. Advance both clocks;
// native mixer interpolation handles rotations, joint offsets and morph targets.
export function motionBridge(mixer,clips,tracks){
 let active=null,tail=null,next=-1,elapsed=0,span=0,alpha=1
 const outgoing=new V(),incoming=new V(),travel=new V(),prior=new V(),base=new V()
 let width=1
 function shot(a){return tracks[a.getClip().name]}
 function target(a,to){
  const points=shot(a).targets
  const u=T.MathUtils.clamp(a.time/a.getClip().duration,0,1)*(points.length-1)
  const i=Math.floor(u)
  return to.fromArray(points[i]).lerp(prior.fromArray(points[Math.min(i+1,points.length-1)]),u-i).negate()
 }
 function overlap(){
  if(!active||!clips[next]||active.getClip()===clips[next])return 0
  return Math.min(.42,active.getClip().duration*.22,clips[next].duration*.16)
 }
 function weights(t){
  active.setEffectiveWeight(t)
  tail?.setEffectiveWeight(1-t)
 }
 function cancel(){
  if(tail)tail.stop()
  tail=null;alpha=1;elapsed=span=0
  active?.setEffectiveWeight(1)
 }
 function select(index,once,upcoming,automatic=false){
  const duration=automatic?overlap():0
  if(duration>0&&!tail&&next===index){
   tail=active;span=duration;elapsed=alpha=0
  }else{
   cancel();mixer.stopAllAction();base.set(0,0,0);travel.set(0,0,0)
  }
  active=mixer.clipAction(clips[index]).reset()
  active.setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
  active.clampWhenFinished=once
  next=once?upcoming:-1
  active.play()
  if(tail){
   // Retain accumulated ground motion across root-relative clips.
   base.copy(travel).sub(target(active,incoming).divideScalar(shot(active).width))
  }
  weights(alpha);mixer.update(0)
  return active
 }
 function step(dt){
  if(tail){
   elapsed+=dt
   alpha=T.MathUtils.smoothstep(elapsed,0,span)
   weights(alpha)
  }
  mixer.update(dt)
  if(tail&&elapsed>=span)cancel()
  return !tail&&active.getClip().duration-active.time<=overlap()+1e-7
 }
 function place(pos,solo=false){
  target(active,incoming)
  pos.copy(incoming)
  width=shot(active).width
  if(tail&&!solo){
   pos.lerp(target(tail,outgoing),1-alpha)
   width=T.MathUtils.lerp(shot(tail).width,width,alpha)
  }
  if(!solo)travel.copy(incoming).divideScalar(shot(active).width).add(base)
  return width
 }
 function sample(fn){
  const time=active.time
  try{
   weights(1);mixer.update(0)
   fn(t=>{active.time=t===null?time:active.getClip().duration*t;mixer.update(0)})
  }finally{
   active.time=time;weights(alpha);mixer.update(0)
  }
 }
 return {select,step,place,sample,cancel,travel}
}
function release(root){
 if(!root)return
 const textures=new Set()
 root.traverse(o=>{
  o.geometry?.dispose();o.skeleton?.dispose()
  for(const m of [o.material].flat())if(m){
   for(const x of Object.values(m))if(x?.isTexture)textures.add(x)
   m.dispose()
  }
 })
 textures.forEach(t=>{t.dispose();t.source?.data?.close?.()})
 root.removeFromParent()
}
export function createViewer(host,changed,lost,tracks,advance,world=null){
 let habitat=null,inScene=!!world?.enabled,animal=""
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
 let scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,200)
 const canvas=renderer.domElement
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost()})
 host.append(canvas)
 const env=new RoomEnvironment(),pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(env,.04).texture;scene.environmentIntensity=.51
 env.dispose();pm.dispose()
 const key=new T.DirectionalLight(0xfff8ea,1.75),rim=new T.DirectionalLight(0xc8e8ff,.85)
 key.position.set(-3,5,5);rim.position.set(3,2,-4)
 scene.add(key,rim,new T.HemisphereLight(0xfffdf8,0xe5e7dc,.83))
 const orbit=new OrbitControls(cam,canvas)
 orbit.enableDamping=true;orbit.dampingFactor=.14;orbit.enablePan=false
 orbit.minZoom=.37;orbit.maxZoom=7;orbit.zoomSpeed=.82
 const loader=new GLTFLoader()
 let root=null,mixer=null,clips=[],current=0,action=null,playing=false,once=false
 let bridge=null,advancing=false
 let stamp=0,last=0,tickId=0,dirty=true,rest=new V(),sizeX=1,sizeY=1,dist=1,signal=null
 function place(solo=false){
  if(!root||!action)return
  const width=bridge.place(root.position,solo)
  if(!solo&&width!==sizeX){
   sizeX=width;sizeY=width*.82
   project(host.clientWidth,host.clientHeight)
  }
  root.updateMatrixWorld(true)
 }
 function state(){
  place()
  changed({playing,once,current,position:action?.time||0,duration:clips[current]?.duration||0})
 }
 function wake(){if(!tickId&&root&&!document.hidden)tickId=requestAnimationFrame(tick)}
 function tick(now){
  tickId=0
  if(!root||document.hidden)return
  const dt=frameSeconds(now,last);last=Math.max(last,now)
  if(playing&&action){
   const due=bridge.step(dt)
   state()
   if(once&&due){
    advancing=true
    try{advance()}finally{advancing=false}
   }
   dirty=true
  }
  const moving=orbit.update()
  if(dirty||moving){draw();dirty=false}
  if(playing||moving)wake()
 }
 function disableScene(){
  inScene=false
  try{habitat?.dispose()}catch{}
  habitat=null;scene.background=null;key.castShadow=false;renderer.shadowMap.enabled=false
  world?.unavailable()
 }
 function draw(){
  if(inScene&&action){
   try{habitat?.update(action.time/clips[current].duration,bridge.travel);renderer.render(scene,cam);return}
   catch{disableScene()}
  }
  renderer.render(scene,cam)
 }
 function repaint(){dirty=true;wake()}
 orbit.addEventListener('change',repaint)
 const visible=()=>{last=performance.now();wake()};document.addEventListener('visibilitychange',visible)
 function project(w,h){
  if(!w||!h)return
  const landscape=h<=430&&host.closest('.large')&&w>h
  const top=world?(landscape?42:52):0,bottom=world?(landscape?61:w<540?119:126):0
  const usable=Math.max(h*.43,h-top-bottom)
  const cy=(top+usable*.5)/h
  const height=Math.max(sizeX*h/w,sizeY*h/usable)*(world?1.075:1.04)
  cam.left=-(cam.right=height*w/h/2);cam.top=height*cy;cam.bottom=cam.top-height
  cam.updateProjectionMatrix()
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight
  if(!w||!h)return
  project(w,h)
  if(inScene)try{habitat?.background(w,h)}catch{disableScene()}
  renderer.setSize(w,h,false);repaint()
 }
 const observer=new ResizeObserver(resize);observer.observe(host)
 function reset(){
  orbit.reset();cam.position.copy(rest);cam.zoom=1
  orbit.update();resize()
 }
 function measure(){
  const dir=new V(...tracks[clips[0].name].direction).normalize()
  dist=Math.max(...Object.values(tracks).map(t=>t.width))
  if(!Number.isFinite(dist)||dist<1e-8)throw Error('Invalid shot extent')
  orbit.target.set(0,0,0)
  rest.copy(dir).multiplyScalar(4*dist)
  cam.near=.001*dist;cam.far=100*dist;cam.position.copy(rest)
  orbit.update();orbit.saveState();reset()
 }
 function clear(){
  stamp++;signal?.abort();signal=null;playing=false;once=false;current=0
  if(tickId)cancelAnimationFrame(tickId);tickId=0
  mixer?.stopAllAction();if(root)mixer?.uncacheRoot(root)
  habitat?.dispose();habitat=null;release(root);root=mixer=action=bridge=null;clips=[]
  renderer.clear();renderer.renderLists.dispose();canvas.hidden=true
 }
 function locateProps(){
  if(!inScene||!action||!world)return
  try{
  if(!habitat){
   habitat=makeHabitat({scene,root,renderer,sun:key,cam,id:animal,group:world.group,program:world.slots,release,repaint,interact:world.interact})
   habitat.switchTo(true,host.clientWidth,host.clientHeight)
  }
  const clip=clips[current]
  bridge.sample(pose=>{
   place(true)
   habitat.setTrack(clip.name,tracks[clip.name].width,t=>{pose(t);place(true)})
  })
  }catch{disableScene()}finally{place()}
 }
 function environment(on){
  if(!world||on===inScene)return
  inScene=on
  try{habitat?.switchTo(on,host.clientWidth,host.clientHeight);locateProps()}catch{disableScene()}
  last=performance.now();repaint()
 }
 function select(index,autoplay=true,one=false,upcoming=-1){
  if(!clips[index])return
  current=index;playing=autoplay;once=one
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  action=bridge.select(index,one,reduced?-1:upcoming,advancing&&!reduced)
  place();locateProps()
  last=performance.now()
  state();repaint()
 }
 async function load(url,id,progress){
  clear()
  const own=stamp;signal=new AbortController()
  const res=await fetch(url,{signal:signal.signal})
  if(!res.ok)throw Error('模型文件暂不可用')
  const buf=await res.arrayBuffer()
  if(own!==stamp)return null
  progress('正在解析三维模型')
  // All service artifacts are self-contained GLBs. Never fetch remote texture URIs.
  const header=new DataView(buf)
  if(header.getUint32(0,true)!==0x46546c67)throw Error('格式错误')
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,header.getUint32(12,true))))
  if([...(json.images||[]),...(json.buffers||[])].some(im=>im.uri&&!im.uri.startsWith('data:')))throw Error('存在外部资源')
  const result=await loader.parseAsync(buf,'')
  if(own!==stamp){release(result.scene);return null}
  root=result.scene;clips=result.animations
  if(!clips.length||clips.length!==Object.keys(tracks).length||clips.some(c=>!tracks[c.name]||c.duration<=0))throw Error('Animation mismatch')
  root.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
  scene.add(root);mixer=new T.AnimationMixer(root)
  bridge=motionBridge(mixer,clips,tracks)
  animal=id
  if(clips.length)select(0,false)
  measure()
  draw();canvas.hidden=false
  return clips.map((c,i)=>({name:c.name||'动作 '+(i+1),duration:c.duration}))
 }
 function zoom(amount){
  if(!root)return
  cam.zoom=T.MathUtils.clamp(cam.zoom*amount,orbit.minZoom,orbit.maxZoom)
  cam.updateProjectionMatrix();repaint()
 }
 function toggle(){
  if(!action)return
  if(!once&&action.time>=clips[current].duration)action.time=0
  playing=!playing;last=performance.now();state();repaint()
 }
 function seek(v){
  if(!action)return
  playing=false
  bridge.cancel()
  action.paused=false
  action.time=Math.min(clips[current].duration-1e-6,v*clips[current].duration)
  mixer.update(0);state();repaint()
 }
 host.addEventListener('keydown',e=>{
  if(!root)return
  const s=new T.Spherical().setFromVector3(cam.position.clone().sub(orbit.target))
  switch(e.key){
   case 'ArrowLeft':s.theta-=.12;break
   case 'ArrowRight':s.theta+=.12;break
   case 'ArrowUp':s.phi-=.12;break
   case 'ArrowDown':s.phi+=.12;break
   case 'Home':reset();e.preventDefault();return
   case ' ':toggle();e.preventDefault();return
   case '+':case '=':zoom(1.2);return
   case '-':zoom(1/1.2);return
   default:return
  }
  e.preventDefault();s.phi=T.MathUtils.clamp(s.phi,.01,Math.PI-.01)
  cam.position.setFromSpherical(s).add(orbit.target);orbit.update()
 })
 function dispose(){clear();observer.disconnect();document.removeEventListener("visibilitychange",visible);orbit.dispose();scene.environment?.dispose();renderer.dispose();canvas.remove()}
 return {dispose,clear,load,select,environment,toggle,seek,reset,zoom,test:()=>select(current,true,true)}
}
