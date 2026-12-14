const $=id=>document.getElementById(id), cn=document.documentElement.lang==='zh-CN',t=(en,zh)=>cn?zh:en
const stage=document.querySelector('.stage'),dialog=document.querySelector('dialog'),panel=$('panel')
async function show(){
 const still=$('still'),note=$('loading'),play=$('play'),seek=$('seek')
 play.disabled=seek.disabled=true
 document.querySelectorAll('[data-track]').forEach(b=>b.disabled=true)
 let view=null,disposed=false
 const fallback=()=>{
  if(disposed)return
  disposed=true;document.querySelectorAll('[data-track]').forEach(b=>b.disabled=true)
  $('model').hidden=true
  try{view?.dispose()}catch{}
  stage.classList.remove('in-habitat','interactive');stage.querySelector('.habitat-tools').hidden=stage.querySelector('.encounters').hidden=true;still.hidden=false;note.hidden=false;$('motion').disabled=true;note.textContent=t('Still image · 3D unavailable','当前设备仅显示静帧');play.disabled=seek.disabled=true}
 try{
  const motion=$('motion'),now=$('now')
  const [{createViewer,playbackOrder},tracks]=await Promise.all([import('/specimens/viewer.js?v=30'),fetch(stage.dataset.file.replace(/\.glb$/,'.motion.json')).then(r=>r.json())])
  const program=playbackOrder(Array.from(motion.options).slice(1),item=>item.value,Object.keys(tracks))
  let order=[],cursor=0,auto=true,env=get('habitat',true)!==false
  const slots=Object.fromEntries(program.map(o=>[o.value,o.dataset.slot]))
  const environmentButtons=stage.querySelector('.habitat-tools'),encounters=stage.querySelector('.encounters')
  function renderMode(){
   stage.classList.toggle('in-habitat',env)
   $('nature').setAttribute('aria-pressed',String(env));$('plain').setAttribute('aria-pressed',String(!env))
   encounters.hidden=!env
  }
  function changeMode(value){
   env=value;put('habitat',env,true);renderMode();view.environment(env)
  }
  function interact(slot,name){
   const option=program.find(a=>name?a.value===name:a.dataset.slot===slot)
   if(!option||motion.disabled)return
   motion.value=option.value;motion.onchange()
  }
  function cue(play=true){
   const item=program[cursor]
   note.hidden=!auto||cursor>0
   now.textContent=(auto?(cursor+1)+' / '+program.length+'   ·   ':t('Loop','单段循环'))+(auto?item.textContent:'')
   $('offer').setAttribute('aria-pressed',String(item.dataset.slot==='food'))
   $('water').setAttribute('aria-pressed',String(item.dataset.slot==='water'))
   view.select(order[cursor],play,auto,order[(cursor+1)%order.length])
  }
  function next(){
   if(auto){cursor=(cursor+1)%program.length;cue()}
  }
  let last=null
  view=createViewer($('model'),({playing,position,duration})=>{
   seek.value=duration?position/duration*1000:0
   $('clock').textContent=(position||0).toFixed(1)+' s'
   if(last===playing)return
   last=playing;play.querySelector('path').setAttribute('d',playing?'M6 4h4v16H6ZM14 4h4v16h-4Z':'M7 4l13 8-13 8Z')
   play.title=playing?t('Pause','暂停'):t('Play','播放')
   play.setAttribute('aria-label',play.title)
  },fallback,tracks,next,{group:stage.dataset.group,slots,enabled:env,interact,unavailable(){
   env=false;renderMode();$('nature').disabled=true;$('nature').title=t('Habitat unavailable','当前设备不支持栖境')
  }})
  const clips=await view.load(stage.dataset.file,stage.dataset.id,()=>{})
  if(disposed||!clips?.length)throw Error()
  still.hidden=true;note.textContent=t(narrow.matches?'Drag · Pinch to zoom':'Drag to rotate · Pinch to zoom','拖动旋转 · 双指缩放')
  play.disabled=seek.disabled=false
  order=program.map(option=>clips.findIndex(c=>c.name===option.value))
  if(order.length!==clips.length||order.some(i=>i<0)||new Set(order).size!==order.length)throw Error('Invalid playlist')
  cue(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  motion.disabled=false
  const quick=Array.from(document.querySelectorAll('[data-track]'))
  motion.onchange=()=>{
   auto=motion.value==='*';cursor=auto?0:program.findIndex(item=>item.value===motion.value);cue()
   for(const btn of quick){
    const chosen=btn.dataset.track===motion.value
    btn.setAttribute('aria-pressed',String(chosen))
    if(chosen){
     const bar=btn.parentElement,box=btn.getBoundingClientRect(),frame=bar.getBoundingClientRect()
     if(box.left<frame.left||box.right>frame.right)bar.scrollLeft+=box.left-frame.left-(frame.width-box.width)/2
    }
   }
  }
  for(const btn of quick){btn.disabled=false;btn.onclick=()=>{motion.value=btn.dataset.track;motion.onchange()}}
  stage.classList.add('interactive');environmentButtons.hidden=false;renderMode()
  $('nature').onclick=()=>changeMode(true);$('plain').onclick=()=>changeMode(false)
  $('offer').onclick=()=>interact('food');$('water').onclick=()=>interact('water')
  play.onclick=()=>view.toggle()
  seek.oninput=()=>view.seek(Number(seek.value)/1000)
  $('restore').onclick=()=>view.reset()
  function setExpanded(big){
   stage.classList.toggle('large',big)
   const b=$('expand')
   b.setAttribute('aria-pressed',String(big))
   b.title=big?t('Exit full screen','退出全屏'):t('Full screen','全屏')
   b.setAttribute('aria-label',b.title)
  }
  $('expand').onclick=()=>setExpanded(!stage.classList.contains('large'))
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setExpanded(false)})
  narrow.addEventListener('change',()=>{if(narrow.matches&&rootPage)setExpanded(false)})
 }catch{fallback()}
}
// Keep desktop discovery and the mobile catalogue on the same linkable species pages.
const narrow=matchMedia('(max-width: 899px)'),rootPage=document.body.classList.contains('browse')
const tiles=[...document.querySelectorAll('.animal-tile')],shelf=$('shelf'),find=$('find'),sort=$('sort'),rail=$('groups')
const filterButtons=[...rail.querySelectorAll('button')],stars=[...document.querySelectorAll('.star')]
const active=stage.dataset.id,byKey=new Map(tiles.map(el=>[el.dataset.key,el]))
const clean=s=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').trim()
const catalogue=tiles.map((el,n)=>({el,n,key:el.dataset.key,group:el.dataset.group,words:clean(el.dataset.search),name:el.querySelector('strong').textContent,count:Number(el.dataset.clips),url:el.querySelector('a').href}))
let started=false
const mountModel=()=>{if(!started&&(!rootPage||!narrow.matches)){started=true;show()}}
mountModel();narrow.addEventListener('change',mountModel)
const get=(id,local=false)=>{try{return JSON.parse((local?localStorage:sessionStorage).getItem('atlas.v2.'+id))}catch{return null}}
const put=(id,o,local=false)=>{try{(local?localStorage:sessionStorage).setItem('atlas.v2.'+id,JSON.stringify(o))}catch{}}
const kept=get('saved',true)
const saved=new Set(Array.isArray(kept)?kept.filter(k=>byKey.has(k)):[])
const key='position.'+(cn?'zh':'en'),prev=get(key)||{},resume=Date.now()-Number(prev.at)<1000*60*60*4
const collator=new Intl.Collator(cn?'zh-CN':'en',{sensitivity:'base',numeric:true})
let group=resume&&filterButtons.some(b=>b.dataset.filter===prev.group)?prev.group:'all'
let compact=get('compact',true)===true
if(resume&&typeof prev.q==='string')find.value=prev.q.slice(0,128)
sort.value=get('sort',true)||'recommended'
if(sort.selectedIndex<0)sort.selectedIndex=0
let mobileY=resume?Number(prev.mobile)||0:0
function keep(){
 if(!rootPage&&narrow.matches)return
 if(rootPage&&narrow.matches)mobileY=scrollY
 put(key,{q:find.value,group,rail:rail.scrollLeft,at:Date.now(),mobile:mobileY,desk:narrow.matches?prev.desk:shelf.scrollTop})
}
const syncStars=()=>{
 for(const b of stars){
  const k=b.dataset.key,on=saved.has(k)
  b.setAttribute('aria-pressed',String(on))
  b.title=(on?t('Unsave ','取消收藏 '):t('Save ','收藏 '))+byKey.get(k).querySelector('strong').textContent
  b.setAttribute('aria-label',b.title)
 }
}
function layout(){
 shelf.classList.toggle('as-list',compact)
 $('as-grid').setAttribute('aria-pressed',String(!compact))
 $('as-list').setAttribute('aria-pressed',String(compact))
}
function order(){
 const kind=sort.value
 catalogue.sort((a,b)=>(kind==='name'?collator.compare(a.name,b.name):kind==='latest'?b.n-a.n:kind==='clips'?b.count-a.count:0)||a.n-b.n)
 shelf.append(...catalogue.map(r=>r.el))
}
function filter(reset=false){
 const terms=clean(find.value).split(/\s+/)
 const visible=[]
 for(const r of catalogue){
  const inGroup=group==='all'||(group==='saved'?saved.has(r.key):group===r.group)
  r.el.hidden=!(inGroup&&terms.every(word=>r.words.includes(word)))
  if(!r.el.hidden)visible.push(r)
 }
 for(const b of filterButtons)b.setAttribute('aria-pressed',String(group===b.dataset.filter))
 const n=visible.length
 $('hits').textContent=(n===tiles.length?n:n+' / '+tiles.length)+t(' models',' 个模型')
 $('nothing').hidden=n!==0
 $('empty-text').textContent=group==='saved'&&!saved.size?t('Tap the heart to save a species on this device.','点爱心即可收藏到这台设备'):t('No matching species','没有匹配的动物')
 const idx=visible.findIndex(r=>r.key===active)
 $('ordinal').textContent=(idx<0?'–':idx+1)+' / '+n
 for(const [name,dir] of [['before',-1],['after',1]]){
  const el=$(name),r=n?visible[idx<0?(dir>0?0:n-1):(idx+dir+n)%n]:null
  if(!r||r.key===active){el.removeAttribute('href');el.setAttribute('aria-disabled','true');el.title=''}
  else{el.href=r.url;el.removeAttribute('aria-disabled');el.title=r.name}
 }
 if(reset){
  shelf.scrollTop=0
  if(rootPage&&narrow.matches&&scrollY>$('collection').offsetTop)window.scrollTo({top:$('collection').offsetTop,behavior:'instant'})
 }
}
function center(){
 const el=byKey.get(active)
 if(!narrow.matches&&!el.hidden){
  const a=el.getBoundingClientRect(),b=shelf.getBoundingClientRect()
  if(a.top<b.top||a.bottom>b.bottom)shelf.scrollTop+=a.top-b.top-(b.height-a.height)/2
 }
}
function more(){
 const b=$('more-groups'),end=rail.scrollWidth-rail.clientWidth
 b.hidden=end<4
 const back=rail.scrollLeft>=end-3
 b.classList.toggle('back',back)
 b.setAttribute('aria-label',back?t('First groups','回到首个类群'):t('More groups','更多类群'))
}
$('more-groups').onclick=()=>rail.scrollTo({left:$('more-groups').classList.contains('back')?0:rail.scrollLeft+rail.clientWidth*.76,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
rail.onscroll=more
for(const b of filterButtons)b.onclick=()=>{
 group=b.dataset.filter
 if(group==='all')find.value=''
 filter(true)
 const diff=b.getBoundingClientRect().left-rail.getBoundingClientRect().left
 if(diff<1||diff+b.offsetWidth>rail.clientWidth)rail.scrollBy({left:diff-(rail.clientWidth-b.offsetWidth)/2,behavior:'smooth'})
}
for(const b of stars)b.onclick=()=>{
 const k=b.dataset.key
 if(saved.has(k))saved.delete(k);else saved.add(k)
 put('saved',[...saved],true);syncStars();filter()
}
$('as-list').onclick=$('as-grid').onclick=e=>{
 compact=e.currentTarget.id==='as-list';put('compact',compact,true);layout();filter(true);center()
}
$('clear-find').onclick=()=>{group='all';find.value='';rail.scrollLeft=0;filter(true)}
find.oninput=()=>filter(true)
find.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){
  const match=catalogue.find(r=>!r.el.hidden)
  if(match){e.preventDefault();match.el.querySelector('a').click()}
 }
}
sort.onchange=()=>{put('sort',sort.value,true);order();filter(true)}
window.addEventListener('pagehide',keep)
document.addEventListener('click',e=>{if(e.target.closest('a[href]'))keep()},true)
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.target.closest('#model')||dialog.open||stage.classList.contains('large')||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,select,button,a'))return
 if(e.key==='/'&&(!narrow.matches||rootPage)){e.preventDefault();find.focus()}
 if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&(!narrow.matches||!rootPage)){
  const a=$(e.key==='ArrowLeft'?'before':'after')
  if(a.hasAttribute('href')){e.preventDefault();a.click()}
 }
})
layout();order();syncStars();filter()
requestAnimationFrame(()=>{
 if(resume){shelf.scrollTop=Number(prev.desk)||0;rail.scrollLeft=Number(prev.rail)||0}
 if(narrow.matches&&rootPage&&resume&&mobileY>0)scrollTo({top:mobileY,behavior:'instant'})
 if(!rootPage||!resume)center()
 more()
})
window.addEventListener('resize',more)
window.addEventListener('pageshow',e=>{if(e.persisted){
 const list=get('saved',true)
 if(Array.isArray(list)){saved.clear();for(const k of list)if(byKey.has(k))saved.add(k)}
 syncStars();filter()
}})
const node=(tag,txt='',cls='')=>{const el=document.createElement(tag);el.textContent=txt;el.className=cls;return el}
const showError=e=>$('notice').textContent=e.message
function button(txt,fn,cls=''){
 const b=node('button',txt,cls)
 b.onclick=async()=>{b.disabled=true;$('notice').textContent='';try{await fn()}catch(e){showError(e)}finally{b.disabled=false}}
 return b
}
function field(text,max,initial='',large=false){
 const box=node('label',text),input=node(large?'textarea':'input')
 input.maxLength=max;input.value=initial;if(large)input.rows=5
 box.append(input);return {box,input}
}
const errors={signin:t('Please sign in again.','请重新登录。'),alias:t('Use 2–32 letters, numbers, spaces, underscores, dots or hyphens.','请用 2 至 32 个文字、数字、空格、下划线、点或短横线。'),limited:t('Contribution access is limited.','该账号的提交权限受到限制。'),invalid:t('Use a species name and 8–1000 characters of detail.','请填写物种名称和 8 至 1000 字的说明。'),duplicate_or_limit:t('Already submitted, or 10 submissions in the last 24 hours.','建议重复，或过去 24 小时内已提交 10 条。'),stale:t('Already reviewed or ineligible.','已处理或不可自行审核。'),decision:t('Include a review note.','请填写审核意见。')}
async function call(path,body){
 const r=await fetch('/api/field/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const v=await r.json()
 if(!r.ok)throw Error(errors[v.error]||t('Service unavailable. Try again later.','服务暂时无法使用，请稍后再试。'))
 return v
}
function auth(out=false,mode='me'){
 const a=node('a',out?t('Sign out','退出登录'):t('Sign in with ChatGPT','使用 ChatGPT 登录'),out?'':'cta')
 a.href=(out?'/signout-with-chatgpt':'/signin-with-chatgpt')+'?return_to='+encodeURIComponent(location.pathname+(out?'':'?panel='+mode));a.target='_top'
 return a
}
function header(title){
 leave()
 if(!dialog.open)dialog.showModal()
 panel.replaceChildren();$('panel-title').textContent=title;$('notice').textContent=''
 dialog.scrollTop=0
}
const title=t('My profile','个人中心'),revise=t('Create a variant','创建修改版'),add=t('New model','新增模型')
function nickname(res,mode){
 const {box,input}=field(t('Nickname','昵称'),32,res.me?.alias)
 panel.append(box,button(res.registered?t('Save nickname','保存昵称'):t('Create profile','创建个人资料'),async()=>{
  await call('profile',{alias:input.value})
  await open(mode);$('notice').textContent=t('Profile saved.','个人资料已保存。')
 },'cta'))
}
function note(row){
 const item=node('article')
 item.append(node('small',new Date(row.created).toLocaleDateString(cn?'zh-CN':'en-US')+' · '+(row.kind==='add'?add:revise)+(row.version?' · '+row.version.slice(0,8):'')),node('h3',row.subject),node('p',row.note))
 if(row.state)item.append(node('strong',({pending:t('Pending','待审核'),declined:t('Not accepted','未采纳'),accepted:t('Accepted','已采纳')})[row.state]))
 if(row.decision)item.append(node('p',row.decision))
 return item
}
async function manage(tab,offset=0){
 const r=await call('manage?tab='+tab+'&offset='+offset)
 const list=tab==='members'
 header(list?t('Members','用户管理'):t('Review queue','建议审核'))
 panel.append(button(title,()=>open('me')),button(list?t('Review queue','建议审核'):t('Members','用户管理'),()=>manage(list?'queue':'members')))
 for(const row of r.items){
  if(list){
   const item=node('article'),limited=row.status==='limited'
   item.append(node('h3',row.alias),node('small',row.id.slice(0,12)+' · '+row.total+t(' submissions',' 条建议')+' · '+(limited?t('Limited','受限'):t('Active','正常'))),node('br'))
   item.append(button(limited?t('Restore access','恢复提交'):t('Limit submissions','限制提交'),async()=>{
    if(!confirm(t('Change contribution access for ','修改此用户的提交权限 ')+row.alias+'?'))return
    await call('access',{id:row.id,action:limited?'active':'limited'});await manage(tab,offset)
   }))
   panel.append(item)
  }else{
   const item=note(row),decision=field(t('Response visible to author','给建议人的回复'),250)
   item.append(node('small',row.alias),decision.box)
   for(const action of ['accepted','declined'])item.append(button(action==='accepted'?t('Accept','采纳'):t('Decline','不采纳'),async()=>{
    await call('moderate',{id:row.id,action,decision:decision.input.value});await manage(tab,offset)
   }))
   panel.append(item)
  }
 }
 if(!r.items.length)panel.append(node('p',t('Nothing here yet.','暂无记录。')))
 if(offset)panel.append(button(t('Previous','上一页'),()=>manage(tab,offset-25)))
 if(r.more)panel.append(button(t('Next','下一页'),()=>manage(tab,offset+25)))
}
async function open(mode){
 header(({me:title,add,revise})[mode])
 panel.append(node('p',t('Loading…','读取中…')))
 try{
  const r=await call('me')
  panel.replaceChildren()
  if(!r.signedIn){
   panel.append(node('p',t('Sign in to create, preview and manage your private models.','登录后可以新增模型、制作修改版和管理个人资产。')),auth(false,mode))
   return
  }
  if(!r.registered){
   panel.append(node('p',t('Choose a nickname. We store a site identifier, your nickname and suggestions. Your private models are processed by our production service.','请选择昵称。本站保存站内标识、昵称和提交内容，由制作服务处理模型请求。')))
   nickname(r,mode);panel.append(auth(true));return
  }
  if(r.me.status==='limited')panel.append(node('p',errors.limited))
  if(mode!=='me'&&r.me.status==='active')return newDraft(mode)
  await assets(r.me.status==='active')
  if(r.me.status==='active')nickname(r,'me')
  if(r.admin)panel.append(button(t('Review queue','建议审核'),()=>manage('queue')),button(t('Members','用户管理'),()=>manage('members')))
  panel.append(node('h3',t('Achievements','我的成就')),node('p',r.stats.total+t(' submitted · ',' 条建议 · ')+r.stats.accepted+t(' accepted',' 条采纳')))
  const award=node('div','','award')
  const medals=cn?[['第一条笔记','首次提交'],['细心观察者','首次获采纳'],['跨物种观察者','3 种动物获采纳'],['资深贡献者','累计采纳 10 条']]:[['First note','First submission'],['Observer','First acceptance'],['Naturalist','Accepted for 3 species'],['Contributor','10 accepted suggestions']]
  r.badges.forEach((earned,i)=>{
   const card=node('div','',earned?'earned':'')
   card.append(node('strong',medals[i][0]),node('small',medals[i][1]),node('small',earned?t('Earned','已获得'):t('Locked','未获得')))
   award.append(card)
  })
  panel.append(award,node('h3',t('Recent submissions','近期建议')))
  if(!r.items.length)panel.append(node('p',t('No suggestions yet.','还没有提交建议。')))
  for(const item of r.items)panel.append(note(item))
  const code=node('details')
  code.append(node('summary',t('Site profile ID','站内用户编号')),node('small',r.uid))
  panel.append(code,auth(true))
 }catch(e){panel.replaceChildren();showError(e)}
}
let privateView,poll,epoch=0
const leave=()=>{epoch++;clearTimeout(poll);privateView?.dispose();privateView=null}
dialog.addEventListener('close',leave)
const textureWarn=t('Use a clear PNG, JPEG or WebP, 32–4096 px per side. The converted PNG must be under 5 MB.','请使用每边 32–4096 像素的 PNG、JPEG 或 WebP，转为 PNG 后不超过 5 MB。')
const alerts={brief:t('Check the form, action, body part and image permission.','请检查形态、动作、部位和贴图授权。'),texture:textureWarn,size:textureWarn,missing:t('This version is unavailable.','找不到这个版本。'),rights:t('Confirm permission to share the textured model.','请确认允许公开带贴图的模型。'),duplicate_or_limit:t('Duplicate, or reached 3 active / 10 daily requests.','已提交相同内容，或达到同时 3 个、每天 10 个的上限。')}
async function studio(path,body){
 const res=await fetch('/api/studio/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const r=await res.json()
 if(!res.ok)throw Error(alerts[r.error]||errors[r.error]||t('Please retry later.','请稍后再试。'))
 return r
}
const labels={
 task:{new:['New model','新增模型'],variant:['Life stage or form','增加形态'],surface:['Texture or colour','修改贴图或颜色'],shape:['Anatomy or proportions','修改结构或比例'],pose:['Add a pose','增加静态姿态'],motion:['Add an animation','增加连续动作'],correction:['Correct an issue','修正现有问题']},
 stage:{unspecified:['Unspecified','不限定'],hatchling:['Newborn or hatchling','新生或初孵'],juvenile:['Juvenile','幼年'],adult:['Adult','成年'],senior:['Older adult','老年']},
 sex:{any:['Unspecified','不限定'],female:['Female','雌性'],male:['Male','雄性']},
 reason:{reference:['New observation','补充观察记录'],anatomy:['Anatomical accuracy','解剖或比例偏差'],colour:['Colour or pattern','颜色或花纹差异'],behaviour:['Behaviour or movement','行为或动作差异'],other:['Other','其他原因']},
 region:{full:['Whole animal','全身'],head:['Head','头部'],body:['Body','躯干'],limbs:['Limbs','四肢'],wings:['Wings','翅膀'],tail:['Tail','尾部'],custom:['Another part','自定义部位']},
 view:{side:['Side','侧面'],front:['Front','正面'],dorsal:['Top','背面俯视'],detail:['Detail','局部特写'],uv:['UV map','UV 展开图']}
}
function choices(name,options,selected){
 const box=node('label',name),input=node('select')
 for(const [key,ls] of Object.entries(options))input.add(new Option(t(...ls),key))
 if(selected)input.value=selected
 box.append(input);return {box,input}
}
function consent(words){
 const box=node('label','','consent'),input=node('input');input.type='checkbox';box.append(input,document.createTextNode(words));return {box,input}
}
function newDraft(kind,parent){
 const fresh=kind==='add'
 header(fresh?add:revise)
 const name=field(t('Species name','物种名称'),80,fresh?'':parent?.subject||$('main').dataset.species)
 name.input.readOnly=!fresh
 const tasks={...labels.task};delete tasks.new
 const task=choices(t('What to change','修改类型'),fresh?{new:labels.task.new}:tasks,'shape')
 if(fresh){task.input.value='new';task.box.hidden=true}
 const stage=choices(t('Life stage','生长阶段'),labels.stage),sex=choices(t('Sex','性别'),labels.sex)
 const form=field(t('Form, age or seasonal variation','具体形态、年龄或季节变化'),120)
 form.input.placeholder=t('e.g. adult in breeding plumage','例如，3 岁、繁殖羽、冬毛')
 const reason=choices(t('Reason','提交原因'),labels.reason)
 const action=field(t('Requested pose or movement','姿态或动作要求'),140)
 const body=field(t('Your observations and intended change · 8–1000 characters','观察依据、期望效果和保留内容 · 8–1000 字'),1000,'',true)
 const region=choices(t('Target area','作用部位'),labels.region),part=field(t('Name the part','具体部位'),70)
 const view=choices(t('Texture view','贴图角度'),labels.view)
 const upload=node('label',t('Your texture · optional','使用自己的贴图 · 可选')),file=node('input')
 file.type='file';file.accept='image/png,image/jpeg,image/webp';upload.append(file)
 const consentImage=consent(t('I have the right to use this image and allow it to be processed for this model.','我有权使用这张图，并允许工坊为本模型处理它。'))
 const thumb=node('img','','upload-preview'),controls=node('div'),info=node('small')
 let texture,revision=0,invalidFile=false
 const reset=(keep=false)=>{invalidFile=false;revision++;texture=null;thumb.removeAttribute('src');controls.hidden=true;consentImage.input.checked=false;info.textContent=textureWarn;if(keep!==true)file.value=''}
 controls.append(thumb,button(t('Remove image','移除贴图'),reset),view.box,consentImage.box)
 reset()
 file.onchange=async()=>{
  const img=file.files?.[0];$('notice').textContent='';reset(true);if(!img)return
  const n=revision
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(img.type)||img.size>16*1024*1024)throw Error()
   const bmp=await createImageBitmap(img)
   try{
    if(n!==revision)return
    const c=node('canvas');c.width=bmp.width;c.height=bmp.height
    if(Math.min(c.width,c.height)<32||Math.max(c.width,c.height)>4096)throw Error()
    c.getContext('2d').drawImage(bmp,0,0)
    const uri=c.toDataURL('image/png')
    if(uri.length>6990530||!uri.startsWith('data:image/png;base64,'))throw Error()
    texture=uri.split(',')[1];thumb.src=uri;controls.hidden=false;info.textContent=c.width+' × '+c.height+' px · '+Math.ceil(texture.length*0.75/1024)+' KB'
   }finally{bmp.close()}
  }catch{if(n===revision){reset();invalidFile=true;controls.hidden=false;info.textContent=t('Image not attached. ','贴图未添加。')+textureWarn;showError(Error(info.textContent))}}
 }
 const update=()=>{
  const a=task.input.value
  part.box.hidden=region.input.value!=='custom'
  action.box.hidden=!['new','motion','pose','correction'].includes(a)
  action.input.placeholder=a==='pose'?t('e.g. raised forefoot, head turned','例如，抬起右前足，回头望向左侧'):t('e.g. lower head, drink, lift head','例如，低头、喝水、抬头')
  body.input.placeholder=a==='surface'?t('Explain how to apply the texture and what to preserve','说明贴图的范围及哪些原有花纹需要保留'):t('Describe what you observed, any references and what you expect','例如，幼体腿部应更短，保留原有斑纹和走路动作。可附参考来源。')
 }
 task.input.onchange=region.input.onchange=update;update()
 const pair=(a,b)=>{const row=node('div','','studio-pair');row.append(a,b);return row}
 const save=button(t('Queue private model','生成到个人资产'),async()=>{
  if(invalidFile||file.files?.length&&!texture)throw Error(textureWarn)
  const details={task:task.input.value,stage:stage.input.value,sex:sex.input.value,form:form.input.value,reason:reason.input.value,action:action.box.hidden?'':action.input.value,region:region.input.value,regionLabel:part.box.hidden?'':part.input.value,view:view.input.value,rights:consentImage.input.checked}
  if(texture&&!details.rights)throw Error(t('Confirm permission to use the image.','请先确认贴图使用授权。'))
  if((details.task==='variant'&&!details.form.trim())||(['motion','pose'].includes(details.task)&&!details.action.trim())||(details.region==='custom'&&!details.regionLabel.trim()))throw Error(alerts.brief)
  const requested=await studio('request',{kind,subject:name.input.value,note:body.input.value,details,texture,parent:parent?.id})
  await open('me');if(panel.querySelector('[data-order="'+requested.id+'"]')?.dataset.state!=='queued')return;$('notice').textContent=t('Queued. It is safe to close this page.','已排队，可以离开页面。完成后会在个人资产中通知你。')
 },'cta')
 panel.append(node('p',t('Only you can open the result. Applying to the library is a separate step.','生成结果仅你可见。预览满意后，再决定是否申请入库。')))
 if(parent)panel.append(node('small',t('Based on your version ','基于你的版本 ')+parent.display_hash.slice(0,10)))
 panel.append(name.box,task.box,pair(stage.box,sex.box),form.box,reason.box,action.box,region.box,part.box,body.box,upload,info,controls,node('p',t('The encrypted image is processed by the production service. Do not include personal data.','贴图加密保存，供制作服务处理。请勿上传含个人信息的图片。')),save,button(title,()=>open('me')))
}
const statuses={queued:['Queued','排队中'],building:['In production','制作中'],private:['Ready for preview','等待你预览'],declined:['Not accepted','未通过'],appealed:['In human review','人工复核中'],accepted:['In the collection','已入库'],failed:['Generation failed','生成失败']}
function describe(row){
 const spec=JSON.parse(row.brief)
 return [t(...labels.task[spec.task]),spec.stage!=='unspecified'&&t(...labels.stage[spec.stage]),spec.sex!=='any'&&t(...labels.sex[spec.sex]),spec.form,t(...labels.reason[spec.reason]),spec.action,spec.regionLabel||t(...labels.region[spec.region]),row.texture_hash&&t(...labels.view[spec.view]),row.texture_hash&&t('Custom texture','自带贴图')].filter(Boolean).join(' · ')
}
async function review(row,human=false){
 header(row.subject)
 const session=epoch
 const back=human?appeals:()=>open('me')
 const id=row.id,stage=node('div','','personal-model'),status=node('p',t('Loading 3D…','载入模型中…'))
 stage.tabIndex=0
 panel.append(button(human?t('Appeals','申诉列表'):title,back),stage,status)
 try{
  const [{createViewer,playbackOrder},r]=await Promise.all([import('/specimens/viewer.js?v=30'),studio('tracks?id='+id)])
  if(session!==epoch)return
  const tracks=Object.fromEntries(r.tracks.map(a=>[a.key,a]))
  const select=choices(t('Animation','动作'),{'*':['Play all','全部串播'],...Object.fromEntries(r.tracks.map(a=>[a.key,[a.key.replaceAll('_',' '),a.label]]))})
  const play=button('',()=>view.toggle())
  const program=playbackOrder(r.tracks)
  let i=0,order
  function cue(){
   const x=program[i]
   status.textContent=(i+1)+' / '+order.length+' · '+(cn?x.label:x.key.replaceAll('_',' '))
   view.select(order[i],true,select.input.value==='*',order[(i+1)%order.length])
  }
  const view=privateView=createViewer(stage,({playing})=>play.textContent=playing?t('Pause','暂停'):t('Play','播放'),()=>status.textContent=t('Preview unavailable','预览不可用'),tracks,()=>{i=(i+1)%order.length;cue()})
  const clips=await view.load('/api/studio/model?id='+id,id,()=>{})
  if(!clips||session!==epoch)return
  order=program.map(x=>clips.findIndex(c=>c.name===x.key))
  select.input.onchange=()=>{i=Math.max(0,program.findIndex(x=>x.key===select.input.value));cue()};cue()
  panel.append(select.box,play,button(t('Reset view','视角复位'),()=>view.reset()),node('p',describe(row)),node('p',row.note),node('small',t('Version ','版本 ')+r.hash.slice(0,10)))
  if(row.decision)panel.append(node('p',row.decision))
  if(human){
   panel.append(node('h3',t('Appeal','申诉内容')),node('p',row.appeal))
   const feedback=field(t('Explain your decision · 5–300 characters','复核理由 · 5–300 字'),300,'',true)
   panel.append(feedback.box)
   for(const action of ['accept','reject'])panel.append(button(action==='accept'?t('Accept into library','通过并入库'):t('Uphold rejection','维持驳回'),async()=>{
    await studio('decide',{id,action,reason:feedback.input.value});await appeals()
   }))
   return
  }
  panel.append(node('br'),button(t('Create another version','基于此版本修改'),()=>newDraft('revise',row)))
  if(row.state==='private'){
   const agreement=consent(t('I authorize inclusion in the collection and public display of this version, including its textures.','我确认有权将此版本及所含贴图纳入资产库并公开展示。'))
   panel.append(node('p',t('Apply only after you have reviewed the form and animations. Originals and notes remain private.','请先检查形体和动作。申请后会自动审核，上传原图和说明不会公开。')),agreement.box,button(t('Apply to library','申请入库'),async()=>{
    if(!agreement.input.checked)throw Error(alerts.rights)
    const result=await studio('submit',{id,hash:r.hash,allowTexture:true})
    await open('me');$('notice').textContent=result.decision
   },'cta'))
  }else if(row.state==='declined'&&!row.appeal){
   const appeal=field(t('Why should a person reconsider? · 8–600 characters','请说明申诉依据 · 8–600 字'),600,'',true)
   panel.append(appeal.box,node('p',t('The reviewer will see your version and notes.','人工复核人员可以查看此版本和说明。')),button(t('Request human review','申请人工复核'),async()=>{await studio('appeal',{id,reason:appeal.input.value});await open('me')}))
  }
  if(!row.seen)await studio('read',{id})
 }catch(e){if(epoch===session)status.textContent=t('Preview unavailable. Please try again.','预览暂不可用，请稍后再试。')}
}
async function appeals(){
 header(t('Appeals','模型申诉'))
 const inbox=await studio('appeals')
 panel.append(button(title,()=>open('me')))
 if(!inbox.items.length)panel.append(node('p',t('No appeals.','暂无申诉。')))
 for(const item of inbox.items){
  const card=node('article')
  card.append(node('h3',item.subject),node('p',item.appeal),button(t('Review','查看模型并复核'),()=>review(item,true)))
  panel.append(card)
 }
}
async function assets(active){
 const container=node('section','','my-assets'),session=epoch
 panel.append(container)
 let page=0
 async function refresh(){
  clearTimeout(poll)
  if(session!==epoch)return
  const data=await studio('mine?page='+page)
  if(session!==epoch)return
  const {items,stats,admin}=data
  container.replaceChildren(node('h3',t('My models','个人资产')),node('small',data.totals.total+t(' versions · ',' 个版本 · ')+stats.n+t(' accepted',' 已入库')),node('br'))
  if(active)container.append(button(add,()=>newDraft('add'),'cta'))
  container.append(button(t('Refresh','刷新'),refresh))
  if(admin&&active)container.append(button(t('Review appeals','处理申诉'),appeals))
  $('account').classList.toggle('has-news',data.totals.unread>0)
  if(!items.length)container.append(node('p',t('Your model requests and results appear here.','在图鉴中创建修改版，或从这里新增物种。生成进度和结果会显示在这里。')))
  const waiting=items.some(a=>['queued','building','appealed'].includes(a.state))
  if(waiting)container.append(node('p',t('Checks for updates every 20 seconds. You can return later.','每 20 秒自动刷新，也可以稍后回来查看。')))
  for(const row of items){
   const item=node('article'),unread=!row.seen&&!['queued','building'].includes(row.state)
   item.dataset.order=row.id;item.dataset.state=row.state
   item.append(node('small',new Date(row.updated).toLocaleString(cn?'zh-CN':'en-US')+' · v'+row.edition+' · '+(row.display_hash||row.id).slice(0,8)),node('h3',row.subject),node('strong',(unread?'● ':'')+t(...statuses[row.state]),'job-state'),node('p',describe(row)))
   const desc=node('details');desc.append(node('summary',t('Request details','查看提交说明')),node('p',row.note));if(row.source_hash)desc.append(node('small',t('Parent version ','来源版本 ')+row.source_hash.slice(0,10)));item.append(desc)
   if(row.decision)item.append(node('p',row.decision))
   if(row.display_hash)item.append(button(row.state==='declined'&&!row.appeal?t('Preview and appeal','预览与申诉'):t('Review model','查看模型与动作'),()=>review(row),'cta'))
   if(unread)item.append(button(t('Mark read','标为已读'),async()=>{await studio('read',{id:row.id});await refresh()}))
   container.append(item)
  }
  const changePage=async next=>{page=next;await refresh();dialog.scrollTop=0}
  if(page)container.append(button(t('Previous','上一页'),()=>changePage(page-1)))
  if(data.more)container.append(button(t('Next','下一页'),()=>changePage(page+1)))
  const awards=node('div','','award')
  for(const [n,label,earned] of [[t('Maker','创作者'),t('First private model','完成首个个人模型'),data.totals.built>0],[t('Contributor','共建者'),t('First model accepted','首个模型入库'),stats.n>=1],[t('Explorer','多样性探索者'),t('3 species accepted','3 个物种入库'),stats.species>=3],[t('Curator','收藏家'),t('10 accepted versions','10 个版本入库'),stats.n>=10]]){
   const card=node('div','',earned?'earned':'');card.append(node('strong',n),node('small',label),node('small',earned?t('Earned','已获得'):t('Locked','未获得')));awards.append(card)
  }
  container.append(node('h3',t('Model badges','模型徽章')),awards)
  if(waiting)poll=setTimeout(()=>refresh().catch(showError),20000)
 }
 await refresh()
}
$('close').onclick=()=>dialog.close()
$('account').onclick=()=>open('me');$('new').onclick=()=>open('add');$('revise').onclick=()=>open('revise')
const mode=new URLSearchParams(location.search).get('panel')
if(['me','add','revise'].includes(mode))open(mode)
if(!mode)call('me').then(async me=>{if(me.registered){const {totals}=await studio('mine');$('account').classList.toggle('has-news',totals.unread>0)}}).catch(()=>{})
