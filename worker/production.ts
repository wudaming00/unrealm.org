import programs from './species-actions.json'
import species from './species.json'
import models from './species-models.json'
import {openAtlas} from './atlas'
const machinePublic='MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAqkN+4WEfOK7smtxA24kXOv0f4jGGXJETJeGJcpGklzClWuA71CNJcnzu1tZKMCzgY68WSCQEzdOAzqijigzr0aUM9ELSh742VApww/uBcyXwuLBRTcKVlzVU2tXmUEJ1iNmCFZmNOqCqOKo2/Y/jDuGQb7GavUhW1uBdjnVsxr23wQWUqjpEWf1X9ZtsNzdnmSPn73YOk0U2GZLlB4IPM0z+Qa6KrEyW5CWZ5OLueMcPArVeF56n6hnmqaI3rydT5j8cNfY5880SrFG+NLakchfTN9AI99f11taZ0kYRAmrUoO09IBK2Pvefr17xUZK1VmPfVc8uKqWPkNMTAZiY7KG5CBp4ii5KPd7z5n/3qwUckOPWOP10QQvRi/AlBLXkPRL9xeOsPsljZCmCUzuE6+eXu9i3Ss2NWae2+VhhYADl0RQXYFEnTksI1IjJk5QjwFnmoMTELR6bjEXeqmRYEp59WC01+KCmEwO9HdVOiG1VOVyeQ9fv3BpJmVjjYrH1AgMBAAE='
const dec=new TextDecoder(),enc=new TextEncoder()
const hash=async (body:Uint8Array|ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body))).map(n=>n.toString(16).padStart(2,'0')).join('')
const digest=(s:string)=>hash(enc.encode(s))
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}
const json=(v:any,status=200)=>Response.json(v,{headers,status})
const error=(name:string,status=400)=>json({error:name},status)
const token=(x:any)=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x)
const sha=(x:any)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
function text(x:any,min=2,max=500){
 if(typeof x!=='string')return ''
 const t=x.trim().normalize('NFKC')
 return t.length>=min&&t.length<=max&&!/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(t)?t:''
}
const wrappingKey='MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAyyj+7M/1Y6Cep0uwR4p3tMNS4UUaV0RW8zGvwJz23TfDTQlYHlsiBrw85j0bOfM6687g2nuZYRQLjCPBECZErm6IXyPm8lwpIvyhkjeLV5TaG1DLMLUWCEUgjf37FokR1Y5fIE078O/20KYb5zVdebzvZtatbstXkzistP0PXcyMsFYy1mChB56eE33Px8sc1xxBRG7M8ESvTNVZ/wrZIk5LdLHX8ZDKTr9eSFpP3B4P9rxqdXxZRNipAsazKBmuzYcygKNvT0cB0+kG/dtierT4oVeGhnpbrpv8mLA5VgVGgNejPVxRY4RP1jBtyiZZLMdgIamX74G2twWqjR1Ya703/pVKXZpxywPXuU4mG/ZSr86XXmPA5v5GEvuFKeTo3kCUCq1heDxUbZ8RqpQopq62/yOJo9erz4qoTJ+H3F40T6UD4QMvcYYJPbTa3vKETBQPTkuIYjPQ2nq4So5DzhTvCbiI6pXb+47UC5ZUN3i0BH9pz7q40dMBDo+AEkcVAgMBAAE='
const b64=(bytes:Uint8Array)=>{
 let s=''
 for(let n=0;n<bytes.length;n+=24576)s+=btoa(String.fromCharCode(...bytes.subarray(n,n+24576)))
 return s
}
const unb64=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
async function protectTexture(raw:Uint8Array,id:string){
 const wrapping=await crypto.subtle.importKey('spki',unb64(wrappingKey),{name:'RSA-OAEP',hash:'SHA-256'},false,['wrapKey'])
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt'])
 const wrapped=await crypto.subtle.wrapKey('raw',key,wrapping,{name:'RSA-OAEP'})
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const blob=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('atlas-v1/texture/'+id)},key,raw)
 const output=new Uint8Array(blob.byteLength+400)
 output.set(enc.encode('URA1'));output.set(new Uint8Array(wrapped),4);output.set(iv,388);output.set(new Uint8Array(blob),400)
 return output
}
function textureBytes(value:any){
 if(typeof value!=='string'||value.length>7000000)return null
 try{
  const bytes=unb64(value)
  if(bytes.length<64||bytes.length>5*1024*1024)return null
  const view=new DataView(bytes.buffer)
  if(view.getUint32(0)!==0x89504e47||view.getUint32(4)!==0x0d0a1a0a||view.getUint32(12)!==0x49484452||view.getUint32(bytes.length-8)!==0x49454e44)return null
  const w=view.getUint32(16),h=view.getUint32(20)
  if(w<32||h<32||w>4096||h>4096)return null
  return bytes
 }catch{return null}
}
const includes=(a:string[],v:unknown)=>typeof v==='string'&&a.includes(v)
function readBrief(b:any){
 const x=b.details
 if(!x||typeof x!=='object'||!includes(['adult','juvenile','hatchling','senior','unspecified'],x.stage)||
  !includes(['any','female','male'],x.sex)||!includes(['reference','colour','anatomy','behaviour','other'],x.reason)||
  !includes(['new','shape','surface','pose','motion','variant','correction'],x.task)||
  !includes(['full','head','body','limbs','wings','tail','custom'],x.region)||
  !includes(['side','front','dorsal','detail','uv'],x.view))return null
 if((b.kind==='add')!==(x.task==='new'))return null
 const action=text(x.action,1,140),form=text(x.form,1,120),regionLabel=text(x.regionLabel,1,70)
 if((['pose','motion'].includes(x.task)&&!action)||(x.task==='variant'&&!form)||(x.region==='custom'&&!regionLabel))return null
 if(b.texture&&x.rights!==true)return null
 return {stage:x.stage,sex:x.sex,form,task:x.task,reason:x.reason,action,region:x.region,regionLabel,view:x.view,rights:!!b.texture&&x.rights===true}
}
async function decode(env:any,id:string,bytes:ArrayBuffer){
 if(!env.ATLAS_UNWRAP_V1)throw Error('missing key')
 const raw=await openAtlas(bytes,'private/'+id,env.ATLAS_UNWRAP_V1)
 const v=new DataView(raw)
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==raw.byteLength)throw Error('GLB')
 const g=JSON.parse(dec.decode(new Uint8Array(raw,20,v.getUint32(12,true))))
 const names=g.animations?.map((c:any)=>c.name)
 if(!Array.isArray(names)||names.length<2||names.length>48||new Set(names).size!==names.length||
   !names.every((x:any)=>typeof x==='string'&&/^[a-z0-9_]{1,64}$/.test(x))||!g.meshes?.length||
   !g.images?.length||[...g.images,...g.buffers].some(x=>x.uri)||g.animations.some((x:any)=>!x.channels?.length))throw Error('model')
 return {raw,names,hash:await hash(raw)}
}
function trackOK(t:any,names:string[]){
 return Array.isArray(t)&&t.length===names.length&&new Set(t.map(a=>a.key)).size===names.length&&t.every(a=>
  names.includes(a.key)&&!!text(a.label,1,60)&&Number.isFinite(a.width)&&a.width>0&&
  Array.isArray(a.direction)&&a.direction.length===3&&a.direction.every(Number.isFinite)&&
  Array.isArray(a.targets)&&a.targets.length>=2&&a.targets.length<=1200&&a.targets.every((v:any)=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))
}
export async function production(req:Request,env:any){
 const path=new URL(req.url).pathname.slice('/api/production/'.length)
 const db=env.DB,bucket=env.BUCKET
 const q=(s:string,...args:any[])=>db.prepare(s).bind(...args)
 const now=Date.now(),h=req.headers
 const id=h.get('X-Job-Id')||'',lease=h.get('X-Job-Lease')||'',nonce=h.get('X-Job-Nonce')||'',ts=h.get('X-Job-Timestamp')||'',sig=h.get('X-Job-Signature')
 if(req.method!=='POST'||!token(nonce)||!sig||!/^\d{13}$/.test(ts)||Math.abs(+ts-now)>300000)return error('forbidden',403)
 const limit=path==='upload'?23001000:1200000
 if(!Number(h.get('content-length'))||Number(h.get('content-length'))>limit)return error('size',413)
 const bytes=await req.arrayBuffer()
 if(bytes.byteLength>limit)return error('size',413)
 const canonical=['unrealm-jobs-v1',path,ts,nonce,id,lease,await hash(bytes)].join('\n')
 try{
  const key=await crypto.subtle.importKey('spki',Uint8Array.from(atob(machinePublic),x=>x.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,Uint8Array.from(atob(sig),x=>x.charCodeAt(0)),enc.encode(canonical)))return error('forbidden',403)
 }catch{return error('forbidden',403)}
 if(!bucket||!db||!env.ATLAS_UNWRAP_V1)return error('unavailable',503)
 const stamp=await db.batch([q('DELETE FROM studio_nonces WHERE ts<?',now-650000),q('INSERT OR IGNORE INTO studio_nonces(nonce,ts) VALUES(?,?)',nonce,now)])
 if(!stamp[1].meta.changes)return error('stale',409)
 if(path==='ping')return json({ok:true,queue:true,storage:!!bucket})
 if(path==='claim'){
  const next=crypto.randomUUID()
  const row=await q(`UPDATE studio_orders SET state='building',updated=?,lease=?,expires=? WHERE id=(
   SELECT s.id FROM studio_orders s JOIN members m ON s.member=m.id WHERE m.status='active'
   AND (s.state='queued' OR (s.state='building' AND s.expires<?)) ORDER BY s.created LIMIT 1)
   RETURNING id,kind,subject,note,source_hash,parent_id,brief,texture_hash,lease,expires`,now,next,now+3600000,now).first()
  return json({job:row??null})
 }
 if(path==='released'){
  const body=JSON.parse(dec.decode(bytes))
  const offset=Math.max(0,Number(body.after)||0)
  return json({items:(await q('SELECT rowid AS seq,id,subject,display_hash,source_hash,accepted FROM accepted_assets WHERE rowid>? ORDER BY rowid LIMIT 50',offset).all()).results})
 }
 if(!token(id)||!token(lease))return error('invalid')
 const match="id=? AND lease=? AND state='building' AND expires>=?"
 const job=await q('SELECT id,source_hash,texture_key,texture_hash,parent_id FROM studio_orders WHERE '+match,id,lease,now).first()
 if(!job)return error('stale',409)
 const key='members/'+id+'/'+lease+'.atlas'
 if(path==='texture'){
  if(!job.texture_key)return error('missing',404)
  const obj=await bucket.get(job.texture_key)
  if(!obj)return error('missing',404)
  const raw=await openAtlas(await obj.arrayBuffer(),'texture/'+id,env.ATLAS_UNWRAP_V1)
  if(await hash(raw)!==job.texture_hash)return error('invalid',409)
  return json({png:b64(new Uint8Array(raw)),hash:job.texture_hash})
 }
 if(path==='upload'){
  const data=await decode(env,id,bytes)
  await bucket.put(key,bytes,{customMetadata:{sha:data.hash}})
  return json({ok:true,hash:data.hash})
 }
 const body=JSON.parse(dec.decode(bytes))
 let op
 if(path==='renew')op=q('UPDATE studio_orders SET updated=?,expires=? WHERE '+match,now,now+3600000,id,lease,now)
 else if(path==='fail'){
  const reason=text(body.reason,5,400);if(!reason)return error('invalid')
  op=q("UPDATE studio_orders SET state='failed',decision=?,updated=?,expires=NULL,lease=NULL,seen=0 WHERE "+match,reason,now,id,lease,now)
 }else if(path==='commit'){
  const file=await bucket.get(key)
  if(!file)return error('missing',409)
  const data=await decode(env,id,await file.arrayBuffer())
  const c=body.checks
  const spec=JSON.parse((await q('SELECT brief FROM studio_orders WHERE '+match,id,lease,now).first()).brief)
  const extra='added_'+spec.task+'_'+id.slice(0,8)
  if(['pose','motion'].includes(spec.task)&&!data.names.includes(extra))return error('invalid')
  if(job.source_hash===data.hash)return error('invalid')
  if(job.source_hash){
   let prior:string[]=[]
   if(job.parent_id){
    const parent=await q('SELECT tracks FROM studio_orders WHERE id=? AND display_hash=?',job.parent_id,job.source_hash).first()
    if(!parent)return error('invalid')
    prior=JSON.parse(parent.tracks).map((a:any)=>a.key)
   }else{
    const rec=Object.values(models).find(x=>x.hash===job.source_hash)
    if(rec)prior=(programs as any)[rec.key].map((a:any)=>a.key)
   }
   if(prior.some(n=>!data.names.includes(n)))return error('invalid')
  }
  if(!c||data.hash!==c.hash||!sha(c.archive)||job.source_hash!==(c.source??null)||!trackOK(body.tracks,data.names)||
     typeof c.changed!=='boolean'||typeof c.shape!=='boolean'||typeof c.motion!=='boolean'||c.independent!==true||c.encrypted!==true||c.watermarked!==true||c.geometry!==true||!sha(c.review)||!Array.isArray(c.required)||!c.required.length||
     !c.required.every((k:any)=>typeof k==='string')||!text(c.reason,4,400))return error('invalid')
  op=q("UPDATE studio_orders SET state='private',object_key=?,display_hash=?,checks=?,tracks=?,updated=?,seen=0,expires=NULL,lease=NULL WHERE "+match,
    key,data.hash,JSON.stringify(c),JSON.stringify(body.tracks),now,id,lease,now)
 }else return error('unknown',404)
 const result=await op.run()
 return result.meta.changes?json({ok:true}):error('stale',409)
}
export function screen(order:any){
 const c=JSON.parse(order.checks),tracks=JSON.parse(order.tracks)
 if(!c.encrypted||!c.watermarked||!c.geometry||c.hash!==order.display_hash||!sha(c.archive)||!sha(c.review)||c.source!==order.source_hash)return '来源或文件校验未通过，请重新生成。'
 if(!c.required.every((key:string)=>tracks.some((a:any)=>a.key===key))||c.required.length!==tracks.length||new Set(c.required).size!==tracks.length)return '动作清单不完整，需补齐后重新检查。'
 if(c.independent!==true||c.shape!==true||c.motion!==true||c.changed!==true)return c.reason
 return null
}
export async function workshop(req:Request,env:any){
 const url=new URL(req.url),path=url.pathname.slice('/api/studio/'.length)
 const id=req.headers.get('oai-authenticated-user-id')
 if(!id)return error('signin',401)
 const uid=await digest('unrealm-field-v1/'+id)
 const owner=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 const admin=!!(owner&&env.FIELD_OWNER_SHA256&&await digest('unrealm-owner-v1/'+owner)===env.FIELD_OWNER_SHA256)
 const db=env.DB,q=(sql:string,...params:any[])=>db.prepare(sql).bind(...params)
 const me=await q('SELECT status FROM members WHERE id=?',uid).first()
 if(!me)return error('register',403)
 const now=Date.now()
 const get=(k:string)=>q('SELECT * FROM studio_orders WHERE id=? AND member=?',k,uid).first()
 if(req.method==='GET'){
  if(path==='mine'){
   const page=Math.min(10000,Math.max(0,Math.trunc(Number(url.searchParams.get('page'))||0)))
   const batch=(await q(`SELECT id,kind,subject,note,brief,texture_hash,state,display_hash,created,updated,decision,appeal,seen,source_hash,
    (SELECT count(*) FROM studio_orders prior WHERE prior.member=o.member AND prior.subject=o.subject AND prior.rowid<=o.rowid) edition
    FROM studio_orders o WHERE member=? ORDER BY updated DESC,rowid DESC LIMIT 21 OFFSET ?`,uid,page*20).all()).results
   const items=batch.slice(0,20)
   const stats=await q("SELECT count(*) n,count(DISTINCT subject) species FROM studio_orders WHERE member=? AND state='accepted'",uid).first()
   const totals=await q("SELECT count(*) total,count(display_hash) built,sum(CASE WHEN seen=0 AND state NOT IN ('building','queued') THEN 1 ELSE 0 END) unread FROM studio_orders WHERE member=?",uid).first()
   return json({items,stats,admin,page,more:batch.length>20,totals})
  }
  if(path==='appeals'&&admin&&me.status==='active')return json({items:(await q("SELECT id,subject,note,brief,texture_hash,appeal,decision,updated FROM studio_orders WHERE state='appealed' AND member<>? ORDER BY updated LIMIT 50",uid).all()).results})
  if(['model','tracks'].includes(path)){
   const k=url.searchParams.get('id')||''
   const row=await q("SELECT * FROM studio_orders WHERE id=? AND (member=? OR (?=1 AND state='appealed' AND member<>?))",k,uid,admin&&me.status==='active'?1:0,uid).first()
   if(!row?.object_key)return error('missing',404)
   if(path==='tracks')return json({tracks:JSON.parse(row.tracks),hash:row.display_hash})
   const file=await env.BUCKET.get(row.object_key)
   if(!file)return error('missing',404)
   const data=await decode(env,k,await file.arrayBuffer())
   if(data.hash!==row.display_hash)return error('invalid',409)
   return new Response(data.raw,{headers:{...headers,'Content-Type':'model/gltf-binary'}})
  }
  return error('unknown',404)
 }
 if(me.status!=='active')return error('limited',403)
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'||req.headers.get('Content-Type')!=='application/json')return error('forbidden',403)
 if(!Number(req.headers.get('Content-Length'))||Number(req.headers.get('Content-Length'))>(path==='request'?7100000:7000))return error('size',413)
 let b:any
 try{b=await req.json()}catch{return error('invalid')}
 if(!b||typeof b!=='object')return error('invalid')
 if(path==='request'){
  const subject=text(b.subject,2,80),note=text(b.note,8,1000)
  const row=species.find(x=>x.latin===subject)
  const parent=token(b.parent)?await get(b.parent):null
  if(b.parent&&(!parent||!parent.display_hash||parent.subject!==subject||b.kind!=='revise'))return error('missing',404)
  const specs=readBrief(b)
  if(!specs)return error('brief')
  if(b.kind==='revise'&&!parent&&(!row||!(models as any)[row.key]))return error('missing',404)
  const png=b.texture?textureBytes(b.texture):null
  if(b.texture&&!png)return error('texture')
  if(!subject||!/^[-\p{L}\p{M} .’×]+$/u.test(subject)||!note||!['add','revise'].includes(b.kind)||b.kind==='revise'&&!row&&!parent)return error('invalid')
  const source=parent?parent.display_hash:b.kind==='revise'?(models as any)[row!.key].hash:null
  const textureHash=png?await hash(png):null
  const k=crypto.randomUUID(),dedupe=await digest([b.kind,subject.toLowerCase(),source||'',note.toLowerCase(),JSON.stringify(specs),textureHash].join('\n'))
  const object=png?'textures/'+uid+'/'+k+'.atlas':null
  if(png){
   const can=await q("SELECT count(*) n FROM studio_orders WHERE member=? AND created>?",uid,now-86400000).first()
   if(can.n>=10)return error('duplicate_or_limit',409)
   await env.BUCKET.put(object,await protectTexture(png,k))
  }
  const result=await q(`INSERT OR IGNORE INTO studio_orders(id,member,kind,subject,note,source_hash,parent_id,brief,texture_key,texture_hash,created,updated,dedupe)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM studio_orders WHERE member=? AND created>?)<10 AND
    (SELECT count(*) FROM studio_orders WHERE member=? AND state IN ('queued','building'))<3 AND EXISTS(SELECT 1 FROM members WHERE id=? AND status='active')`,
   k,uid,b.kind,subject,note,source,parent?.id||null,JSON.stringify(specs),object,textureHash,now,now,dedupe,uid,now-86400000,uid,uid).run()
  if(!result.meta.changes&&object)await env.BUCKET.delete(object)
  return result.meta.changes?json({id:k,state:'queued'},201):error('duplicate_or_limit',409)
 }
 if(!token(b.id))return error('invalid')
 const k=b.id
 if(path==='read'){
  const op=await q('UPDATE studio_orders SET seen=1 WHERE member=? AND id=?',uid,k).run()
  return op.meta.changes?json({ok:true}):error('missing',404)
 }
 if(path==='appeal'){
  const note=text(b.reason,8,600)
  if(!note)return error('invalid')
  const op=await q("UPDATE studio_orders SET updated=?,state='appealed',appeal=?,seen=1 WHERE member=? AND id=? AND state='declined' AND appeal IS NULL",now,note,uid,k).run()
  return op.meta.changes?json({ok:true}):error('stale',409)
 }
 const manual=path==='decide'&&admin
 if(!manual&&path!=='submit')return error('forbidden',403)
 const row=manual?await q("SELECT * FROM studio_orders WHERE id=? AND state='appealed' AND member<>?",k,uid).first():await get(k)
 if(!manual&&row&&b.allowTexture!==true)return error('rights',409)
 if(!row||row.state!==(manual?'appealed':'private')||!row.object_key||(!manual&&b.hash!==row.display_hash))return error('stale',409)
 if(manual&&(!['accept','reject'].includes(b.action)||!text(b.reason,5,300)))return error('decision')
 const file=await env.BUCKET.get(row.object_key)
 if(!file)return error('missing',409)
 const data=await decode(env,k,await file.arrayBuffer())
 if(data.hash!==row.display_hash)return error('invalid',409)
 if(manual&&b.action==='accept'){
  const c=JSON.parse(row.checks)
  if(screen({...row,checks:JSON.stringify({...c,shape:true,motion:true,changed:true})}))return error('invalid',409)
 }
 const reason=manual?(b.action==='reject'?text(b.reason):null):screen(row)
 const next=reason?'declined':'accepted'
 const msg=reason||(manual?'人工复核通过。'+text(b.reason)+' ':'')+'模型已合入资产库，感谢你的贡献！'
 const actor=manual?uid:'observed-1.2'
 const op=q("UPDATE studio_orders SET state=?,updated=?,decision_time=?,decision=?,reviewed_by=?,seen=0 WHERE id=? AND member=? AND state=? AND display_hash=?",
  next,now,now,msg,actor,k,row.member,row.state,row.display_hash)
 const ops=[op]
 if(!reason)ops.push(q("INSERT INTO accepted_assets(id,subject,display_hash,source_hash,object_key,accepted,actor) SELECT id,subject,display_hash,source_hash,object_key,?,? FROM studio_orders WHERE id=? AND changes()=1",now,actor,k))
 ops.push(q('INSERT INTO studio_events(order_id,event,ts) SELECT ?,?,? WHERE changes()=1',k,(manual?'human:':'auto:')+next,now))
 try{
  const r=await db.batch(ops)
  if(!r[0].meta.changes)return error('stale',409)
 }catch{return error('stale',409)}
 const score=await q("SELECT count(*) n,count(DISTINCT subject) species FROM studio_orders WHERE member=? AND state='accepted'",row.member).first()
 return json({ok:true,state:next,decision:msg,score})
}
