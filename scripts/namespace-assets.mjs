import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,realpathSync,renameSync,writeFileSync} from 'node:fs';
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
  renameSync(from,to);
 }
 const headersFile=path.join(client,'_headers');
 const existing=existsSync(headersFile)?readFileSync(headersFile,'utf8'):'';
 writeFileSync(headersFile,existing+`\n${prefix}/*\n  X-Robots-Tag: noindex, nofollow\n`);
 console.log(`Namespaced ${Object.keys(manifest.files).length} authored assets as opaque binary filenames.`);
}else{
 const files={};const pages={};
 for(const file of walk('public').sort()){
  const relative=path.relative('public',file).split(path.sep).join('/');
  const bytes=readFileSync(file);
  const key=createHash('sha256').update(relative).update('\0').update(bytes).digest('hex');
  files['/'+relative]={asset:`${prefix}/${key}.bin`,type:types[path.extname(relative)]??'application/octet-stream',sha256:digest(bytes)};
  if(relative==='index.html')pages['/']='/index.html';
  else if(relative.endsWith('/index.html'))pages['/'+relative.slice(0,-'index.html'.length)]='/'+relative;
 }
 writeFileSync(manifestFile,JSON.stringify({prefix,files,pages},null,2)+'\n');
}

