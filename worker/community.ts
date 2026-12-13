import catalog from './species.json'
import models from './species-models.json'
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}})
const error=(code:string,n=400)=>json({error:code},n)
const digest=async(input:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input)))).map(n=>n.toString(16).padStart(2,'0')).join('')
function clean(raw:unknown,min:number,max:number){
 if(typeof raw!=='string')return ''
 const v=raw.normalize('NFKC').trim().replace(/\s+/g,' ')
 return v.length>=min&&v.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(v)?v:''
}
export async function community(req:Request,env:Cloudflare.Env){
 const url=new URL(req.url),path=url.pathname.slice('/api/field/'.length)
 const db=env.DB
 if(!db)return error('unavailable',503)
 const identity=req.headers.get('oai-authenticated-user-id')
 if(!identity)return req.method==='GET'&&path==='me'?json({signedIn:false}):error('signin',401)
 // Dispatch supplies a site-scoped identity. Never accept a body, email or cookie as a role.
 const uid=await digest('unrealm-field-v1/'+identity)
 const owner=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 const admin=!!(owner && env.FIELD_OWNER_SHA256 && await digest('unrealm-owner-v1/'+owner)===env.FIELD_OWNER_SHA256)
 const q=(sql:string,...params:any[])=>db.prepare(sql).bind(...params)
 const now=Date.now()
 const me=await q('SELECT alias,status,joined FROM members WHERE id=?',uid).first<any>()
 if(req.method==='GET'){
   if(path==='me'){
     if(!me)return json({signedIn:true,registered:false})
     const stats=await q("SELECT count(*) total, count(CASE WHEN state='accepted' THEN 1 END) accepted,count(DISTINCT CASE WHEN state='accepted' THEN subject END) variety FROM suggestions WHERE member=?",uid).first<any>()
     const list=await q('SELECT kind,subject,version,note,created,state,decision FROM suggestions WHERE member=? ORDER BY created DESC LIMIT 50',uid).all()
     const badges=[stats.total>=1,stats.accepted>=1,stats.variety>=3,stats.accepted>=10]
     return json({signedIn:true,registered:true,admin,uid,me,stats,badges,items:list.results})
   }
   if(path==='manage'){
     if(!admin||!me)return error('forbidden',403)
     const tab=url.searchParams.get('tab')
     const offset=Math.max(0,Math.min(100000,Number.parseInt(url.searchParams.get('offset')||'0',10)||0))
     const rows=tab==='members'?await q("SELECT m.id,m.alias,m.status,m.joined,count(s.id) total FROM members m LEFT JOIN suggestions s ON m.id=s.member GROUP BY m.id ORDER BY m.joined DESC LIMIT 26 OFFSET ?",offset).all():
       await q("SELECT s.id,m.alias,s.kind,s.subject,s.version,s.note,s.created FROM suggestions s JOIN members m ON m.id=s.member WHERE s.state='pending' ORDER BY s.created LIMIT 26 OFFSET ?",offset).all()
     return json({more:rows.results.length>25,items:rows.results.slice(0,25)})
   }
   return error('unknown',404)
 }
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'||req.headers.get('Content-Type')!=='application/json')return error('forbidden',403)
 if(!Number(req.headers.get('Content-Length'))||Number(req.headers.get('Content-Length'))>6200)return error('size',413)
 let body:any
 try{body=await req.json()}catch{return error('invalid')}
 if(!body||typeof body!=='object'||Array.isArray(body))return error('invalid')
 if(path==='profile'){
   const name=clean(body.alias,2,32)
   if(!name||!/^[-\p{L}\p{M}\p{N}_ .]+$/u.test(name))return error('alias')
   if(me?.status==='limited')return error('limited',403)
   await q("INSERT INTO members(id,alias,joined) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET alias=excluded.alias WHERE members.status='active'",uid,name,now).run()
   return json({ok:true})
 }
 if(!me||me.status!=='active')return error('limited',403)
 if(path==='suggest'){
   const {kind}=body,subject=clean(body.subject,2,80),note=clean(body.note,8,1000)
   const row=catalog.find(r=>r.latin===subject)
   if(!subject||!note||!(kind==='add'||kind==='revise'&&row))return error('invalid')
   const version=kind==='revise'&&row?(models as any)[row.key]?.hash??null:null
   const key=await digest([kind,subject.toLowerCase(),note.toLowerCase()].join('\n'))
   const res=await q("INSERT OR IGNORE INTO suggestions(id,member,kind,subject,version,note,created,dedupe) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM suggestions WHERE member=? AND created>?)<10 AND EXISTS(SELECT 1 FROM members WHERE id=? AND status='active')",
    crypto.randomUUID(),uid,kind,subject,version,note,now,key,uid,now-86400000,uid).run()
   return res.meta.changes?json({ok:true},201):error('duplicate_or_limit',409)
 }
 if(!admin)return error('forbidden',403)
 const id=clean(body.id,10,96)
 if(!id||id===uid)return error('invalid')
 const action=body.action
 let op
 if(path==='moderate'&&['accepted','declined'].includes(action)){
   const decision=clean(body.decision,2,250)
   if(!decision)return error('decision')
   op=q("UPDATE suggestions SET state=?,decision=?,reviewed=? WHERE id=? AND state='pending' AND member<>?",action,decision,now,id,uid)
 }else if(path==='access'&&['active','limited'].includes(action)){
   op=q('UPDATE members SET status=? WHERE id=? AND status<>?',action,id,action)
 }else return error('invalid')
 const res=await db.batch([op,q("INSERT INTO moderation(id,actor,operation,target,ts) SELECT ?,?,?,?,? WHERE changes()=1",crypto.randomUUID(),uid,action,id,now)])
 return res[0].meta.changes?json({ok:true}):error('stale',409)
}
