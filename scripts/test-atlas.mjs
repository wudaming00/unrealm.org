import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync,readdirSync} from 'node:fs'
import {generateKeyPairSync,randomBytes} from 'node:crypto'
import {pack} from './stage-atlas.mjs'
const mod=await build({entryPoints:['worker/atlas.ts'],bundle:true,format:'esm',write:false,platform:'node'})
const {openAtlas,repositoryBytes,atlasResponse}=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'))
const kp=generateKeyPairSync('rsa',{modulusLength:3072})
const secret=kp.privateKey.export({format:'der',type:'pkcs8'}).toString('base64')
const pub=kp.publicKey.export({format:'der',type:'spki'})
const raw=randomBytes(16384),wrapped=pack(raw,'test',pub)
const open=(buf,slug)=>openAtlas(Uint8Array.from(buf).buffer,slug,secret)
assert.deepEqual(Buffer.from(await open(wrapped,'test')),raw)
await assert.rejects(()=>open(wrapped,'other'))
wrapped[501]^=8
await assert.rejects(()=>open(wrapped,'test'))
const read=file=>JSON.parse(readFileSync(file))
const species=read('worker/species.json'),models=read('worker/species-models.json'),actions=read('worker/species-actions.json')
const taxa=read('scripts/atlas-taxa.json')
// The network path is only used for the immutable published ciphertext.
// Exercise the same checks against a local fixture on CI.
{
 const original=globalThis.fetch
 const pins=read('scripts/atlas-pins.json')
 const files=read('worker/asset-manifest.json').files
 const entries=Object.values(models).filter(m=>files['/specimens/'+m.name+'.atlas']?.commit)
 for(const m of entries){
  const pin=pins[m.name],entry=files['/specimens/'+m.name+'.atlas']
  assert.equal(entry.commit,pin.commit)
  assert.equal(m.encryptedHash,pin.sha256)
 }
 assert.ok(entries.length>0)
 const m=entries[0],slug=m.name,entry=files['/specimens/'+slug+'.atlas']
 const file=readFileSync('public/specimens/'+slug+'.atlas')
 const readBytes=()=>repositoryBytes(slug,entry.commit,m.size,m.encryptedHash)
 let fetched=0
 try{
  globalThis.fetch=async(url,opts)=>{
   assert.equal(url,'https://raw.githubusercontent.com/wudaming00/unrealm.org/'+entry.commit+'/public/specimens/'+slug+'.atlas')
   assert.equal(opts.redirect,'manual')
   assert.equal(opts.headers,undefined)
   fetched++
   return new Response(file)
  }
  const head=await atlasResponse(new Request('https://unrealm.org/specimens/'+slug+'.glb',{method:'HEAD'}),{},slug,entry)
  assert.equal(head.status,200)
  assert.equal(fetched,0)
  assert.ok(file.equals(Buffer.from(await readBytes())))
  assert.equal(fetched,1)
  file[400]^=1
  await assert.rejects(readBytes)
  globalThis.fetch=async()=>new Response(file.subarray(0,530))
  await assert.rejects(readBytes)
  globalThis.fetch=async()=>new Response(null,{status:302})
  await assert.rejects(readBytes)
  assert.equal((await atlasResponse(new Request('https://unrealm.org/'),{ATLAS_UNWRAP_V1:'unused'},slug,entry)).status,503)
 }finally{globalThis.fetch=original}
}
assert.deepEqual(Object.keys(taxa).sort(),species.map(s=>s.key).sort())
const actualSpecies=new Set(Object.values(taxa).map(t=>t.species)).size
assert.equal(taxa.Bear_Grizzly.rank,'subspecies')
assert.equal(taxa.Bear_Grizzly.species,taxa.Bear_EurasianBrown.name)
assert.notEqual(taxa.Bear_Grizzly.id,taxa.Bear_EurasianBrown.id)
for(const row of species){
 const tx=taxa[row.key]
 assert.deepEqual(Object.keys(tx).sort(),['id','name','rank','species'])
 assert.match(tx.id,/^[A-Z0-9]+$/)
 assert.ok(tx.rank==='species'||tx.rank==='subspecies')
 if(tx.rank==='species')assert.equal(tx.name,tx.species)
}
if(taxa.Bison_European){
 assert.equal(species.find(r=>r.key==='Bison_European').latin,'Bison bonasus')
 assert.equal(taxa.Bison_European.name,'Bos bonasus')
}
const {habitat,diet,makeFood}=await import('./atlas-habitat.mjs')
const {prepareForaging}=await import('./atlas-foraging.mjs')
const viewer=readFileSync('public/specimens/viewer.js','utf8')
for(const clip of ['willow_gnaw','fig_bite','crop_grass','alarm_slap','tail_hold','fish_strike','take_acorn','fly_switch','engulf','tear_and_chew']){
 assert.ok(viewer.includes(clip),'Missing built interaction '+clip+' — rebuild with node build.mjs')
}
const {AnimationClip,AnimationMixer,Box3,LoopOnce,Object3D}=await import('three')
const {frameSeconds}=await import('./atlas-viewer.mjs')
// A stale frame immediately after opening the model must not skip the
// first playlist item. A real forward endpoint must still fire exactly once.
{
 const mixer=new AnimationMixer(new Object3D())
 const action=mixer.clipAction(new AnimationClip('rest',.1,[]))
 action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play()
 const finished=[]
 mixer.addEventListener('finished',e=>finished.push(e.direction))
 mixer.update(frameSeconds(997,1000))
 assert.equal(action.time,0)
 assert.deepEqual(finished,[])
 mixer.update(frameSeconds(1030,1000))
 assert.equal(action.time,.03)
 assert.equal(frameSeconds(2000,1030),.08)
 mixer.update(frameSeconds(2000,1030))
 assert.deepEqual(finished,[1])
}
// Bind the transition to the actual mixer. The incoming clip starts far
// away in local coordinates but its camera follows the same weighted root.
{
 const {motionBridge,playbackOrder}=await import('./atlas-viewer.mjs')
 const toSequence=keys=>playbackOrder(keys,k=>k).join(' ')
 const ordered=['rest','nectar','drink','takeoff','fly','sprint','patrol','evade','land','court','fold']
 const menu=['rest','fly','sprint','nectar','drink','court','evade','takeoff','land','fold','patrol']
 const initial=[...menu]
 assert.deepEqual(playbackOrder(menu,k=>k,ordered),ordered)
 assert.deepEqual(menu,initial)
 for(const bad of [ordered.slice(0,-1),ordered.map(k=>k==='patrol'?'sprint':k),ordered.map(k=>k==='patrol'?'unknown':k)]){
  assert.equal(playbackOrder(menu,k=>k,bad).join(' '),toSequence(menu))
 }
 assert.equal(toSequence(['idle','fly','fast_flight','sip','takeoff','land','fold']),'idle takeoff fly fast_flight land fold sip')
 assert.equal(toSequence(['idle','walk','fly','feed','takeoff','land']),'idle walk takeoff fly land feed')
 assert.equal(toSequence(['amble','rest','wing_open','fly']),'amble rest wing_open fly')
 const {Vector3,NumberKeyframeTrack,QuaternionKeyframeTrack}=await import('three')
 const parent=new Object3D(),child=new Object3D()
 child.name='actor';parent.add(child)
 const list=[0,1,2].map(i=>new AnimationClip('move'+i,2,[
  new NumberKeyframeTrack('actor.position[x]',[0,2],[20*i,20*i+2]),
  new NumberKeyframeTrack('actor.position[y]',[0,2],[i,i]),
  new QuaternionKeyframeTrack('actor.quaternion',[0,2],[0,0,0,1,0,0,Math.SQRT1_2,Math.SQRT1_2])
 ]))
 const shots=Object.fromEntries(list.map(({name},i)=>[name,{width:2+i,targets:[[20*i,0,0],[20*i+2,0,0]]}]))
 const mixer=new AnimationMixer(parent),bridge=motionBridge(mixer,list,shots)
 const pos=new Vector3()
 let ix=0,act=bridge.select(ix,true,1),changes=0
 let lastWidth=bridge.place(pos),lastY=0
 for(let f=0;f<900;f++){
  const due=bridge.step(1/60)
  if(due){
   ix=(ix+1)%list.length
   act=bridge.select(ix,true,(ix+1)%list.length,true)
   changes++
  }
  const width=bridge.place(pos)
  assert.ok(Math.abs(child.position.x+pos.x)<1e-4,'root escaped camera')
  assert.ok(Math.abs(width-lastWidth)<.17,'camera cut')
  assert.ok(Math.abs(child.position.y-lastY)<.17,'pose cut')
  assert.ok(Math.abs(child.quaternion.length()-1)<1e-6)
  if(changes&&act.time>0&&act.time<.3){
   const time=act.time, y=child.position.y
   bridge.sample(pose=>{
    pose(.67);bridge.place(pos,true)
    assert.ok(Math.abs(child.position.y-ix)<1e-6,'previous pose in contact sample')
   })
   assert.equal(act.time,time)
   assert.ok(Math.abs(child.position.y-y)<1e-6,'pose changed during calibration')
  }
  lastWidth=width;lastY=child.position.y
 }
 assert.equal(changes,8)
 act=bridge.select(1,false,-1)
 assert.equal(child.position.y,1)
 for(let i=0;i<200;i++)assert.equal(bridge.step(.04),false)
 act=bridge.select(0,true,-1)
 assert.equal(bridge.step(1.95),false)
 assert.equal(bridge.step(.05),true)
 bridge.select(1,true,2);bridge.step(1.8);act=bridge.select(2,true,0,true)
 bridge.step(.08);bridge.cancel();act.time=1.25;mixer.update(0)
 assert.equal(child.position.y,2)
 assert.equal(bridge.place(pos),4)
 assert.equal(mixer.stats.actions.inUse,1)
}
for(const [key,mode,meal] of [
 ['Aardvark','plains','termites'],
 ['Antelope_Nyala','woods','shrub'],
 ['Antelope_Sable','plains','grass'],
 ['Antelope_Springbok','plains','shrub'],
 ['Babirusa_NorthSulawesi','woods','fruit'],
 ['Bannerfish_Schooling','reef','plankton'],
 ['Batfish_Longfin','reef','plankton'],
 ['Bear_Grizzly','woods','fruit'],
 ['Bear_Sun','woods','fruit'],
 ['Beaver_Eurasian','marsh','branch'],
 ['Binturong','canopy','fruit'],
 ['Bison_European','woods','grass'],
 ['Bittern_Eurasian','marsh','fish'], ['Boar_Wild','woods','fruit'], ['Buffalo_Cape','plains','grass']
]){
 assert.equal(habitat(key,mode==='reef'?'Fish':'Mammal'),mode,key+' habitat')
 assert.equal(diet(key,mode),meal,key+' diet')
 const prop=makeFood(meal),bounds=new Box3().setFromObject(prop,true)
 assert.ok(!bounds.isEmpty(),key+' missing food')
 if(meal==='plankton'||meal==='fish')assert.ok(bounds.max.y>0&&bounds.min.y<0,key+' swimming prey')
 else if(meal==='fruit')assert.ok(bounds.min.y<0&&bounds.max.y>.08,key+' fruit centre and leaf')
 else assert.ok(bounds.max.y>.04&&Math.abs(bounds.min.y)<.01,key+' grounded food')
 if(meal==='termites')assert.ok(prop.userData.workers.children.length>0)
 prop.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
}
const examples={Elephant_Indian:'plains',Penguin_African:'coast',Wolf_Grey:'woods',Flamingo_Greater:'marsh',Insect_GiantMalaysianLeaf:'canopy',Centipede_AmazonianGiant:'litter',Shark_GreatHammerhead:'sea',Anemonefish_Clown:'reef'}
for(const row of species)if(examples[row.key])assert.equal(habitat(row.key,row.group),examples[row.key])
let count=0
// Clip sampling must restore playback and be deterministic when seeking.
for(const [id,clips] of [
 ['Batfish_Longfin',['plankton_snap','algal_nip']],
 ['Bear_Sun',['bite_fruit','lick_honey','rake_bark','scent_rub']],
 ['Bear_Grizzly',['berry_pick','root_dig','coat_shake']],
 ['Beaver_Eurasian',['willow_gnaw','burst_swim','dive_escape','alarm_slap','mud_gather']],
 ['Binturong',['fig_bite','tail_hold','test_branch']],
 ['Bison_European',['crop_grass','paw_earth']],
 ['Bittern_Eurasian',['marsh_watch','reed_freeze','booming','fish_strike','sip_lift']],
 ['Boar_Wild',['take_acorn','root_soil']], ['Buffalo_Cape',['crop_grass','fly_switch']],
 ['Tuna_PacificBluefin',['engulf']], ['Lion_African',['tear_and_chew']], ['Penguin_African',['catch_fish']],
 ['Shark_GreatHammerhead',['gulp_and_swallow']]
]){
 const root=new Object3D()
 for(const name of ['muzzle','tongue_tip','foreclaw_L','foreclaw_R','hump','claw_frontL','neck',
  'incisor_tip','lip_contact','tail_end','left_hand','FigContact','GripAxis','PalmFL','muzzle_contact','hoof_foreL','bill_tip','snout_contact','tail_tip','lower_tip','mandible','Thorax','Mandible','jaw','lip','tongue','Jaw','skull']){
  const joint=new Object3D()
  joint.name=name;joint.position.set(-.54,.39,.01);root.add(joint)
  if(name==='bill_tip'||name==='lower_tip')joint.position.set(-.47,.024,0)
  if(name==='mandible')joint.position.set(-.33,.057,0)
  if(id==='Shark_GreatHammerhead'&&(name==='skull'||name==='mandible')){
   joint.rotation.z=Math.PI/2
   if(name==='skull')joint.position.set(-.932,0,0)
   else joint.position.set(-1.068,-.108,0)
  }
 }
 const pose=t=>{root.position.set(.31,t??-.15,.2);root.updateMatrixWorld(true)}
 pose(null)
 assert.equal(prepareForaging(id,'rest',root,pose,0),null)
 for(const clip of clips){
  const item=prepareForaging(id,clip,root,pose,0)
  assert.ok(item,id+' missing interaction '+clip)
  assert.equal(root.position.y,-.15)
  function frame(t){
   item.userData.follow(t,2)
   const bounds=new Box3().setFromObject(item,true)
   const xyz=[...bounds.min.toArray(),...bounds.max.toArray()]
   assert.ok(xyz.every(Number.isFinite),clip+' invalid bounds')
   return xyz
  }
  const touch=frame(.41)
  if(clip==='engulf'||clip==='fish_strike'||clip==='catch_fish'||clip==='gulp_and_swallow'){
   const prey=item.getObjectByName('silver-bait')
   assert.ok(prey,clip+' missing prey')
   const ref=prey.scale.clone()
   const until=clip==='gulp_and_swallow'?.29:clip==='engulf'?.40:.63
   let last=null
   for(let k=0;k<=100;k++){
    const t=k/100
    item.userData.follow(t,2)
    if(t<=until)assert.ok(prey.visible,clip+' prey lost before ingestion')
    assert.ok(ref.equals(prey.scale),clip+' whole prey shrinking on approach')
    if(last)assert.ok(last.distanceTo(prey.position)<.12,clip+' jumped')
    last=prey.position.clone()
   }
   assert.ok(!prey.visible,clip+' missed swallow')
   frame(.41)
  }
  if(clip!=='coat_shake'){
   frame(.9)
   if(clip==='alarm_slap'||clip==='paw_earth'||clip==='root_soil'){
    const spray=item.children.find(o=>o.isInstancedMesh)
    frame(clip==='alarm_slap'?.46:.40)
    assert.ok(spray.count>0)
    for(const v of spray.instanceMatrix.array)assert.ok(Number.isFinite(v))
   }
  }
  assert.deepEqual(frame(.41),touch)
  // Changing the camera target must not move a planted object on the set.
  root.position.x+=.4
  assert.ok(Math.abs(frame(.41)[0]-touch[0]-.2)<1e-6,clip+' drifting anchor')
  root.position.x-=.4
  item.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
 }
}
for (const {key,slug,photoOnly} of species){
 if(photoOnly){
  const slots=['rest','locomotion','fast','food','water','attack','evade','special']
  const order=actions[key].map(item=>slots.indexOf(item.slot))
  assert.deepEqual([...new Set(order)],slots.map((_,i)=>i),slug+' missing behaviour or first play order')
  assert.deepEqual(order,[...order].sort((a,b)=>a-b),slug+' playlist sequence')
 }
 const bytes=readFileSync('public/specimens/'+slug+'.atlas')
 assert.equal(bytes.length,models[key].size+416)
 assert.equal(bytes.toString('ascii',0,4),'URA1')
 const paths=read('public/specimens/'+slug+'.motion.json')
 assert.deepEqual(Object.keys(paths).sort(),actions[key].map(a=>a.key).sort())
 for(const p of Object.values(paths))assert.ok(p.targets.length>1&&Number.isFinite(p.width)&&p.width>0)
 for(const prefix of ['','zh/']){
  const page=readFileSync('public/'+prefix+'species/'+slug+'/index.html','utf8')
  assert.ok(page.includes('col:317005:'+taxa[key].id+'</code>')&&page.includes(taxa[key].name+'</i>'))
  const original=species.find(row=>row.key===key).latin
  if(original!==taxa[key].name){
   assert.ok(page.includes((prefix?'原登记名':'Original listing')+' <i lang="la">'+original+'</i>'))
   const tile=page.split('data-key="'+key+'"')[1].split('>')[0]
   assert.ok(tile.includes(original)&&tile.includes(taxa[key].name))
  }
  assert.ok(page.includes(actualSpecies+(prefix?' 种':' species')+' · '+species.length+(prefix?' 个模型':' models')))
  assert.ok(page.includes('id="motion"')&&page.includes('value="*"'))
  const photoText=prefix?'未与同机位录像逐帧匹配':'without a matching video'
  const motionText=prefix?'部分动作用实拍录像匹配':'Some movements are matched to footage'
  assert.equal(page.includes(photoText),!!photoOnly,slug+' photo reference mismatch')
  if(key==='Penguin_African')assert.ok(page.includes('20130924_African_penguins_walking.webm')&&page.includes('Stony Point'))
  assert.ok(page.includes('class="skip-model" href="#model"'))
  assert.equal(page.includes(motionText),!photoOnly,slug+' video reference mismatch')
  assert.match(page,/<p class="biology">[^<]{8,}<\/p>/,slug+' missing species information')
  const playlist=page.match(/<select id="motion"[^>]*>([\s\S]*?)<\/select>/)[1]
  assert.equal((page.match(/class="animal-tile"/g)||[]).length,species.length)
  assert.ok(page.includes('id="groups"')&&page.includes('id="before"')&&page.includes('id="after"'))
  assert.equal((page.match(/data-track="/g)||[]).length,actions[key].length+1)
  for(const id of ['nature','plain','offer','water']){
   assert.equal(page.split('id="'+id+'"').length,2,slug+' missing or repeated habitat action '+id)
  }
  const interactions=[...playlist.matchAll(/<option value="([a-z0-9_]+)" data-slot="([a-z]+)"/g)]
  assert.equal(interactions.length,actions[key].length)
  for(const slot of ['food','water'])assert.equal(interactions.filter(m=>m[2]===slot).length,1,slug+' interaction '+slot)
  const playOrder=[...playlist.matchAll(/<option value="([a-z0-9_]+)"/g)].map(m=>m[1])
  assert.deepEqual(playOrder,actions[key].map(t=>t.key),slug+' page order')
 }
 count+=actions[key].length
}
assert.ok(!readdirSync('public/specimens').some(n=>n.endsWith('.glb')))
console.log('Authenticated decryption, tamper rejection and bilingual playback menus verified for',species.length,'models,',actualSpecies,'species and',count,'actions')
