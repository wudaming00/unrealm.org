// Companion packager for reviewed web derivatives. All private material stays outside the checkout.
import {randomBytes,createCipheriv,publicEncrypt,constants,createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync} from 'node:fs'
import path from 'node:path'
const root=new URL('../',import.meta.url)
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const publicKey=readFileSync(new URL('atlas-public.der',import.meta.url))
export function pack(raw,name,key=publicKey){
 const secret=randomBytes(32),iv=randomBytes(12)
 const wrapped=publicEncrypt({key,format:'der',type:'spki',oaepHash:'sha256',padding:constants.RSA_PKCS1_OAEP_PADDING},secret)
 const cipher=createCipheriv('aes-256-gcm',secret,iv)
 cipher.setAAD(Buffer.from('atlas-v1/'+name))
 const ciphertext=Buffer.concat([cipher.update(raw),cipher.final(),cipher.getAuthTag()])
 return Buffer.concat([Buffer.from('URA1'),wrapped,iv,ciphertext])
}
if(process.argv[1]===new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1') || process.argv.length>2 && process.argv[1].endsWith('stage-atlas.mjs')){
 const repo=process.cwd()
 const dest=path.join(repo,'public/specimens')
 const models=read('worker/species-models.json'),species=read('worker/species.json')
 const actions=existsSync('worker/species-actions.json')?read('worker/species-actions.json'):{}
 for(const src of process.argv.slice(2)){
  const [s]=read(path.join(src,'worker/species.json')),m=read(path.join(src,'worker/species-models.json'))[s.key]
  const labels=read(path.join(src,'worker/species-actions.json'))[s.key]
  const slug=s.slug
  if(!/^[a-z0-9-]+$/.test(slug)||m.name!==slug||labels.length<2)throw Error('Invalid record')
  const raw=readFileSync(path.join(src,'public/specimens',slug+'.glb'))
  if(raw.length!==m.size||sha(raw)!==m.hash||raw.toString('ascii',0,4)!=='glTF')throw Error('Unverified display model')
  const doc=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)))
  const clips=doc.animations.map(a=>a.name)
  if(new Set(clips).size!==clips.length||clips.length!==labels.length||labels.some(l=>!clips.includes(l.key)))throw Error('Action mismatch')
  if(!labels.every(l=>/^\w+$/.test(l.key)&&!/[<>"]/.test(l.label)))throw Error('Invalid label')
  const target=path.join(dest,slug+'.atlas')
  if(!existsSync(target)||models[s.key]?.hash!==m.hash)writeFileSync(target,pack(raw,slug))
  copyFileSync(path.join(src,'public/specimens',slug+'.webp'),path.join(dest,slug+'.webp'))
  const index=species.findIndex(x=>x.key===s.key)
  if(index<0)species.push(s)
  else species[index]=s
  m.encryptedHash=sha(readFileSync(target));m.trackHash=sha(readFileSync(path.join(dest,slug+'.motion.json')))
  models[s.key]=m;actions[s.key]=labels
  console.log(slug,m.version,labels.length,raw.length)
 }
 for(const [key,data] of Object.entries({'species':species,'species-models':models,'species-actions':actions}))
  writeFileSync('worker/'+key+'.json',JSON.stringify(data,null,2)+'\n')
}
