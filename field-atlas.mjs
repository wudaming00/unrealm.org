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
 const type=r=>cn?(labels[r.group]||({Arachnid:'蛛形动物',Mollusc:'软体动物',Arthropod:'节肢动物'}[r.group])||r.group):r.group
 const icon=(p)=>`<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`
 const button=(id,p,txt)=>`<button id="${id}" title="${txt}" aria-label="${txt}">${icon(p)}</button>`
 const facts={
 Beetle_Goliath:["https://dc0s12ea1xc9j.cloudfront.net/organisation/3/entities/files/80/MM-Factfiles-%28MR%29.pdf#page=6","Longleat",t("A male Goliath beetle can slip its forked horn under a rival and lever it off a tree. Adults feed on ripe fruit and tree sap.","雄性大王花金龟能将叉形头角伸到对手下方，把它从树上掀开。成虫会取食熟果和树液。")],
 Lynx_Eurasian:["https://animaldiversity.org/accounts/Lynx_lynx/","Animal Diversity Web",t("Black ear tufts and a wide ruff framing the cheeks help identify a Eurasian lynx. Its coat can range from grey to rusty brown.","欧亚猞猁的耳尖有一束黑毛，脸颊两侧的长毛向外展开。毛色从灰色到锈褐色都有。")],
 Tuna_PacificBluefin:["https://www.fisheries.noaa.gov/species/pacific-bluefin-tuna","NOAA Fisheries",t("Look at the pectoral fin behind the gill cover. On a Pacific bluefin its tip falls short of the second dorsal fin.","观察鳃盖后方的胸鳍。太平洋蓝鳍金枪鱼的胸鳍较短，末端还够不到第二背鳍的前缘。")],
 Lion_African:["https://animals.sandiegozoo.org/animals/lion","San Diego Zoo",t("Lionesses share the work of raising cubs. A young lion may nurse from several females in its pride.","狮群里的雌狮会共同照料幼狮。一只幼狮可以从群里几只不同的雌狮那里吃奶。")],
 Tarantula_MexicanRedknee:["https://cites.org/sites/default/files/vc-files/files/Guide-to-CITES-Tarantulas.pdf#page=64","CITES",t("The orange patches sit on the short leg segments called patellae. Their yellowish tone helps distinguish this species from similar red-kneed tarantulas.","腿上橙色的斑块位于较短的膝节。这种捕鸟蛛的膝节偏黄橙色，是辨别相似红膝种类的一个线索。")],
 "Elephant_Indian":["https://nationalzoo.si.edu/animals/asian-elephant","Smithsonian’s National Zoo",t("An Asian elephant has one finger-like projection at the tip of its trunk. It helps the animal pick up small objects.","亚洲象的鼻尖有一个指状突起，能帮助它拾起细小的东西。")],
 "Wolf_Grey":["https://www.nps.gov/yell/learn/nature/wolves.htm","Yellowstone National Park",t("A wolf pack is typically a family. Wolves work together to hunt and help care for the young.","灰狼通常以家庭为单位组成狼群，合作捕猎，也一起照顾幼崽。")],
 "Bear_EurasianBrown":["https://www.nps.gov/articles/bear-identification.htm","National Park Service",t("The raised shoulder muscles, long front claws and curved facial profile help distinguish a brown bear.","棕熊肩部肌肉隆起，前爪很长。从侧面看，额头到鼻梁之间有明显的凹陷。")],
 "Gorilla_WesternLowland":["https://www.sfzoo.org/animals-exhibits/a-to-z/western-lowland-gorilla/","San Francisco Zoo",t("A western lowland gorilla walks on all fours with the fingers curled under, resting its weight on its knuckles.","西部低地大猩猩用四肢行走时，手指向掌心弯曲，前肢用指关节支撑身体。")],
 "Ostrich_Common":["https://nationalzoo.si.edu/animals/ostrich","Smithsonian’s National Zoo",t("The ostrich has just two toes on each foot. Its powerful thighs drive its long running stride.","鸵鸟每只脚只有两趾，强壮的大腿带动双腿迈出很大的步幅。")],
 "Flamingo_Greater":["https://animaldiversity.org/accounts/Phoenicopterus_roseus/","Animal Diversity Web",t("A greater flamingo lowers its head and turns its bill upside down to filter small food particles from the water.","大红鹳低头觅食时会把弯喙倒转过来，从水中滤取细小的食物。")],
 "Frog_AmericanBull":["https://mdc.mo.gov/discover-nature/field-guide/north-american-bullfrog","Missouri Department of Conservation",t("The round disc behind the eye is the eardrum. In adult male American bullfrogs it is larger than the eye.","美洲牛蛙眼后圆形的薄膜是鼓膜。成年雄蛙的鼓膜比眼睛大。")],
 "Crocodile_Saltwater":["https://australian.museum/learn/animals/reptiles/estuarine-crocodile/","Australian Museum",t("A saltwater crocodile propels its streamlined body with a powerful tail. Bony plates lie within the skin along its back.","湾鳄用强壮的尾巴推动流线形的身体。背部皮肤里嵌着一排排骨板。")],
 "Butterfly_Monarch":["https://www.fws.gov/species/monarch-danaus-plexippus","U.S. Fish and Wildlife Service",t("Monarchs lay eggs on milkweed. After hatching, the caterpillars feed on that same plant.","帝王蝶在乳草上产卵，幼虫孵化后就以这种植物为食。")],
 "Beetle_SacredScarab":["https://www.mfab.hu/artworks/1883/","Museum of Fine Arts, Budapest",t("The sacred scarab rolls dung into a ball and moves it across the ground. Watch the hind legs turn as it backs up.","圣甲虫把粪便团成球，沿地面滚动搬运。观察它倒退时，后足如何交替拨动球面。")],
 "Jelly_Moon":["https://www.marlin.ac.uk/species/detail/2089","Marine Life Information Network",t("Four horseshoe-shaped reproductive organs show through the centre of a moon jelly’s translucent bell.","透过海月水母半透明的伞体，可以看到中央四个马蹄形的生殖腺。")],
 "Turtle_Hawksbill":["https://www.fisheries.noaa.gov/species/hawksbill-turtle","NOAA Fisheries",t("A hawksbill turtle uses its narrow, hooked beak to reach food in reef crevices. Sponges make up much of its diet in many areas.","玳瑁的喙细而弯，便于探进珊瑚礁缝隙取食。在许多海域，海绵是它的主要食物。")],
 "Viper_EasternBrown":["https://australian.museum/learn/animals/reptiles/eastern-brown-snake/","Australian Museum",t("Eastern brown snakes vary in colour. The small head merges smoothly into a slender to moderately built body.","东部拟眼镜蛇的体色变化很大，头部较小，头和颈之间的轮廓过渡平缓。")],
 "014_Red_Lionfish":["https://australian.museum/learn/animals/fishes/common-lionfish-pterois-volitans/","Australian Museum",t("A red lionfish carries long fin rays along its back and spreads its paired pectoral fins like fans.","红蓑鲉背上的鳍条细长，身体两侧的胸鳍展开时像两把扇子。")],
 "018_Ocean_Sunfish":["https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/ocean-sunfish","Monterey Bay Aquarium",t("The ocean sunfish swims by moving its tall dorsal and anal fins. Its body ends in a short rudder-like structure called a clavus.","翻车鱼靠高大的背鳍和臀鳍摆动游泳，身体后端有一片短而宽、形似舵的结构。")],
 "030_Blacktip_Reef_Shark":["https://australian.museum/learn/animals/fishes/blacktip-reef-shark-carcharhinus-melanopterus-quoy-gaimard-1824/","Australian Museum",t("The blacktip reef shark often swims in shallow water. Look for a black tip on the first dorsal fin and the lower lobe of the tail.","黑鳍礁鲨常在浅水区活动。第一背鳍和尾鳍下叶的末端都有醒目的黑色。")],
 "035_Spotted_Eagle_Ray":["https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/spotted-eagle-ray/","Florida Museum",t("Each jaw of the spotted eagle ray holds a plate of broad, flat teeth that can crush hard-shelled prey.","斑点鹰鳐的上下颌各有一排宽而扁的牙齿，连成齿板，能压碎猎物的硬壳。")],
 "040_Giant_Moray_Eel":["https://redseacreatures.com/taxon/fishes/bony-fishes/moray-eel/giant-moray","Red Sea Creatures",t("A giant moray resting in a reef crevice opens and closes its mouth to keep water moving across its gills.","巨型裸胸鳝在礁缝里停留时也会一张一合地开口，让水流持续通过鳃部。")],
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
 return heading.replace('</head>','<link rel="stylesheet" href="/specimens/atlas.css?v=13"><script type="module" src="/specimens/atlas.js?v=13"></script></head>').replace('<body id="top">','<body id="top" class="atlas">')+header(lang,page)+`<main id="main" data-species="${row.latin}">
 <div class="atlas-top"><a href="${href(lang,'species/')}">${t('Animal atlas','动物图鉴')}</a><div class="menu"><button id="new">${t('New model','新增模型')}</button><button id="account" aria-label="${t('My profile','个人中心')}">${icon('M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2')}<span>${t('My profile','个人中心')}</span></button></div></div>
 <section class="focus">${stage}<div class="story">
 <div class="eyebrow">${type(row)} · ${t("Motion study","动作研究")}</div><h1>${name}</h1><em lang="la">${row.latin}</em>
 <p class="biology">${facts?.[2]||row.naturalHistory?.[+cn]||''}</p>
 <p class="tip">${row.tip[+cn]}</p>
 <div class="references"><a href="${facts?.[0]||row.link}" rel="noreferrer">${facts?.[1]||t('Species overview','物种资料')}</a>${row.photoOnly&&facts&&row.link!==row.ref?`<a href="${row.link}" rel="noreferrer">${t('Reference photo','形态参考照')}</a>`:''}<a href="${row.ref}" rel="noreferrer">${row.photoOnly?t('Field photo','实拍照片'):t('Field footage','实拍录像')}</a></div>
 <button id="revise">${icon('M13 6l5 5M4 20l5-1L21 7l-5-5L4 14z')}${t('Create a variant','创建修改版')}</button></div></section>
 <section id="collection"><div class="listhead"><h2>${t('Explore species','浏览物种')}</h2>
 <label>${icon('M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0')}<input id="find" type="search" aria-label="${t('Search','搜索')}" placeholder="${t('Name or scientific name','中文、英文或学名')}"></label></div>
 <div class="shelf">${entries.map(r=>`<a class="specimen" href="${dest(r)}" data-search="${[r.en,r.zh,r.latin,type(r)].join(' ')}" ${r===row?'aria-current="page"':''}>
 ${models[r.key]?`<div><img src="/specimens/${r.slug}.webp" loading="lazy" alt=""><span>3D · ${programs[r.key].length}${t(' actions',' 个动作')}</span></div>`:''}
 <strong>${r[lang]}</strong><em>${r.latin}</em>${models[r.key]?'':`<small>${t('Field notes','物种笔记')}</small>`}</a>`).join('')}</div>
 <p id="nothing" hidden>${t('No matching species. Try another name.','没有匹配的物种，试试其他名称。')}</p></section>
 <footer>${row.photoOnly?t('Photographs were used to check body shape. The movements were independently reviewed without a matching video.','形体参考了实拍照片。动作经过独立复核，未与同机位录像逐帧匹配。'):t('Some movements are matched to footage. Others are reconstructions reviewed against the animal’s anatomy and behaviour.','部分动作用实拍录像匹配，其余动作按物种习性制作并独立复核。个体比例、花纹和节奏可能与实拍有差异。')} <a href="${href(lang,'credits/')}">${t('Credits','来源说明')}</a></footer></main>
 <dialog aria-labelledby="panel-title"><header><h2 id="panel-title"></h2>${button('close','M6 6l12 12M6 18L18 6',t('Close','关闭'))}</header><div id="panel"></div><p id="notice" role="status"></p></dialog></body></html>`
}


for(const s of species){
 const sha=createHash('sha256').update(readFileSync('public/specimens/'+s.slug+'.atlas')).digest('hex')
 if(models[s.key].trackHash!==createHash('sha256').update(readFileSync('public/specimens/'+s.slug+'.motion.json')).digest('hex')||models[s.key].encryptedHash!==sha)throw Error('Unexpected 3D content')
}
for(const f of readdirSync('public/specimens')){
 if(!['atlas.css','atlas.js','THREE-LICENSE.txt','viewer.js'].includes(f)&&!species.some(s=>f===s.slug+'.atlas'||f===s.slug+'.webp'||f===s.slug+'.motion.json'))throw Error('Unapproved supplemental material')
}
