(() => {
 const stage=document.querySelector('[data-earth-stage]');
 const target=document.getElementById('prototype');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(!stage||!target)return;
 let approaching=false;
 document.querySelectorAll('.world-hero a[href="#prototype"],.scale-journey a[href="#prototype"]').forEach(link=>link.addEventListener('click',event=>{
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();if(approaching)return;approaching=true;
  window.UnrealmEarth?.focusMonterey();
  const enter=()=>{
   target.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
   history.replaceState(null,'','#prototype');
   const video=document.getElementById('ocean-film');
   if(video?.paused&&!reduced.matches)document.querySelector('[data-film="ocean-film"]')?.click();
   setTimeout(()=>{stage.classList.remove('is-approaching');approaching=false;},1300);
  };
  if(reduced.matches){enter();return;}
  stage.classList.add('is-approaching');setTimeout(enter,520);
 }));
 const film=document.getElementById('ocean-film');
 if(film){const observer=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting&&!film.paused)film.pause();},{threshold:0.02});observer.observe(film);}
})();
