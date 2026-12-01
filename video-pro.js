(() => {
 const $=id=>document.getElementById(id), video=$('video'), stage=$('stage'), inspector=$('inspectorContent');
 if(!video||!stage||!inspector)return;
 const style=document.createElement('style');style.textContent=`
 .pro-tab{border:1px solid #39445b;background:#182234;color:#cbd5e8;padding:9px 6px;border-radius:8px;font:600 10px 'DM Sans';cursor:pointer}.pro-tab.active{background:#45366e;border-color:#a28bff;color:white}
 .pro-control{background:#151f2e;border:1px solid #2b3850;border-radius:9px;padding:10px;margin:8px 0;color:#b9c5d8;font-size:10px}
 .pro-control label{display:flex;justify-content:space-between;margin-bottom:8px}.pro-control input[type=range]{width:100%;accent-color:#9b83ff}
 .pro-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.pro-grid button{background:#202a3d;color:#d8def0;border:1px solid #39455d;border-radius:7px;padding:8px;font-size:10px;cursor:pointer}
 .pro-grid button.active{border-color:#9b83ff;background:#3b305d}
 .pro-help{font-size:9px;color:#8998af;line-height:1.6}
 #proVignette{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse,transparent 38%,#000 100%);transition:opacity .1s}
 #stage{position:relative;overflow:hidden}#video{transform-origin:center center;transition:filter .08s,transform .08s,opacity .08s}
 `;document.head.append(style);
 let panel=null,overlay=null,activeTab='transform';
 function state(){return window.JESUS_EDITOR_STATE?.()||null;}
 function current(){let s=state();return s?.clips?.[s.selectedClip]||null;}
 function ensureOverlay(){if(!overlay){overlay=document.createElement('div');overlay.id='proVignette';stage.append(overlay);}return overlay;}
 function apply(){let c=current();if(!c)return;let p=c.pro||{};video.style.filter='brightness('+((p.brightness??100)/100)+') contrast('+((p.contrast??100)/100)+') saturate('+((p.saturation??100)/100)+') sepia('+((p.temperature||0)/200)+') blur('+(p.blur||0)+'px)';video.style.transform='rotate('+(p.rotate||0)+'deg) scale('+(p.zoom??100)/100+') scaleX('+(p.flipX?-1:1)+') scaleY('+(p.flipY?-1:1)+')';video.style.opacity=(p.opacity??100)/100;ensureOverlay().style.opacity=(p.vignette||0)/100;video.style.animation=p.motion&&p.motion!=='none'?({ 'slow-zoom':'jesusSlowZoom 8s ease-in-out infinite alternate','push-in':'jesusPushIn 3s ease-out forwards','pull-out':'jesusPullOut 3s ease-out forwards','shake':'jesusShake .35s linear infinite','drift-left':'jesusDrift 6s ease-in-out infinite alternate'}[p.motion]||'none'):'none';}
 function control(key,label,min,max,unit='%'){let c=current(),p=c?.pro||{};return '<div class="pro-control"><label>'+label+' <b id="proval-'+key+'">'+(p[key]??(key==='zoom'||key==='opacity'||key==='brightness'||key==='contrast'||key==='saturation'?100:0))+unit+'</b></label><input type="range" min="'+min+'" max="'+max+'" step="1" value="'+(p[key]??(key==='zoom'||key==='opacity'||key==='brightness'||key==='contrast'||key==='saturation'?100:0))+'" data-pro="'+key+'"></div>';}
 function render(tab=activeTab){activeTab=tab;let c=current();if(!c){toast('Select a video clip first.');return;}
  c.pro=c.pro||{};let body=inspector.querySelector('#studioBody');if(!body){let b=inspector.querySelector('.inspector-content');body=b||inspector;}
  let tabs='<div class="pro-grid"><button data-protab="transform" class="'+(tab==='transform'?'active':'')+'">Transform</button><button data-protab="grade" class="'+(tab==='grade'?'active':'')+'">Color grade</button><button data-protab="lens" class="'+(tab==='lens'?'active':'')+'">Lens effects</button><button data-protab="motion" class="'+(tab==='motion'?'active':'')+'">Motion</button></div>';
  let controls='';
  if(tab==='transform')controls=control('zoom','Scale / Zoom',25,300)+control('rotate','Rotation',-180,180,'°')+control('opacity','Opacity',0,100)+ '<div class="pro-grid"><button data-proaction="flipX">Flip horizontal</button><button data-proaction="flipY">Flip vertical</button><button data-proaction="reset">Reset transform</button></div>';
  if(tab==='grade')controls=control('brightness','Exposure / Brightness',0,200)+control('contrast','Contrast',0,200)+control('saturation','Saturation',0,250)+control('temperature','Warmth',0,100);
  if(tab==='lens')controls=control('blur','Lens blur',0,20,'px')+control('vignette','Vignette',0,100)+ '<p class="pro-help">These are live preview controls. Export support depends on the rendering pipeline.</p>';
  if(tab==='motion')controls='<div class="pro-control"><label>Motion presets</label><div class="pro-grid">'+['none','slow-zoom','push-in','pull-out','shake','drift-left'].map(x=>'<button data-motion="'+x+'" class="'+((c.pro.motion||'none')===x?'active':'')+'">'+x.replace('-',' ').toUpperCase()+'</button>').join('')+'</div></div><p class="pro-help">Motion presets animate the preview while this clip is selected. Keyframe editor and rendered motion export are planned separately.</p>';
  body.innerHTML='<div class="studio-banner"><b>✦ ADVANCED VIDEO LAB</b><small>Clip-level controls · '+'Selected clip'+'</small></div>'+tabs+controls;
  body.querySelectorAll('[data-protab]').forEach(b=>b.onclick=()=>render(b.dataset.protab));
  body.querySelectorAll('[data-pro]').forEach(input=>input.oninput=()=>{let k=input.dataset.pro;c.pro[k]=+input.value;let label=body.querySelector('#proval-'+k);if(label)label.textContent=input.value+(k==='rotate'?'°':k==='blur'?'px':'%');apply();});
  body.querySelectorAll('[data-proaction]').forEach(b=>b.onclick=()=>{let k=b.dataset.proaction;if(k==='flipX'||k==='flipY')c.pro[k]=!c.pro[k];else c.pro={};apply();render(tab);});
  body.querySelectorAll('[data-motion]').forEach(b=>b.onclick=()=>{c.pro.motion=b.dataset.motion;body.querySelectorAll('[data-motion]').forEach(x=>x.classList.toggle('active',x===b));});
  apply();
 }
 const observer=new MutationObserver(()=>{if(!current())return;let content=inspector.querySelector('#studioBody');if(content&&!inspector.querySelector('#advancedVideoLab')){let btn=document.createElement('button');btn.id='advancedVideoLab';btn.className='pro-tab';btn.textContent='Advanced Lab';btn.style.width='100%';btn.style.margin='8px 0';btn.onclick=()=>render('transform');let tabs=inspector.querySelector('.studio-tabs');if(tabs)tabs.append(btn);else{let head=inspector.querySelector('.section-head');head?.after(btn);}}});
 observer.observe(inspector,{childList:true,subtree:true});
 video.addEventListener('loadedmetadata',apply);video.addEventListener('play',apply);
 document.addEventListener('click',e=>{if(e.target.closest('[data-tool="adjust"]'))setTimeout(()=>render('grade'),100);});
 window.addEventListener('beforeunload',()=>observer.disconnect());
})();