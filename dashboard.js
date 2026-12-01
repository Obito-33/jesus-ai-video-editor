(() => {
 const $=id=>document.getElementById(id);
 const enterVideo=$('enterVideo');
 if(!enterVideo)return;
 const notify=message=>{const t=$('toast');if(t){t.textContent=message;t.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.classList.remove('show'),2600);}else alert(message);};
 $('dashVideo')?.addEventListener('click',()=>enterVideo.click());
 $('dashCreate')?.addEventListener('click',()=>enterVideo.click());
 document.querySelectorAll('[data-quick]').forEach(button=>button.addEventListener('click',()=>{
  enterVideo.click();
  const tool=document.querySelector('[data-tool="'+button.dataset.quick+'"]');
  if(tool)setTimeout(()=>tool.click(),80);
 }));
 document.querySelectorAll('[data-coming]').forEach(button=>button.addEventListener('click',()=>notify(button.dataset.coming+' is not available yet. Your current editing tools are available in Video Studio.')));
 const search=$('dashboardSearch');
 search?.addEventListener('input',()=>{
  const q=search.value.trim().toLowerCase();
  document.querySelectorAll('.dash-studio-card,.dash-quick').forEach(card=>{
   card.hidden=!!q&&!card.textContent.toLowerCase().includes(q);
  });
 });
 document.querySelectorAll('[data-dashnav="home"]').forEach(b=>b.addEventListener('click',()=>document.querySelector('.dash-main')?.scrollTo({top:0,behavior:'smooth'})));
})();