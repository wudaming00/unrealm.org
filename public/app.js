const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('[data-film]').forEach(button=>{
 const video=document.getElementById(button.dataset.film);
 function label(playing){button.setAttribute('aria-pressed',String(playing));button.querySelector('span:first-child').textContent=playing?'Ⅱ':'▷';button.querySelector('span:last-child').textContent=playing?button.dataset.pause:button.dataset.play;video.classList.toggle('is-playing',playing);}
 button.addEventListener('click',async()=>{
  if(!video.paused){video.pause();label(false);return;}
  const source=video.querySelector('source');
  if(!source.src){source.src=source.dataset.src;video.load();}
  try{await video.play();label(true);}catch{label(false);}
 });
 video.addEventListener('pause',()=>label(false));
 document.addEventListener('visibilitychange',()=>{if(document.hidden){video.pause();label(false);}});
 reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches){video.pause();label(false);}});
});
document.querySelectorAll('[role="tablist"]').forEach(list=>{
 const tabs=Array.from(list.querySelectorAll('[role="tab"]'));
 function select(tab){tabs.forEach(item=>{const on=item===tab;item.setAttribute('aria-selected',String(on));item.tabIndex=on?0:-1;document.getElementById(item.dataset.tab).hidden=!on;});}
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>select(tab));tab.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(i+1)%tabs.length;if(event.key==='ArrowLeft')next=(i-1+tabs.length)%tabs.length;if(event.key==='Home')next=0;if(event.key==='End')next=tabs.length-1;if(next!==undefined){event.preventDefault();select(tabs[next]);tabs[next].focus();}});});
});
const dialog=document.getElementById('image-dialog');
if(dialog){
 document.querySelectorAll('[data-image]').forEach(button=>button.addEventListener('click',()=>{const image=document.getElementById('dialog-image');image.src=button.dataset.image;image.alt=button.dataset.caption;document.getElementById('dialog-caption').textContent=button.dataset.caption;dialog.showModal();}));
 dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
}
