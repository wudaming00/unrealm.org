import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import path from 'node:path';

const prefix='/__unrealm_assets';
const manifestFile='worker/asset-manifest.json';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)]);
const types={'.glb':'model/gltf-binary','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.vtt':'text/vtt; charset=utf-8','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8'};

if(process.argv[2]==='namespace'){
 const manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
 const client=realpathSync('dist/client');
 const target=path.resolve(client,prefix.slice(1));
 if(path.dirname(target)!==client)throw new Error('Internal asset directory escaped client output');
 mkdirSync(target,{recursive:true});
 for(const [source,entry] of Object.entries(manifest.files)){
  const from=path.resolve(client,'.'+source);
  const to=path.resolve(client,'.'+entry.asset);
  if(!from.startsWith(client+path.sep)||path.dirname(to)!==target)throw new Error('Asset move escaped client output');
  if(digest(readFileSync(from))!==entry.sha256)throw new Error('Authored asset changed before namespacing');
  if(entry.commit){
   // The checked-in ciphertext stays in public/. Only its generated copy
   // in this deployment is replaced by a pinned, verified repository read.
   if(!/^\/specimens\/[a-z0-9-]+\.atlas$/.test(source)||!/^[0-9a-f]{40}$/.test(entry.commit)
    ||!lstatSync(from).isFile()||realpathSync(from)!==from)throw Error('Invalid remote asset');
   unlinkSync(from);
  }else renameSync(from,to);
 }
 const headersFile=path.join(client,'_headers');
 const existing=existsSync(headersFile)?readFileSync(headersFile,'utf8'):'';
 writeFileSync(headersFile,existing+`\n${prefix}/*\n  X-Robots-Tag: noindex, nofollow\n`);
 const pinned=Object.values(manifest.files).filter(e=>e.commit).length;
 console.log('Packaged assets',Object.keys(manifest.files).length-pinned,'pinned encrypted previews',pinned);
}else{
 const files={};const pages={};
 const pins=JSON.parse(readFileSync('scripts/atlas-pins.json','utf8'));
 const models=Object.values(JSON.parse(readFileSync('worker/species-models.json','utf8')));
 for(const file of walk('public').sort()){
  const relative=path.relative('public',file).split(path.sep).join('/');
  const bytes=readFileSync(file);
  const key=createHash('sha256').update(relative).update('\0').update(bytes).digest('hex');
  files['/'+relative]={asset:`${prefix}/${key}.bin`,type:types[path.extname(relative)]??'application/octet-stream',sha256:digest(bytes)};
  if(relative==='index.html')pages['/']='/index.html';
  else if(relative.endsWith('/index.html'))pages['/'+relative.slice(0,-'index.html'.length)]='/'+relative;
 }
 for(const [name,pin] of Object.entries(pins)){
  const row=models.find(m=>m.name===name);
  const entry=files['/specimens/'+name+'.atlas'];
  if(!row||!entry||!/^[a-z0-9-]+$/.test(name)||!/^[0-9a-f]{40}$/.test(pin.commit)
   ||entry.sha256!==row.encryptedHash)throw Error('Invalid atlas pin '+name);
  // A revised model with new bytes always ships locally until pinned again.
  if(entry.sha256===pin.sha256)entry.commit=pin.commit;
 }
 writeFileSync(manifestFile,JSON.stringify({prefix,files,pages},null,2)+'\n');
}

