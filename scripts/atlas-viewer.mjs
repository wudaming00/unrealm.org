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
 let stamp=0,last=0,tickId=0,dirty=true,rest=new V(),sizeX=1,sizeY=1,dist=1,signal=null
 function place(){
  if(!root||!action)return
  const {targets}=tracks[clips[current].name]
  const u=T.MathUtils.clamp(action.time/clips[current].duration,0,1)*(targets.length-1)
  const i=Math.floor(u),a=targets[i],b=targets[Math.min(i+1,targets.length-1)]
  root.position.set(-a[0],-a[1],-a[2]).lerp(new V(-b[0],-b[1],-b[2]),u-i)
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
  if(playing&&action){mixer.update(dt);state();dirty=true}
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
   try{habitat?.update(action.time/clips[current].duration);renderer.render(scene,cam);return}
   catch{disableScene()}
  }
  renderer.render(scene,cam)
 }
 function repaint(){dirty=true;wake()}
 orbit.addEventListener('change',repaint)
 const visible=()=>{last=performance.now();wake()};document.addEventListener('visibilitychange',visible)
 function resize(){
  const w=host.clientWidth,h=host.clientHeight
  if(!w||!h)return
  const landscape=h<=430&&host.closest('.large')&&w>h
  const top=world?(landscape?42:52):0,bottom=world?(landscape?61:w<540?119:126):0
  const usable=Math.max(h*.43,h-top-bottom)
  const cy=(top+usable*.5)/h
  const height=Math.max(sizeX*h/w,sizeY*h/usable)*(world?1.075:1.04)
  cam.left=-(cam.right=height*w/h/2);cam.top=height*cy;cam.bottom=cam.top-height
  if(inScene)try{habitat?.background(w,h)}catch{disableScene()}
  cam.updateProjectionMatrix();renderer.setSize(w,h,false);repaint()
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
  habitat?.dispose();habitat=null;release(root);root=mixer=action=null;clips=[]
  renderer.clear();renderer.renderLists.dispose();canvas.hidden=true
 }
 function locateProps(){
  if(!inScene||!action||!world)return
  try{
  if(!habitat){
   habitat=makeHabitat({scene,root,renderer,sun:key,cam,id:animal,group:world.group,program:world.slots,release,repaint,interact:world.interact})
   habitat.switchTo(true,host.clientWidth,host.clientHeight)
  }
  const clip=clips[current],save=action.time
  habitat.setTrack(clip.name,tracks[clip.name].width,t=>{
   action.time=t===null?save:clip.duration*t;mixer.update(0);place()
  })
  }catch{disableScene()}
 }
 function environment(on){
  if(!world||on===inScene)return
  inScene=on
  try{habitat?.switchTo(on,host.clientWidth,host.clientHeight);locateProps()}catch{disableScene()}
  last=performance.now();repaint()
 }
 function select(index,autoplay=true,one=false){
  if(!clips[index])return
  mixer.stopAllAction();current=index;playing=autoplay;once=one
  action=mixer.clipAction(clips[index]);action.reset()
  const width=tracks[clips[index].name].width
  sizeX=width;sizeY=width*0.82
  resize()
  action.setLoop(one?T.LoopOnce:T.LoopRepeat,one?1:Infinity);action.clampWhenFinished=one
  action.play();mixer.update(0);place();locateProps();last=performance.now()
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
  mixer.addEventListener('finished',()=>{
   const ended=action
   queueMicrotask(()=>{if(own===stamp&&once&&ended===action)advance() })
  })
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
