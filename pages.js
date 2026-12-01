(() => {
 const dock=document.getElementById('pageDock');if(!dock)return;
 const $=id=>document.getElementById(id);
 const tabs=[...dock.querySelectorAll('[data-page]')];
 function activate(page){
  tabs.forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  if(page==='photo'){$('backToModes').click();$('enterImage').click();return;}
  const map={media:'media',cut:'media',edit:'adjust',color:'filters',fusion:'text',fairlight:'audio'};
  if(page==='deliver'){
   $('inspectorContent').innerHTML='<div class="studio-banner"><b>DELIVER · EXPORT</b><small>Render settings</small></div><div class="control-group"><label>Resolution</label><select id="pageExportSize"><option value="720">720p HD</option><option value="1080" selected>1080p Full HD</option><option value="4k">4K Ultra HD</option></select></div><div class="control-group"><label>Frame rate</label><select id="pageExportFps"><option>24</option><option selected>30</option><option>60</option></select></div><p class="studio-note">MP4 H.264 export. 4K and 60 fps require sufficient device memory and processing power.</p><button class="btn primary" id="pageRender">Render MP4</button>';
   $('pageExportSize').value=window.JESUS_EXPORT_SIZE||'1080';$('pageExportFps').value=String(window.JESUS_EXPORT_FPS||30);
   $('pageExportSize').onchange=e=>window.JESUS_EXPORT_SIZE=e.target.value;$('pageExportFps').onchange=e=>window.JESUS_EXPORT_FPS=+e.target.value;
   $('pageRender').onclick=()=>$('exportBtn').click();return;
  }
  if(page==='cut'){$('timelineInfo').scrollIntoView({behavior:'smooth',block:'nearest'});return;}
  document.querySelector('[data-tool="'+map[page]+'"]')?.click();
  if(page==='edit')$('inspectorContent').scrollIntoView({behavior:'smooth',block:'nearest'});
  if(page==='fusion')$('inspectorContent').insertAdjacentHTML('afterbegin','<div class="studio-note">Fusion workspace · title overlay controls. Full node compositor is a separate engine feature.</div>');
 }
 tabs.forEach(b=>b.addEventListener('click',()=>activate(b.dataset.page)));
})();
