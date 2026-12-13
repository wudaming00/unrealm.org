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
await ask(member,'manage',null,403)
await ask(member,'suggest',add,201)
await ask(member,'suggest',add,409)
await ask(member,'suggest',{kind:'revise',subject:'Equus quagga',note:'Check the hoof angle again.'},201)
await ask(member,'suggest',{...add,subject:'Lynx'},201)
assert.deepEqual((await ask(member,'me')).badges,[true,false,false,false])
const queue=await ask(reviewer,'manage')
assert.equal(queue.items.length,3)
for(const {id} of queue.items){
 const change={id,action:'accepted',decision:'Good suggestion'}
 await ask(member,'moderate',change,403)
 await ask(reviewer,'moderate',change)
 await ask(reviewer,'moderate',change,409)
}
const me=await ask(member,'me')
assert.deepEqual(me.badges,[true,true,true,false])
assert.equal(me.admin,false)
assert.equal((await ask(reviewer,'me')).items.length,0)
await ask(reviewer,'access',{action:'limited',id:me.uid})
await ask(member,'suggest',{...add,subject:'Test species'},403)
await ask(reviewer,'access',{action:'active',id:me.uid})
assert.equal(db.prepare('SELECT count(*) n FROM moderation').get().n,5)
for(let i=0;i<7;i++)await ask(member,'suggest',{...add,subject:'More '+i},201)
await ask(member,'suggest',{...add,subject:'Last'},409)
console.log('PASS anonymous, CSRF, registration, member isolation, admin authorization, duplicates, queue, badges, audit, suspension, 24h limits')


