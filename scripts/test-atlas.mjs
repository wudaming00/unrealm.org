import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync,readdirSync} from 'node:fs'
import {generateKeyPairSync,randomBytes} from 'node:crypto'
import {pack} from './stage-atlas.mjs'
const mod=await build({entryPoints:['worker/atlas.ts'],bundle:true,format:'esm',write:false,platform:'node'})
const {openAtlas}=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'))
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
const {habitat,diet,makeFood}=await import('./atlas-habitat.mjs')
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
for(const [key,mode,meal] of [
 ['Aardvark','plains','termites'],
 ['Antelope_Nyala','woods','shrub'],
 ['Antelope_Sable','plains','grass'],
 ['Antelope_Springbok','plains','shrub'],
 ['Babirusa_NorthSulawesi','woods','fruit'],
 ['Bannerfish_Schooling','reef','plankton']
]){
 assert.equal(habitat(key,mode==='reef'?'Fish':'Mammal'),mode,key+' habitat')
 assert.equal(diet(key,mode),meal,key+' diet')
 const prop=makeFood(meal),bounds=new Box3().setFromObject(prop,true)
 assert.ok(!bounds.isEmpty(),key+' missing food')
 if(meal==='plankton')assert.ok(bounds.max.y>0&&bounds.min.y<0,key+' drifting plankton')
 else if(meal==='fruit')assert.ok(bounds.min.y<0&&bounds.max.y>.08,key+' fruit centre and leaf')
 else assert.ok(bounds.max.y>.04&&Math.abs(bounds.min.y)<.01,key+' grounded food')
 if(meal==='termites')assert.ok(prop.userData.workers.children.length>0)
 prop.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
}
const examples={Elephant_Indian:'plains',Penguin_African:'coast',Wolf_Grey:'woods',Flamingo_Greater:'marsh',Insect_GiantMalaysianLeaf:'canopy',Centipede_AmazonianGiant:'litter',Shark_GreatHammerhead:'sea',Anemonefish_Clown:'reef'}
for(const row of species)if(examples[row.key])assert.equal(habitat(row.key,row.group),examples[row.key])
let count=0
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
console.log('Authenticated decryption, tamper rejection and bilingual playback menus verified for',species.length,'species and',count,'actions')
