import http from "node:http";
import {readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
const OLD="unrealm.wudaming00.chatgpt.site",TARGET="unrealm.org";
const manifest=JSON.parse(readFileSync("worker/asset-manifest.json","utf8"));
const errors=[],checks=[];
const assert=(ok,message)=>{if(!ok)errors.push(message);};
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const request=(host,route)=>new Promise((resolve,reject)=>{
 const req=http.request({hostname:"127.0.0.1",port:4191,path:route,headers:{Host:host}},res=>{
  const chunks=[];res.on("data",c=>chunks.push(c));res.on("end",()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
 });req.setTimeout(10000,()=>req.destroy(new Error("Local preview timeout")));req.on("error",reject);req.end();
});
for(const [route,source] of Object.entries(manifest.pages)){
 const response=await request(TARGET,route);
 assert(response.status===200&&hash(response.body)===manifest.files[source].sha256,"Public HTML changed: "+route);
 assert(!response.headers["x-robots-tag"],"Normal HTML accidentally noindexed: "+route);
 assert(response.headers["x-qa-direct-asset-status"]==="404"&&response.headers["x-qa-worker-invoked"]==="true","Public path did not force Worker: "+route);
 checks.push({host:TARGET,route,status:response.status,directAsset:response.headers["x-qa-direct-asset-status"],worker:response.headers["x-qa-worker-invoked"],noindex:response.headers["x-robots-tag"]??null});
}
for(const route of ["/","/zh/?nonce=qa","/assets/ocean-study.mp4?x=a%2Fb&x=c","/path/%E4%B8%AD?encoded=%26%3D"]){
 const response=await request(OLD,route);
 assert(response.status===302&&response.headers.location==="https://"+TARGET+route,"Old-host redirect failed: "+route);
 assert(response.headers["x-qa-direct-asset-status"]==="404","Original public asset path still bypasses Worker: "+route);
 checks.push({host:OLD,route,status:response.status,location:response.headers.location,directAsset:response.headers["x-qa-direct-asset-status"]});
}
for(const [route,entry] of Object.entries(manifest.files)){
 if(route.endsWith("/index.html"))continue;
 const response=await request(TARGET,route);
 if(entry.commit){
  assert(route.endsWith(".atlas")&&response.status===404,"Remote ciphertext unexpectedly served: "+route);
  continue;
 }
 assert(response.status===(route==="/404.html"?404:200)&&hash(response.body)===entry.sha256,"Public asset changed: "+route);
 assert(response.headers["content-type"]===entry.type,"Wrong original MIME: "+route);
 if(route!=="/404.html")assert(!response.headers["x-robots-tag"],"Normal asset accidentally noindexed: "+route);
}
for(const [route,target] of [["/zh?x=a%2Fb","/zh/?x=a%2Fb"],["/zh/index.html","/zh/"],["/index.html?x=1","/?x=1"]]){
 const response=await request(TARGET,route);
 assert(response.status===307&&response.headers.location===target,"Public slash normalization failed: "+route);
 assert(!response.headers.location?.includes(manifest.prefix),"Internal prefix leaked in redirect");
 checks.push({route,status:response.status,location:response.headers.location});
}
const missing=await request(TARGET,"/missing-page?x=1");
assert(missing.status===404&&missing.body.includes(Buffer.from("A small detour."))&&missing.headers["x-robots-tag"]?.includes("noindex"),"Custom404/noindex failed");
const internal=await request(TARGET,manifest.files["/index.html"].asset);
assert(internal.status===200&&internal.headers["x-robots-tag"]?.includes("noindex"),"Direct internal HTML lacked noindex");
assert(internal.headers["x-qa-direct-asset-status"]==="200"&&internal.headers["x-qa-worker-invoked"]==="false","Direct internal asset did not test bypass path");
const robots=await request(TARGET,"/robots.txt");
assert(robots.body.includes(Buffer.from("Disallow: /__unrealm_assets/")),"Missing internal robots exclusion");
checks.push({route:manifest.files["/index.html"].asset,status:internal.status,noindex:internal.headers["x-robots-tag"],directAsset:internal.headers["x-qa-direct-asset-status"],worker:internal.headers["x-qa-worker-invoked"]});
const result={result:errors.length?"FAIL":"PASS",scope:"Built local Worker with explicit asset-first ASSETS probe; production dispatch still requires parent verification",publicPages:Object.keys(manifest.pages).length,authoredFiles:Object.keys(manifest.files).length,checks,errors};
writeFileSync(".sites-runtime/worker-validation.json",JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify(result,null,2));if(errors.length)process.exitCode=1;
