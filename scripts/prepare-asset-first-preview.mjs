import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
mkdirSync('.sites-runtime',{recursive:true});
const config=JSON.parse(readFileSync('dist/server/wrangler.json','utf8'));
config.main=path.resolve('dist/server/__asset_first_local_probe__.js');
config.assets.directory=path.resolve('dist/client');
config.assets.run_worker_first=true;
writeFileSync(config.main,`import worker from './index.js';
export default {async fetch(request,env,ctx){
 const direct=await env.ASSETS.fetch(request);
 const invoked=direct.status===404;
 const response=invoked?await worker.fetch(request,env,ctx):direct;
 const headers=new Headers(response.headers);
 headers.set('X-QA-Direct-Asset-Status',String(direct.status));
 headers.set('X-QA-Worker-Invoked',String(invoked));
 return new Response(response.body,{status:response.status,headers});
}};\n`);
writeFileSync('.sites-runtime/asset-first-wrangler.json',JSON.stringify(config,null,2)+'\n');
console.log('Prepared local-only asset-first probe on the built Worker. Remove dist/server/__asset_first_local_probe__.js after use.');
