import http from 'node:http';
import { readFileSync,statSync } from 'node:fs';
import path from 'node:path';
const base=path.resolve('public');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.vtt':'text/vtt; charset=utf-8','.json':'application/json','.xml':'application/xml','.txt':'text/plain'};
const server=http.createServer((req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let target=path.resolve(base,'.'+pathname);if(!target.startsWith(base+path.sep)&&target!==base){res.writeHead(403);return res.end();}try{if(statSync(target).isDirectory())target=path.join(target,'index.html');}catch{}let status=200;try{statSync(target);}catch{target=path.join(base,'404.html');status=404;}const bytes=readFileSync(target);res.writeHead(status,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);}catch{res.writeHead(500);res.end('Preview error');}});
server.listen(4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4173'));
