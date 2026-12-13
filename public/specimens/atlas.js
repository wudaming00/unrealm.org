const $=id=>document.getElementById(id), cn=document.documentElement.lang==='zh-CN',t=(en,zh)=>cn?zh:en
const stage=document.querySelector('.stage'),dialog=document.querySelector('dialog'),panel=$('panel')
async function show(){
 const still=$('still'),note=$('loading'),play=$('play'),seek=$('seek')
 play.disabled=seek.disabled=true
 const fallback=()=>{still.hidden=false;$('motion').disabled=true;note.textContent=t('Still image · 3D unavailable','当前设备仅显示静帧');play.disabled=seek.disabled=true}
 try{
  const motion=$('motion'),now=$('now')
  const [{createViewer},tracks]=await Promise.all([import('/specimens/viewer.js?v=12'),fetch(stage.dataset.file.replace(/\.glb$/,'.motion.json')).then(r=>r.json())])
  const program=Array.from(motion.options).slice(1)
  let order=[],cursor=0,auto=true
  function cue(play=true){
   const item=program[cursor]
   now.textContent=(auto?(cursor+1)+' / '+program.length+'   ·   ':'')+item.textContent
   view.select(order[cursor],play,auto)
  }
  function next(){
   if(auto){cursor=(cursor+1)%program.length;cue()}
  }
  let last=null
  const view=createViewer($('model'),({playing,position,duration})=>{
   seek.value=duration?position/duration*1000:0
   $('clock').textContent=(position||0).toFixed(1)+' s'
   if(last===playing)return
   last=playing;play.querySelector('path').setAttribute('d',playing?'M6 4h4v16H6ZM14 4h4v16h-4Z':'M7 4l13 8-13 8Z')
   play.title=playing?t('Pause','暂停'):t('Play','播放')
   play.setAttribute('aria-label',play.title)
  },fallback,tracks,next)
  const clips=await view.load(stage.dataset.file,stage.dataset.id,()=>{})
  if(!clips?.length)throw Error()
  still.hidden=true;note.textContent=t('Drag to rotate · Pinch to zoom','拖动旋转 · 双指缩放')
  play.disabled=seek.disabled=false
  order=program.map(option=>clips.findIndex(c=>c.name===option.value))
  if(order.length!==clips.length||order.some(i=>i<0)||new Set(order).size!==order.length)throw Error('Invalid playlist')
  cue(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  motion.disabled=false
  motion.onchange=()=>{auto=motion.value==='*';cursor=auto?0:motion.selectedIndex-1;cue()}
  play.onclick=()=>view.toggle()
  seek.oninput=()=>view.seek(Number(seek.value)/1000)
  $('restore').onclick=()=>view.reset()
  $('expand').onclick=()=>{const big=stage.classList.toggle('large');$('expand').setAttribute('aria-pressed',big);$('expand').title=big?t('Exit','退出'):t('Expand','全屏')}
  document.addEventListener('keydown',e=>{if(e.key==='Escape')stage.classList.remove('large')})
 }catch{fallback()}
}
if(stage)show()
$('find').oninput=e=>{
 const word=e.target.value.trim().toLowerCase()
 let count=0
 for(const el of document.querySelectorAll('.specimen')){
  el.hidden=!el.dataset.search.toLowerCase().includes(word)
  if(!el.hidden)count++
 }
 $('nothing').hidden=count!==0
}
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
 if(!dialog.open)dialog.showModal()
 panel.replaceChildren();$('panel-title').textContent=title;$('notice').textContent=''
 dialog.scrollTop=0
}
const title=t('My profile','个人中心'),revise=t('Suggest a change','提交修改建议'),add=t('Suggest a species','建议新增物种')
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
   panel.append(node('p',t('Sign in to suggest a species, propose a correction or see your contributions.','登录后可建议新增物种、提出修正，并查看自己的贡献。')),auth(false,mode))
   return
  }
  if(!r.registered){
   panel.append(node('p',t('Choose a nickname. We store a site identifier, your nickname and suggestions. Only you and reviewers see your submissions.','请选择昵称。本站保存站内标识、昵称与建议，提交内容仅你和审核人员可见。')))
   nickname(r,mode);panel.append(auth(true));return
  }
  if(r.me.status==='limited')panel.append(node('p',errors.limited))
  if(mode!=='me'&&r.me.status==='active'){
   const current=$('main').dataset.species
   const name=field(t('Species','物种'),80,mode==='revise'?current:'')
   name.input.readOnly=mode==='revise'
   const detail=field(t('Describe what to add or change and include a source if possible.','说明希望新增或修改的内容，欢迎附上参考来源。'),1000,'',true)
   panel.append(name.box,detail.box,node('small',t('8–1000 characters. Suggestions are reviewed before changes are made.','8 至 1000 字。建议经审核后再由制作人员处理。')),node('br'),button(t('Send for review','提交审核'),async()=>{
    await call('suggest',{kind:mode,subject:name.input.value,note:detail.input.value})
    await open('me');$('notice').textContent=t('Your suggestion is in review.','已提交，等待审核。')
   },'cta'),button(title,()=>open('me')))
   return
  }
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
$('close').onclick=()=>dialog.close()
$('account').onclick=()=>open('me');$('new').onclick=()=>open('add');$('revise').onclick=()=>open('revise')
const mode=new URLSearchParams(location.search).get('panel')
if(['me','add','revise'].includes(mode))open(mode)

