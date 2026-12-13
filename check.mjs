import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root=path.resolve('public');
const origin='https://unrealm.org';
const errors=[];
const warnings=[];
const pages=new Map();
const walk=dir=>readdirSync(dir).flatMap(name=>{const file=path.join(dir,name);return statSync(file).isDirectory()?walk(file):[file];});
const files=walk(root);
const attrs=tag=>Object.fromEntries(Array.from(tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g),m=>[m[1],m[2]]));
const tags=(html,name)=>Array.from(html.matchAll(new RegExp(`<${name}\\b[^>]*>`,'gi')),m=>attrs(m[0]));
const meta=(html,key)=>tags(html,'meta').find(t=>t.name===key||t.property===key)?.content;
const links=(html,rel)=>tags(html,'link').filter(t=>t.rel===rel);
const issue=(file,message)=>errors.push(`${path.relative(root,file).replaceAll('\\','/')}: ${message}`);
const fileFor=pathname=>path.join(root,decodeURIComponent(pathname),pathname.endsWith('/')?'index.html':'');
const routeFor=file=>'/'+path.relative(root,file).replaceAll('\\','/').replace(/index\.html$/,'');
for(const file of files.filter(f=>f.endsWith('.html'))){
 const html=readFileSync(file,'utf8');
 pages.set(routeFor(file),{file,html,ids:new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]))});
}
const titles=new Map(),descriptions=new Map();
let refs=0;
for(const [route,{file,html,ids}] of pages){
 const error=message=>issue(file,message);
 if((html.match(/<h1\b/gi)||[]).length!==1)error('Expected exactly one h1.');
 if(!/<html\s+lang="(?:en|zh-CN)"/.test(html))error('Missing document language.');
 if(!meta(html,'viewport'))error('Missing viewport.');
 if(!/<main\b[^>]*id="main"/.test(html))error('Missing main landmark / skip-link target.');
 const title=html.match(/<title>(.*?)<\/title>/s)?.[1];
 const description=meta(html,'description');
 if(!title)error('Missing title.');
 else if(titles.has(title))error(`Title duplicates ${titles.get(title)}.`);else titles.set(title,route);
 if(!description)error('Missing description.');
 else if(descriptions.has(description))error(`Description duplicates ${descriptions.get(description)}.`);else descriptions.set(description,route);
 const is404=route==='/404.html';
 if(!is404&&/noindex/i.test(meta(html,'robots')||''))error('Unexpected noindex.');
 if(is404&&!/noindex/i.test(meta(html,'robots')||''))error('404 should not be indexed.');
 const canonical=links(html,'canonical');
 if(is404?canonical.length!==0:canonical.length!==1||canonical[0].href!==origin+route)error('Unexpected canonical.');
 const alternates=links(html,'alternate');
 const english=route.startsWith('/zh/')?route.slice(3):route;
 const languageTargets={'en':origin+english,'zh-CN':origin+'/zh'+english,'x-default':origin+english};
 if(is404?alternates.length!==0:alternates.length!==3||Object.entries(languageTargets).some(([code,url])=>!alternates.some(a=>a.hreflang===code&&a.href===url)))error('Incorrect language alternates.');
 const lang=route.startsWith('/zh/')?'zh-CN':'en';
 if(tags(html,'html')[0]?.lang!==lang)error('Document language disagrees with route.');
 if(lang==='zh-CN'&&(!title?.includes('原境')||!html.includes('原境首頁')&&!html.includes('原境首页')))error('Missing Chinese project branding.');
 if(!is404&&meta(html,'og:url')!==origin+route)error('Social preview URL disagrees with canonical.');
 for(const key of ['og:title','og:description','og:url','og:image','og:image:alt','og:locale:alternate','twitter:card','twitter:title','twitter:description','twitter:image','twitter:image:alt'])if(!meta(html,key))error(`Missing ${key}.`);
 const jsonBlocks=Array.from(html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs),m=>m[1]);
 if(is404?jsonBlocks.length!==0:jsonBlocks.length!==1)error('Unexpected structured data count.');
 for(const value of jsonBlocks){try{const json=JSON.parse(value);if(json['@context']!=='https://schema.org')error('Unexpected structured-data context.');const graph=json['@graph']||[];for(const type of ['Organization','WebSite'])if(!graph.some(n=>n['@type']===type))error(`Missing ${type} schema.`);if(!graph.some(n=>['WebPage','CreativeWork'].includes(n['@type'])))error('Missing page/creative work schema.');}catch{error('Invalid structured-data JSON.');}}
 const allIds=Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
 if(allIds.length!==ids.size)error('Duplicate element IDs.');
 for(const img of tags(html,'img'))if(!Object.hasOwn(img,'alt'))error('Image missing alt attribute.');
 for(const video of tags(html,'video'))if(!video.poster||!video['aria-label'])error('Video missing poster or accessible label.');
 for(const tab of tags(html,'button').filter(t=>t.role==='tab'))if(!ids.has(tab['aria-controls']))error('Tab points to missing panel.');
 for(const [key,value] of [...tags(html,'a'),...tags(html,'link'),...tags(html,'img'),...tags(html,'script'),...tags(html,'source'),...tags(html,'track'),...tags(html,'video'),...tags(html,'button')].flatMap(t=>Object.entries(t).filter(([key])=>['href','src','poster','data-src','data-image'].includes(key)))){
  if(!value||value.startsWith('mailto:')||value.startsWith('tel:')||value.startsWith('data:'))continue;
  let target;try{target=new URL(value,origin+route);}catch{error(`Invalid ${key}: ${value}`);continue;}
  if(target.origin!==origin)continue;
  refs++;
  const targetFile=fileFor(target.pathname);
  if(!existsSync(targetFile)||!statSync(targetFile).isFile()){error(`Missing local ${key}: ${value}`);continue;}
  if(target.hash){const targetPage=pages.get(target.pathname);if(!targetPage?.ids.has(decodeURIComponent(target.hash.slice(1))))error(`Missing anchor: ${value}`);}
 }
 // Scan published text, not application code selectors, for common accidental disclosure patterns.
 if(/[A-Z]:\\(?:Users|Windows)\\/i.test(html))error('Contains a Windows local path.');
 if(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(html))error('Contains an email address; verify intended publication.');
 if(/(?:sk-[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9_-]{20,}|BEGIN\s+(?:RSA\s+)?PRIVATE KEY)/.test(html))error('Contains possible credential material.');
 if(/全球首创|没人做过|world[ -]first|first ever|only project/i.test(html))error('Contains an unsupported exclusivity claim.');
}
const sitemap=readFileSync(path.join(root,'sitemap.xml'),'utf8');
const sitemapUrls=Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g),m=>m[1]);
for(const entry of sitemap.matchAll(/<url>(.*?)<\/url>/gs)){
 const url=entry[1].match(/<loc>(.*?)<\/loc>/)?.[1];
 const route=url?new URL(url).pathname:'';
 const html=pages.get(route)?.html??'';
 const localized=Array.from(entry[1].matchAll(/<xhtml:link\b[^>]*>/g),m=>attrs(m[0]));
 const pageAlternates=links(html,'alternate');
 if(localized.length!==3||pageAlternates.length!==3||localized.some(a=>!pageAlternates.some(b=>a.hreflang===b.hreflang&&a.href===b.href)))errors.push(`sitemap.xml: language links disagree for ${url}`);
}
const expected=[...pages.keys()].filter(r=>r!=='/404.html').map(r=>origin+r);
if(new Set(sitemapUrls).size!==sitemapUrls.length)errors.push('sitemap.xml: duplicate URLs.');
for(const url of expected)if(!sitemapUrls.includes(url))errors.push(`sitemap.xml: missing ${url}`);
for(const url of sitemapUrls)if(!expected.includes(url))errors.push(`sitemap.xml: unexpected ${url}`);
const robots=readFileSync(path.join(root,'robots.txt'),'utf8');
if(/^Disallow:\s*\/\s*$/mi.test(robots))errors.push('robots.txt: site disallowed.');
if(!robots.includes('Disallow: /__unrealm_assets/'))errors.push('robots.txt: missing internal asset exclusion.');
if(!robots.includes(`Sitemap: ${origin}/sitemap.xml`))errors.push('robots.txt: missing/cross-origin sitemap.');
const sources=JSON.parse(readFileSync(path.join(root,'media-sources.json'),'utf8'));
const film=sources.media.find(m=>m.file==='ocean-study.mp4');
const videoHash=createHash('sha256').update(readFileSync(path.join(root,'assets/ocean-study.mp4'))).digest('hex');
if(film.sha256!==videoHash)errors.push('ocean-study.mp4: hash differs from reviewed source.');
for(const lang of ['en','zh']){const vtt=readFileSync(path.join(root,`assets/ocean-study-${lang}.vtt`),'utf8');if(!vtt.startsWith('WEBVTT')||!vtt.includes('00:00.000 --> 00:10.100'))errors.push(`Missing/invalid ${lang} video captions.`);}
for(const file of files.filter(f=>/\.(?:json|txt|xml|vtt)$/i.test(f))){const text=readFileSync(file,'utf8');if(/[A-Z]:\\(?:Users|Windows)\\/i.test(text))issue(file,'Contains local Windows path.');}
console.log(JSON.stringify({result:errors.length?'FAIL':'PASS',html_pages:pages.size,indexable_pages:expected.length,local_references_checked:refs,sitemap_urls:sitemapUrls.length,video_sha256:videoHash,total_asset_bytes:files.filter(f=>f.includes(path.sep+'assets'+path.sep)).reduce((n,f)=>n+statSync(f).size,0),errors,warnings},null,2));
if(errors.length)process.exitCode=1;
