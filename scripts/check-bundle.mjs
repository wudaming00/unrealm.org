import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const source=JSON.parse(readFileSync('.openai/hosting.json','utf8'));
const built=JSON.parse(readFileSync('dist/.openai/hosting.json','utf8'));
const config=JSON.parse(readFileSync('dist/server/wrangler.json','utf8'));
const manifest=JSON.parse(readFileSync('worker/asset-manifest.json','utf8'));
const errors=[];
const assert=(ok,message)=>{if(!ok)errors.push(message);};
assert(source.project_id===built.project_id,'Site identity changed in the build');
assert(!('static' in source)&&!('static' in built),'Worker output still declares static hosting');
assert(config.main==='index.js','Unexpected generated Worker entrypoint');
assert(!existsSync('dist/server/__asset_first_local_probe__.js'),'Local asset-first probe must be removed before packaging');
assert(config.assets?.binding==='ASSETS','Missing ASSETS binding');
assert(config.assets?.run_worker_first===true,'Worker-first routing was not retained');
assert(config.assets?.not_found_handling==='none','Unexpected native fallback routing');
assert(config.assets?.html_handling==='none','Unexpected native HTML routing');
assert(path.resolve('dist/server',config.assets?.directory??'')===path.resolve('dist/client'),'Unexpected static assets output directory');

const walk=directory=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(directory,entry.name)):[path.join(directory,entry.name)]);
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const authored=walk('public');
for(const file of authored){
 const relative='/'+path.relative('public',file).split(path.sep).join('/');
 const entry=manifest.files[relative];
 assert(!!entry,`Missing asset map entry: ${file}`);
 const output=path.join('dist/client','.'+entry.asset);
 if(entry.commit){
  const pin=JSON.parse(readFileSync('scripts/atlas-pins.json','utf8'))[path.basename(file,'.atlas')];
  assert(/^\/specimens\/[a-z0-9-]+\.atlas$/.test(relative)&&pin?.commit===entry.commit
   &&pin.sha256===entry.sha256&&hash(file)===pin.sha256&&!existsSync(output),`Invalid encrypted reference: ${file}`);
 }else assert(statSync(output).isFile()&&hash(file)===hash(output),`Build changed authored file: ${file}`);
 assert(!existsSync(path.join('dist/client',relative)),`Original public asset path remains: ${relative}`);
 assert(entry.asset.startsWith('/__unrealm_assets/')&&entry.asset.endsWith('.bin'),`Non-opaque asset target: ${relative}`);
}
assert(readFileSync('dist/client/_headers','utf8').includes('/__unrealm_assets/*\n  X-Robots-Tag: noindex, nofollow'),'Missing internal noindex header rule');
console.log(JSON.stringify({result:errors.length?'FAIL':'PASS',project_id:built.project_id,worker_bytes:statSync('dist/server/index.js').size,assets:config.assets,authored_files_preserved:authored.length,errors},null,2));
if(errors.length)process.exitCode=1;
