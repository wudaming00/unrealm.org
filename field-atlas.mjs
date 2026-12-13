import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
const read=f=>JSON.parse(readFileSync('worker/'+f+'.json','utf8'))
export const species=read('species')
const models=read('species-models')
const programs=read('species-actions')
export const paths=['species/',...species.map(row=>'species/'+row.slug+'/')]
const labels={Mammal:'哺乳动物',Bird:'鸟类',Reptile:'爬行动物',Amphibian:'两栖动物',Insect:'昆虫',Cnidarian:'刺胞动物',Fish:'鱼类'}
const ready=species.filter(s=>models[s.key])
if(ready.length!==species.length||Object.keys(models).length!==species.length||!ready.length)throw Error('Only reviewed species may be published')
export function makePage(lang,page,head,header,href){
 const cn=lang==='zh',t=(en,zh)=>cn?zh:en
 const index=page==='species/'
 const row=index?(ready.find(s=>s.key==='Elephant_Indian')||ready[0]):species.find(s=>page.endsWith('/'+s.slug+'/'))
 const model=models[row.key],name=row[lang],title=index?t('Animal atlas','动物图鉴'):name
 const heading=head({lang,page,title:title+t(' · Unrealm',' · 原境 Unrealm'),description:index?t('Turn a model, scrub through a movement and explore field notes for the species in this collection.','转动模型，逐帧观察动作，阅读入选物种的野外观察笔记。'):row.tip[+cn],image:model?'/specimens/'+row.slug+'.webp':'/assets/og-unrealm.jpg',imageAlt:model?name:'Unrealm'})
 const entries=[...ready,...species.filter(s=>!models[s.key])]
 const dest=r=>href(lang,'species/'+r.slug+'/')
 const type=r=>cn?labels[r.group]:r.group
 const icon=(p)=>`<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`
 const button=(id,p,txt)=>`<button id="${id}" title="${txt}" aria-label="${txt}">${icon(p)}</button>`
 const facts={
 Zebra_Plains:['https://www.awf.org/wildlife-conservation/zebra','African Wildlife Foundation',t('A grazer of African grasslands and wooded savannas, the plains zebra has a short, upright mane. Its tail ends in a dark brush.','平原斑马生活在非洲的开阔草地和稀树草原，以草为食。短鬃直立，尾端聚成一束深色长毛。')],
 Lizard_KomodoDragon:['https://nationalzoo.si.edu/animals/komodo-dragon','Smithsonian’s National Zoo',t('Native to a few islands in Indonesia, this large lizard samples the air with its tongue. The two tips help it tell which way a scent is coming from.','科莫多巨蜥原生于印度尼西亚的少数岛屿。它伸舌采集空气中的气味分子，舌尖两侧采样的差异有助于判断气味来自哪个方向。')]
 }[row.key]
 const action=row.action[+cn]
 const tracks=programs[row.key]
 if(!Array.isArray(tracks)||tracks.length<2)throw Error('Missing animation program')
 const options=tracks.map((item,i)=>{
  const words=item.key.replaceAll('_',' ')
  const label=cn?item.label:words.charAt(0).toUpperCase()+words.slice(1)
  return `<option value="${item.key}">${label}</option>`
 }).join('')
 const stage=model?`<div class="stage" data-file="/specimens/${row.slug}.glb" data-id="${row.key}">
 <div class="model-status"><i></i> 3D &nbsp; / &nbsp; v${model.version}</div>
 <div class="tools">${button('restore','M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6',t('Reset view','复位'))}${button('expand','M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',t('Expand','全屏'))}</div>
 <div id="model" role="region" aria-label="${t('Drag to rotate, plus and minus to zoom','拖动旋转，双指缩放')}" tabindex="0"></div>
 <img id="still" src="/specimens/${row.slug}.webp" alt="${name}"><span id="loading" role="status">${t('Loading 3D','正在载入模型')}</span>
 <div class="animation-controls">
 <div class="picker"><label for="motion">${t('Playback','播放模式')}</label><div class="select-motion"><select id="motion" disabled><option value="*">${t('Play all','全部连播')} · ${tracks.length}</option>${options}</select>${icon('M6 9l6 6 6-6')}</div><span id="now"></span></div>
 <div class="transport">${button('play','M7 4l13 8-13 8Z',t('Play','播放'))}<input id="seek" aria-label="${t('Frame','逐帧查看')}" type="range" value="0" min="0" max="1000"><output id="clock">0.0 s</output></div></div></div>`:
 `<div class="unreleased"><p>${t('In review','模型复核中')}</p><h2>${action}</h2><a rel="noreferrer" href="${row.ref}">${t('Watch the field reference','查看实拍参考')}</a></div>`
 return heading.replace('</head>','<link rel="stylesheet" href="/specimens/atlas.css?v=12"><script type="module" src="/specimens/atlas.js?v=12"></script></head>').replace('<body id="top">','<body id="top" class="atlas">')+header(lang,page)+`<main id="main" data-species="${row.latin}">
 <div class="atlas-top"><a href="${href(lang,'species/')}">${t('Animal atlas','动物图鉴')}</a><div class="menu"><button id="new">${t('Suggest a species','建议新增物种')}</button><button id="account" aria-label="${t('My profile','个人中心')}">${icon('M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2')}<span>${t('My profile','个人中心')}</span></button></div></div>
 <section class="focus">${stage}<div class="story">
 <div class="eyebrow">${type(row)} · ${t("Motion study","动作研究")}</div><h1>${name}</h1><em lang="la">${row.latin}</em>
 <p class="biology">${facts?.[2]||''}</p>
 <p class="tip">${row.tip[+cn]}</p>
 <div class="references"><a href="${facts?.[0]||row.link}" rel="noreferrer">${facts?.[1]||t('Species overview','物种资料')}</a><a href="${row.ref}" rel="noreferrer">${t('Field footage','实拍来源')}</a></div>
 <button id="revise">${icon('M13 6l5 5M4 20l5-1L21 7l-5-5L4 14z')}${t('Suggest a change','提交修改建议')}</button></div></section>
 <section id="collection"><div class="listhead"><h2>${t('Explore species','浏览物种')}</h2>
 <label>${icon('M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0')}<input id="find" type="search" aria-label="${t('Search','搜索')}" placeholder="${t('Name or scientific name','中文、英文或学名')}"></label></div>
 <div class="shelf">${entries.map(r=>`<a class="specimen" href="${dest(r)}" data-search="${[r.en,r.zh,r.latin,type(r)].join(' ')}" ${r===row?'aria-current="page"':''}>
 ${models[r.key]?`<div><img src="/specimens/${r.slug}.webp" loading="lazy" alt=""><span>3D · ${programs[r.key].length}${t(' actions',' 个动作')}</span></div>`:''}
 <strong>${r[lang]}</strong><em>${r.latin}</em>${models[r.key]?'':`<small>${t('Field notes','物种笔记')}</small>`}</a>`).join('')}</div>
 <p id="nothing" hidden>${t('No matching species. Try another name.','没有匹配的物种，试试其他名称。')}</p></section>
 <footer>${t('Each model pairs a movement studied in field footage with additional animated behaviours. Anatomy, markings and timing may vary from the animal on camera.','每个模型包含根据实拍制作的代表动作和其他行为演示。个体比例、花纹与动作节奏可能与镜头中的动物有差异。')} <a href="${href(lang,'credits/')}">${t('Credits','来源说明')}</a></footer></main>
 <dialog aria-labelledby="panel-title"><header><h2 id="panel-title"></h2>${button('close','M6 6l12 12M6 18L18 6',t('Close','关闭'))}</header><div id="panel"></div><p id="notice" role="status"></p></dialog></body></html>`
}


for(const s of species){
 const sha=createHash('sha256').update(readFileSync('public/specimens/'+s.slug+'.atlas')).digest('hex')
 if(models[s.key].trackHash!==createHash('sha256').update(readFileSync('public/specimens/'+s.slug+'.motion.json')).digest('hex')||models[s.key].encryptedHash!==sha)throw Error('Unexpected 3D content')
}
for(const f of readdirSync('public/specimens')){
 if(!['atlas.css','atlas.js','THREE-LICENSE.txt','viewer.js'].includes(f)&&!species.some(s=>f===s.slug+'.atlas'||f===s.slug+'.webp'||f===s.slug+'.motion.json'))throw Error('Unapproved supplemental material')
}
