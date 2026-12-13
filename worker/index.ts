import {workshop,production} from './production'
import {atlasResponse} from './atlas'
import {community} from './community';
import manifest from "./asset-manifest.json";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

type Asset = {asset:string;type:string;sha256:string;commit?:string};
const files=manifest.files as Record<string,Asset>;
const pages=manifest.pages as Record<string,string>;
const aliases=new Map<string,string>();
for(const canonical of Object.keys(pages)){
  aliases.set(canonical+"index.html",canonical);
  aliases.set(canonical+"index",canonical);
  if(canonical!=="/")aliases.set(canonical.slice(0,-1),canonical);
}

export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{CONNECTORS?:ConnectorBinding}>) {
    const url=new URL(request.url);
    if(url.hostname==="unrealm.wudaming00.chatgpt.site"){
      url.protocol="https:";url.hostname="unrealm.org";url.port="";
      return Response.redirect(url.toString(),301);
    }
    if(url.pathname.startsWith('/api/field/')){
      try{return await community(request,env)}catch{return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}
    }
    if (url.pathname.startsWith('/api/studio/') || url.pathname.startsWith('/api/production/')){
      try{return await (url.pathname.startsWith('/api/studio/')?workshop:production)(request,env)}
      catch{return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}
    }
    const specimen=/^\/specimens\/([a-z0-9-]+)\.glb$/.exec(url.pathname)
    if(specimen)return atlasResponse(request,env,specimen[1],files['/specimens/'+specimen[1]+'.atlas'])
    const internal=url.pathname===manifest.prefix||url.pathname.startsWith(manifest.prefix+"/");
    if(internal){
      const response=await env.ASSETS.fetch(request);
      const headers=new Headers(response.headers);headers.set("X-Robots-Tag","noindex, nofollow");
      return new Response(response.body,{status:response.status,headers});
    }
    const canonical=aliases.get(url.pathname);
    if(canonical)return new Response(null,{status:307,headers:{Location:canonical+url.search}});
    const source=pages[url.pathname]??url.pathname;
    const entry=files[source]??files["/404.html"];
    if(entry.commit)return new Response(null,{status:404});
    const missing=!files[source]||source==="/404.html";
    const assetURL=new URL(request.url);assetURL.pathname=entry.asset;
    const response=await runWithConnectorBinding(ctx.props?.CONNECTORS,()=>env.ASSETS.fetch(new Request(assetURL,request)));
    const headers=new Headers(response.headers);
    headers.delete("X-Robots-Tag");headers.delete("Content-Disposition");
    headers.set("Content-Type",entry.type);
    headers.set("Cache-Control","public, max-age=0, must-revalidate");
    const status=missing?404:response.status;
    if(status===404)headers.set("X-Robots-Tag","noindex");
    if(response.status>=300&&response.status<400&&response.status!==304)return new Response("Asset routing unavailable",{status:502,headers:{"X-Robots-Tag":"noindex"}});
    return new Response(response.body,{status,headers});
  }
};
