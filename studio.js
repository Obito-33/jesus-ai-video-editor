(() => {
  const $ = id => document.getElementById(id);
  const gate=$('modeGate'), videoApp=$('videoApp'), imageStudio=$('imageStudio'), topbar=document.querySelector('.topbar');
  const showMode = mode => {
    gate.hidden=true;
    if(topbar) topbar.hidden=mode!=='video';
    videoApp.hidden=mode!=='video';
    imageStudio.hidden=mode!=='image';
    if(mode==='image') { renderImageLibrary(); renderImageControls('adjust'); }
  };
  $('enterVideo')?.addEventListener('click',()=>showMode('video'));
  $('enterImage')?.addEventListener('click',()=>showMode('image'));
  $('backToModes')?.addEventListener('click',()=>{gate.hidden=false;videoApp.hidden=true;imageStudio.hidden=true;if(topbar)topbar.hidden=true;});
  if(topbar) topbar.hidden=true;
  videoApp.hidden=true; imageStudio.hidden=true;

  // Removable media library for the video workspace. Keep all timeline references valid.
  const originalRenderAssets=window.renderAssets;
  window.renderAssets=function(){
    const list=$('assetList'); if(!list) return;
    list.innerHTML=assets.map((a,i)=>'<div class="asset '+(selectedAsset===i?'selected':'')+'" data-i="'+i+'"><div class="asset-thumb">'+(a.type.startsWith('video/')?'▶':a.type.startsWith('audio/')?'♫':'▧')+'</div><div class="asset-name" title="'+esc(a.name)+'">'+esc(a.name)+'</div><div class="asset-type">'+(a.duration?fmt(a.duration):a.type.split('/')[0])+' · click to add</div><button class="asset-remove" type="button" data-remove-asset="'+i+'" aria-label="Remove '+esc(a.name)+'">Remove</button></div>').join('');
    list.querySelectorAll('.asset').forEach(el=>el.addEventListener('click',e=>{if(e.target.closest('[data-remove-asset]'))return;addAssetToTimeline(+el.dataset.i);}));
    list.querySelectorAll('[data-remove-asset]').forEach(btn=>btn.addEventListener('click',e=>{
      e.stopPropagation(); const i=+btn.dataset.removeAsset;
      if(clips.some(c=>c.asset===i)||audioClips.some(c=>c.asset===i)){
        if(!confirm('This media is used on the timeline. Remove it and its timeline clips too?'))return;
        clips=clips.filter(c=>c.asset!==i); audioClips=audioClips.filter(c=>c.asset!==i);
      }
      assets.splice(i,1); clips.forEach(c=>{if(c.asset>i)c.asset--;}); audioClips.forEach(c=>{if(c.asset>i)c.asset--;});
      if(selectedAsset===i)selectedAsset=-1; else if(selectedAsset>i)selectedAsset--;
      if(selectedClip>=clips.length)selectedClip=clips.length-1;
      if(selectedAudio>=audioClips.length)selectedAudio=audioClips.length-1;
      if(assets[i]?.url)URL.revokeObjectURL(assets[i].url);
      if(selectedClip>=0 && clips[selectedClip]) setPreviewForClip(selectedClip);
      else { video.pause(); video.removeAttribute('src'); video.load(); video.style.display='none'; $('emptyState').style.display='block'; showInspector(); }
      renderAssets(); renderTimeline(); toast('Media removed from this project.');
    }));
  };
  // Re-render after the original script's initial setup.
  window.renderAssets();

  // Independent image editor: source files and edits never enter the video timeline.
  const canvas=$('imageCanvas'), ctx=canvas.getContext('2d'), picker=$('imageFileInput');
  let imageItems=[], activeImage=-1, originalImage=null, edit={brightness:100,contrast:100,saturation:100,warmth:0,blur:0,rotation:0,flipX:false,flipY:false,filter:'none',effect:'none',text:'',crop:'free'};
  const imageFilters={
    none:['Original','none'],cinema:['Cinematic','contrast(1.18) saturate(1.16)'],warm:['Warm','sepia(.22) saturate(1.2)'],cool:['Cool','hue-rotate(14deg) saturate(.9)'],mono:['Black & White','grayscale(1) contrast(1.12)'],vintage:['Vintage','sepia(.65) contrast(1.08)'],vivid:['Vivid','saturate(1.65) contrast(1.08)'],pastel:['Pastel','saturate(.72) brightness(1.1)'],fade:['Fade','contrast(.85) brightness(1.1)'],noir:['Film Noir','grayscale(1) contrast(1.55)'],sunset:['Sunset','sepia(.25) saturate(1.5) hue-rotate(-8deg)'],arctic:['Arctic','hue-rotate(165deg) saturate(.8)']
  };
  const imageEffects={none:'None',grain:'Film Grain',vignette:'Vignette',soft:'Soft Focus',sharpen:'Crisp Contrast'};
  const imageFiles=files=>[...files].filter(f=>f.type.startsWith('image/')).forEach(file=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{imageItems.push({file,url,img});activeImage=imageItems.length-1;originalImage=img;resetImageEdit();renderImageLibrary();renderImageControls('adjust');drawImage();$('imageStatus').textContent=file.name;$('imageDimensions').textContent=img.naturalWidth+' × '+img.naturalHeight;};
    img.onerror=()=>{URL.revokeObjectURL(url);toast('Could not open this image.');};img.src=url;
  });
  const resetImageEdit=()=>{edit={brightness:100,contrast:100,saturation:100,warmth:0,blur:0,rotation:0,flipX:false,flipY:false,filter:'none',effect:'none',text:'',crop:'free'};};
  function renderImageLibrary(){
    $('imageCount').textContent=imageItems.length;
    $('imageLibrary').innerHTML=imageItems.map((it,i)=>'<div class="image-library-item '+(i===activeImage?'active':'')+'" data-image-index="'+i+'"><img src="'+it.url+'" alt=""><span title="'+esc(it.file.name)+'">'+esc(it.file.name)+'</span><button type="button" data-remove-image="'+i+'">×</button></div>').join('');
    $('imageLibrary').querySelectorAll('[data-image-index]').forEach(el=>el.addEventListener('click',e=>{if(e.target.closest('[data-remove-image]'))return;activeImage=+el.dataset.imageIndex;originalImage=imageItems[activeImage].img;resetImageEdit();drawImage();renderImageLibrary();renderImageControls(document.querySelector('.image-tool.active')?.dataset.imageTab||'adjust');}));
    $('imageLibrary').querySelectorAll('[data-remove-image]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();const i=+b.dataset.removeImage;URL.revokeObjectURL(imageItems[i].url);imageItems.splice(i,1);if(activeImage===i){activeImage=-1;originalImage=null;canvas.hidden=true;$('imageEmpty').hidden=false;$('imageStatus').textContent='Import an image to begin';$('imageDimensions').textContent='No image';}else if(activeImage>i)activeImage--;renderImageLibrary();}));
  }
  function drawImage(){
    if(!originalImage)return;
    const max=1800,scale=Math.min(1,max/Math.max(originalImage.naturalWidth,originalImage.naturalHeight));
    const w=Math.max(1,Math.round(originalImage.naturalWidth*scale)),h=Math.max(1,Math.round(originalImage.naturalHeight*scale));
    const swap=Math.abs(edit.rotation)%180===90;canvas.width=swap?h:w;canvas.height=swap?w:h;
    ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(edit.rotation*Math.PI/180);ctx.scale(edit.flipX?-1:1,edit.flipY?-1:1);
    let filters=[imageFilters[edit.filter]?.[1]||'none','brightness('+edit.brightness+'%)','contrast('+edit.contrast+'%)','saturate('+edit.saturation+'%)','blur('+edit.blur+'px)'];
    if(edit.warm)filters.push('sepia('+edit.warm/100+')');
    if(edit.effect==='soft')filters.push('blur(1.2px)');
    if(edit.effect==='sharpen')filters.push('contrast(1.2) saturate(1.08)');
    ctx.filter=filters.join(' ');ctx.drawImage(originalImage,-w/2,-h/2,w,h);ctx.filter='none';
    if(edit.effect==='vignette'){const g=ctx.createRadialGradient(0,0,Math.min(w,h)*.25,0,0,Math.max(w,h)*.72);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,.55)');ctx.fillStyle=g;ctx.fillRect(-w/2,-h/2,w,h);}
    if(edit.effect==='grain'){for(let n=0;n<Math.min(14000,w*h/5);n++){ctx.fillStyle='rgba(255,255,255,'+(Math.random()*.12)+')';ctx.fillRect((Math.random()-.5)*w,(Math.random()-.5)*h,1,1);}}
    if(edit.text){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.max(24,Math.round(w*.055))+'px Arial';ctx.lineWidth=4;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.fillStyle='#fff';ctx.strokeText(edit.text,0,h*.34);ctx.fillText(edit.text,0,h*.34);}
    ctx.restore();canvas.hidden=false;$('imageEmpty').hidden=true;
  }
  function renderImageControls(tab){
    document.querySelectorAll('.image-tool').forEach(b=>b.classList.toggle('active',b.dataset.imageTab===tab));
    $('imagePanelTitle').textContent=({adjust:'Adjustments',filters:'Image Filters',effects:'Image Effects',transform:'Crop & Transform',text:'Text & Design'})[tab]||'Adjustments';
    if(activeImage<0){$('imageControls').innerHTML='<p class="studio-note">Add an image to unlock the editing controls.</p>';return;}
    const range=(key,label,min,max,step=1)=>'<label class="image-control"><span>'+label+' <b id="v-'+key+'">'+edit[key]+'</b></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+edit[key]+'" data-image-range="'+key+'"></label>';
    if(tab==='adjust')$('imageControls').innerHTML=range('brightness','Brightness',0,200)+range('contrast','Contrast',0,200)+range('saturation','Saturation',0,200)+range('warmth','Warmth',0,100)+range('blur','Blur',0,12);
    if(tab==='filters')$('imageControls').innerHTML='<div class="image-preset-grid">'+Object.entries(imageFilters).map(([k,v])=>'<button class="image-preset '+(edit.filter===k?'active':'')+'" data-image-filter="'+k+'">'+v[0]+'</button>').join('')+'</div>';
    if(tab==='effects')$('imageControls').innerHTML='<div class="image-preset-grid">'+Object.entries(imageEffects).map(([k,v])=>'<button class="image-preset '+(edit.effect===k?'active':'')+'" data-image-effect="'+k+'">'+v+'</button>').join('')+'</div>';
    if(tab==='transform')$('imageControls').innerHTML='<div class="image-action-grid"><button data-img-action="rotateL">↶ Rotate left</button><button data-img-action="rotateR">↷ Rotate right</button><button data-img-action="flipX">↔ Flip horizontal</button><button data-img-action="flipY">↕ Flip vertical</button><button data-img-action="square">1:1 Crop</button><button data-img-action="portrait">4:5 Crop</button><button data-img-action="landscape">16:9 Crop</button><button data-img-action="reset">Reset transform</button></div><p class="studio-note">Crop presets set the output framing. Rotation and flip are applied to the exported image.</p>';
    if(tab==='text')$('imageControls').innerHTML='<label class="image-control"><span>Text overlay</span><input id="imageText" type="text" placeholder="Type your title" value="'+esc(edit.text)+'"></label><p class="studio-note">Text is rendered into the exported image.</p>';
    $('imageControls').querySelectorAll('[data-image-range]').forEach(input=>input.addEventListener('input',()=>{edit[input.dataset.imageRange]=+input.value;$('v-'+input.dataset.imageRange).textContent=input.value;drawImage();}));
    $('imageControls').querySelectorAll('[data-image-filter]').forEach(b=>b.addEventListener('click',()=>{edit.filter=b.dataset.imageFilter;renderImageControls('filters');drawImage();}));
    $('imageControls').querySelectorAll('[data-image-effect]').forEach(b=>b.addEventListener('click',()=>{edit.effect=b.dataset.imageEffect;renderImageControls('effects');drawImage();}));
    $('imageControls').querySelectorAll('[data-img-action]').forEach(b=>b.addEventListener('click',()=>{const a=b.dataset.imgAction;if(a==='rotateL')edit.rotation=(edit.rotation+270)%360;if(a==='rotateR')edit.rotation=(edit.rotation+90)%360;if(a==='flipX')edit.flipX=!edit.flipX;if(a==='flipY')edit.flipY=!edit.flipY;if(a==='reset'){edit.rotation=0;edit.flipX=false;edit.flipY=false;edit.crop='free';}if(['square','portrait','landscape'].includes(a)){edit.crop=a;toast('Crop preset selected; crop export will use this aspect ratio.');}drawImage();}));
    $('imageControls').querySelector('#imageText')?.addEventListener('input',e=>{edit.text=e.target.value;drawImage();});
  }
  document.querySelectorAll('.image-tool').forEach(b=>b.addEventListener('click',()=>renderImageControls(b.dataset.imageTab)));
  $('imageImport')?.addEventListener('click',()=>picker.click());$('imageImportEmpty')?.addEventListener('click',()=>picker.click());
  picker?.addEventListener('change',e=>{imageFiles(e.target.files);picker.value='';});
  $('imageReset')?.addEventListener('click',()=>{if(activeImage<0)return;resetImageEdit();drawImage();renderImageControls('adjust');toast('Image edits reset.');});
  $('imageFit')?.addEventListener('click',()=>{canvas.style.maxWidth='100%';canvas.style.maxHeight='100%';});
  $('imageExport')?.addEventListener('click',()=>{
    if(activeImage<0){toast('Import an image first.');return;}
    const out=document.createElement('canvas'),o=out.getContext('2d');let w=canvas.width,h=canvas.height;
    if(edit.crop!=='free'){const ratio=edit.crop==='square'?1:edit.crop==='portrait'?4/5:16/9;if(w/h>ratio)w=h*ratio;else h=w/ratio;}
    out.width=Math.round(w);out.height=Math.round(h);o.drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)/2,w,h,0,0,out.width,out.height);
    const mime='image/png';out.toBlob(blob=>{if(!blob){toast('Image export failed.');return;}const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='jesus-ai-edited-image.png';a.click();URL.revokeObjectURL(url);toast('Edited image exported as PNG.');},mime);
  });
  $('imageFileInput')?.addEventListener('change',e=>{imageFiles(e.target.files);picker.value='';});
  $('imageCanvasWrap')?.addEventListener('dragover',e=>e.preventDefault());
  $('imageCanvasWrap')?.addEventListener('drop',e=>{e.preventDefault();imageFiles([...e.dataTransfer.files].filter(f=>f.type.startsWith('image/')));});
  $('imageCanvasWrap')?.addEventListener('click',e=>{if(e.target=== $('imageCanvasWrap')||e.target===$('imageEmpty'))picker.click();});
})();