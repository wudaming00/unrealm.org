// Pure local test. Emulates Sites request identity and D1 using an in-memory SQLite.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
const mod=await build({entryPoints:['worker/community.ts'],bundle:true,format:'esm',write:false,platform:'node'})
const {community}=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'))
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_field_notes.sql','utf8'))
const env={DB:{prepare(sql){const s=db.prepare(sql);return{bind(...args){return{first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}}}},batch:ops=>ops.map(op=>op.run())},FIELD_OWNER_SHA256:createHash('sha256').update('unrealm-owner-v1/reviewer@example.invalid').digest('hex')}
const ask=async(who,path,body,status=200,origin='http://localhost')=>{
 const text=body?JSON.stringify(body):undefined
 const r=await community(new Request('http://localhost/api/field/'+path,{headers:{...(who?{'oai-authenticated-user-id':who,'oai-authenticated-user-email':who==='local-reviewer'?'reviewer@example.invalid':'visitor@example.invalid'}:{}),...(body?{'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(text)),Origin:origin}:{})},method:body?'POST':'GET',body:text}),env)
 assert.equal(r.status,status,path+' '+who)
 return r.json()
}
const member='local-member',reviewer='local-reviewer'
const add={kind:'add',subject:'White shark',note:'Add a white shark, please.'}
await ask(null,'suggest',add,401)
await ask(member,'profile',{alias:'Member'},403,'https://not-local.invalid')
await ask(member,'profile',{alias:'Member',admin:true})
await ask(reviewer,'profile',{alias:'Reviewer'})

import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {resolve} from 'node:path'
import {pack} from './stage-atlas.mjs'
const key=generateKeyPairSync('rsa',{modulusLength:3072})
const pub=key.publicKey.export({format:'der',type:'spki'})
const source=readFileSync('worker/production.ts','utf8').replace(/const (wrappingKey|machinePublic)='[^']+'/g,(_,k)=>'const '+k+"='"+pub.toString('base64')+"'")
const js=await build({stdin:{contents:source,resolveDir:resolve('worker'),loader:'ts'},bundle:true,format:'esm',platform:'node',write:false})
const {production,workshop}=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'))
db.exec(readFileSync('drizzle/0001_personal_studio.sql','utf8'))
const store=new Map()
env.ATLAS_UNWRAP_V1=key.privateKey.export({format:'der',type:'pkcs8'}).toString('base64')
env.BUCKET={get:k=>store.get(k),put:(k,v)=>store.set(k,new Blob([v])),delete:k=>store.delete(k)}
env.DB.batch=ops=>{
 db.exec('BEGIN')
 try{const r=ops.map(op=>op.run());db.exec('COMMIT');return r}
 catch(err){db.exec('ROLLBACK');throw err}
}
const api=async(who,path,body,status=200,origin='http://localhost')=>{
 const payload=body&&JSON.stringify(body)
 const r=await workshop(new Request('http://localhost/api/studio/'+path,{headers:{...(who?{'oai-authenticated-user-id':who,'oai-authenticated-user-email':who===reviewer?'reviewer@example.invalid':'visitor@example.invalid'}:{}),...(body?{'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(payload)),Origin:origin}:{})},method:body?'POST':'GET',body:payload||undefined}),env)
 assert.equal(r.status,status,path+' '+who);assert.match(r.headers.get('cache-control'),/no-store/)
 if(r.headers.get('content-type').includes('gltf'))return Buffer.from(await r.arrayBuffer())
 return r.json()
}
const sha=b=>createHash('sha256').update(b).digest('hex')
async function agent(path,job={},data={},status=200,nonce=randomUUID(),bad=false){
 const bytes=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data))
 const ts=String(Date.now()),id=job.id||'',lease=job.lease||''
 const sig=sign('sha256',Buffer.from(['unrealm-jobs-v1',path,ts,nonce,id,lease,sha(bytes)].join('\n')),key.privateKey)
 if(bad)sig[0]^=1
 const r=await production(new Request('http://localhost/api/production/'+path,{method:'POST',body:bytes,headers:{'Content-Length':bytes.length,'X-Job-Nonce':nonce,'X-Job-Timestamp':ts,'X-Job-Id':id,'X-Job-Lease':lease,'X-Job-Signature':sig.toString('base64')}}),env)
 assert.equal(r.status,status,path)
 return r.json()
}
const details={stage:'juvenile',sex:'female',task:'new',reason:'reference',form:'juvenile plumage',action:'',region:'wings',view:'detail',rights:true}
const texture='iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAGklEQVR4nO3BAQ0AAADCoPdPbQ43oAAAAI8GDC0AAQOjlXQAAAAASUVORK5CYII='
const body={...add,subject:'New bird',texture,details}
const other='second'
await ask(other,'profile',{alias:'Second'})
await api(null,'mine',null,401)
await api('no-profile','mine',null,403)
await api(member,'request',body,403,'https://elsewhere.invalid')
await api(member,'request',{...body,details:{...details,rights:false}},400)
await api(member,'request',{...body,texture:'garbage'},400)
const n=randomUUID()
await agent('ping',{}, {},403,n,true)
await agent('ping',{}, {},200,n)
await agent('ping',{}, {},409,n)
const {id}=await api(member,'request',body,201)
await api(member,'request',body,409)
assert.equal(store.size,1)
assert.equal((await api(other,'mine')).items.length,0)
assert.equal((await api(member,'mine')).items[0].state,'queued')
const {job}=await agent('claim')
assert.equal(job.id,id);assert.equal(JSON.parse(job.brief).form,details.form)
assert.equal((await agent('claim')).job,null)
assert.equal((await agent('texture',job)).png,texture)
assert.notEqual(Buffer.from(await [...store.values()][0].arrayBuffer()).toString('base64'),texture)
await agent('texture',{...job,lease:randomUUID()},{},409)
await agent('renew',job)
const tracks=['idle','fly'].map(key=>({key,label:key,width:1,direction:[1,0,0],targets:[[0,0,0],[0,0,0]]}))
async function ready(item,ok){
 if(item.parent_id)tracks.push({...tracks[1],key:'added_motion_'+item.id.slice(0,8)})
 const meta=Buffer.from(JSON.stringify({id:item.id,animations:tracks.map(x=>({name:x.key,channels:[{}]})),meshes:[{}],images:[{}],buffers:[{}]}))
 const raw=Buffer.alloc(20+meta.length)
 raw.write('glTF');raw.writeUInt32LE(2,4);raw.writeUInt32LE(raw.length,8);raw.writeUInt32LE(meta.length,12);raw.write('JSON',16);meta.copy(raw,20)
 const hash=sha(raw)
 const checks={hash,source:item.source_hash,required:tracks.map(a=>a.key),review:sha('verified'),archive:sha('archive'),geometry:true,watermarked:true,encrypted:true,shape:ok,motion:true,independent:true,changed:true,reason:'Wing tips need correction.'}
 const payload=pack(raw,'private/'+item.id,pub)
 assert.equal((await agent('upload',item,payload)).hash,hash)
 await agent('commit',item,{checks:{...checks,encrypted:false},tracks},400)
 await agent('commit',item,{checks,tracks})
 await agent('commit',item,{checks,tracks},409)
 assert.deepEqual(await api(member,'model?id='+item.id),raw)
 await api(other,'model?id='+item.id,null,404)
 await api(reviewer,'tracks?id='+item.id,null,404)
 return {id:item.id,hash,allowTexture:true}
}
const app=await ready(job,false)
assert.equal((await api(member,'mine')).items[0].state,'private')
await api(other,'submit',app,409)
await api(member,'submit',{...app,allowTexture:false},409)
assert.equal((await api(member,'submit',app)).state,'declined')
assert.equal((await agent('released')).items.length,0)
await api(member,'appeal',{id,reason:'Look closer at the tip.'})
await api(member,'appeal',{id,reason:'Look closer at the tip.'},409)
assert.equal((await api(reviewer,'appeals')).items.length,1)
await api(reviewer,'model?id='+id)
const decision={id,action:'accept',reason:'Anatomical reference confirmed.'}
await api(member,'decide',decision,403)
await api(reviewer,'decide',decision)
await api(reviewer,'model?id='+id,null,404)
await api(reviewer,'decide',decision,409)
const edit={...body,kind:'revise',parent:id,details:{...details,task:'motion',action:'breeding dance'}}
await api(other,'request',edit,404)
await api(member,'request',{...edit,details:{...edit.details,action:''}},400)
await api(member,'request',edit,201)
const {job:revision}=await agent('claim')
assert.equal(revision.source_hash,app.hash)
const second=await ready(revision,true)
await api(member,'submit',{...second,hash:'a'.repeat(64)},409)
assert.equal((await api(member,'submit',second)).state,'accepted')
await api(member,'submit',second,409)
assert.deepEqual((await api(member,'mine')).stats,{n:2,species:1})
assert.equal((await agent('released')).items.length,2)
assert.equal(db.prepare('SELECT count(*) n FROM studio_events').get().n,3)
const mine=await api(member,'mine')
assert.equal(mine.items.find(x=>x.id===second.id).edition,2)
assert.equal(mine.items.find(x=>x.id===second.id).source_hash,app.hash)
assert.equal(mine.totals.built,2)
assert.equal((await api(member,'mine?page=1')).items.length,0)
await api(member,'read',{id})
const published=JSON.parse(readFileSync('worker/species.json'))[0]
await api(member,'request',{...edit,subject:published.latin,parent:null,texture:null},201)
const {job:book}=await agent('claim')
assert.equal(book.source_hash,JSON.parse(readFileSync('worker/species-models.json'))[published.key].hash)
await agent('fail',book,{reason:'Unavailable at this time.'})
console.log('Studio OK · registration, ownership, signatures, lease, texture encryption, model, versions, consent, decisions, appeals, notifications, stats, replay and library')

