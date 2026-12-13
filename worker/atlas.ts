import catalogue from './species-models.json'
const models=new Map(Object.values(catalogue).map(v=>[v.name,v]))
let cached:Promise<CryptoKey>|undefined
export async function openAtlas(data:ArrayBuffer,slug:string,encoded:string){
 const bytes=new Uint8Array(data)
 if(new TextDecoder().decode(bytes.slice(0,4))!=='URA1'||bytes.length<416)throw new Error('Invalid container')
 cached??=crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(encoded),v=>v.charCodeAt(0)),{name:'RSA-OAEP',hash:'SHA-256'},false,['unwrapKey'])
 const key=await crypto.subtle.unwrapKey('raw',bytes.slice(4,388),await cached,{name:'RSA-OAEP'},{name:'AES-GCM'},false,['decrypt'])
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(388,400),additionalData:new TextEncoder().encode('atlas-v1/'+slug)},key,bytes.subarray(400))
}
// Fetch immutable, already public ciphertext. No incoming headers, cookies,
// paths, query parameters, keys or workshop identifiers go to the repository.
export async function repositoryBytes(slug:string,commit:string,size:number,expected:string){
 if(!/^[a-z0-9-]+$/.test(slug)||!/^[0-9a-f]{40}$/.test(commit)||!/^[0-9a-f]{64}$/.test(expected))throw Error()
 const url='https://raw.githubusercontent.com/wudaming00/unrealm.org/'+commit+'/public/specimens/'+slug+'.atlas'
 const file=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)})
 if(file.status!==200||!file.body)throw Error()
 const bytes=new Uint8Array(size+416)
 const reader=file.body.getReader()
 let offset=0
 for(;;){
  const chunk=await reader.read()
  if(chunk.done)break
  if(chunk.value.byteLength>bytes.length-offset){await reader.cancel();throw Error()}
  bytes.set(chunk.value,offset)
  offset+=chunk.value.byteLength
 }
 if(offset!==bytes.length)throw Error()
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==expected)throw Error()
 return bytes.buffer
}
type Entry={asset:string;sha256:string;commit?:string}
export async function atlasResponse(request:Request,env:Cloudflare.Env,slug:string,asset?:Entry){
 const item=models.get(slug)
 if(!asset||!item||asset.sha256!==item.encryptedHash||!['GET','HEAD'].includes(request.method))return new Response(null,{status:404})
 const headers={'Content-Type':'model/gltf-binary','Content-Length':String(item.size),'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=0, must-revalidate','ETag':'"'+item.hash+'"'}
 if(request.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers})
 if(request.method==='HEAD')return new Response(null,{headers})
 try{
  const key=(env as Cloudflare.Env & {ATLAS_UNWRAP_V1?:string}).ATLAS_UNWRAP_V1
  if(!key)throw Error()
  let ciphertext:ArrayBuffer
  if(asset.commit){
   ciphertext=await repositoryBytes(item.name,asset.commit,item.size,item.encryptedHash)
  }else{
   const url=new URL(request.url);url.pathname=asset.asset;url.search=''
   const file=await env.ASSETS.fetch(new Request(url.href))
   if(!file.ok)throw Error()
   ciphertext=await file.arrayBuffer()
  }
  const body=await openAtlas(ciphertext,slug,key)
  if(body.byteLength!==item.size)throw Error()
  return new Response(body,{headers})
 }catch{return new Response('Model unavailable',{status:503,headers:{'Cache-Control':'no-store'}})}
}
