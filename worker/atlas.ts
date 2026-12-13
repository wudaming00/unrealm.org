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
export async function atlasResponse(request:Request,env:Cloudflare.Env,slug:string,asset?:string){
 const item=models.get(slug)
 if(!asset||!item||!['GET','HEAD'].includes(request.method))return new Response(null,{status:404})
 const url=new URL(request.url);url.pathname=asset;url.search=''
 const headers={'Content-Type':'model/gltf-binary','Content-Length':String(item.size),'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=0, must-revalidate','ETag':'"'+item.hash+'"'}
 if(request.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers})
 if(request.method==='HEAD')return new Response(null,{headers})
 try{
  const key=(env as Cloudflare.Env & {ATLAS_UNWRAP_V1?:string}).ATLAS_UNWRAP_V1
  if(!key)throw Error()
  const file=await env.ASSETS.fetch(new Request(url.href))
  if(!file.ok)throw Error()
  const body=await openAtlas(await file.arrayBuffer(),slug,key)
  if(body.byteLength!==item.size)throw Error()
  return new Response(body,{headers})
 }catch{return new Response('Model unavailable',{status:503,headers:{'Cache-Control':'no-store'}})}
}
