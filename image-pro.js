(() => {
 const $=id=>document.getElementById(id), canvas=$('imageCanvas');if(!canvas)return;
 const ctx=canvas.getContext('2d'), picker=$('imageFileInput');
 let items=[],active=-1,img=null;
 let e={brightness:100,contrast:100,saturation:100,blur:0,filter:'none',effect:'none',rotation:0,flipX:false,flipY:false,text:'',crop:'free'};
 const filters={none:'Original',cinema:'Cinema',warm:'Warm',cool:'Cool',mono:'B&W',vintage:'Vintage',vivid:'Vivid',pastel:'Pastel',fade:'Fade',noir:'Noir',sunset:'Sunset',arctic:'Arctic'};
 const fx={none:'None',grain:'Film Grain',vignette:'Vignette',glow:'Dream Glow',soft:'Soft Focus',sharpen:'Sharpen',pixel:'Pixelate',duotone:'Duotone'};
 const filterCss={none:'none',cinema:'contrast(1.18) saturate(1.2)',warm:'sepia(.25) saturate(1.2)',cool:'hue-rotate(155deg) saturate(.85)',mono:'grayscale(1)',vintage:'sepia(.65) contrast(1.1)',vivid:'saturate(1.7) contrast(1.08)',pastel:'saturate(.7) brightness(1.1)',fade:'contrast(.85) brightness(1.1)',noir:'grayscale(1) contrast(1.6)',sunset:'sepia(.25) saturate(1.5)',arctic:'hue-rotate(165deg) saturate(.8)'};
 function reset(){e={brightness:100,contrast:100,saturation:100,blur:0,filter:'none',effect:'none',rotation:0,flipX:false,flipY:false,text:'',crop:'free'};}
 function draw(){
  if(!img)return;let w=img.naturalWidth,h=img.naturalHeight,max=1800,s=Math.min(1,max/Math.max(w,h));w=Math.round(w*s);h=Math.round(h*s);
  let ratio=e.crop==='1:1'?1:e.crop==='4:5'?.8:e.crop==='16:9'?16/9:e.crop==='9:16'?9/16:0;
  if(ratio){if(w/h>ratio)w=Math.round(h*ratio);else h=Math.round(w/ratio);}
  let sw=e.rotation%180===90?h:w,sh=e.rotation%180===90?w:h;canvas.width=sw;canvas.height=sh;
  ctx.save();ctx.clearRect(0,0,sw,sh);ctx.translate(sw/2,sh/2);ctx.rotate(e.rotation*Math.PI/180);ctx.scale(e.flipX?-1:1,e.flipY?-1:1);
  let f=[filterCss[e.filter]||'none','brightness('+e.brightness+'%)','contrast('+e.contrast+'%)','saturate('+e.saturation+'%)','blur('+e.blur+'px)'];
  if(e.effect==='soft')f.push('blur(1.5px)');if(e.effect==='sharpen')f.push('contrast(1.22) saturate(1.08)');if(e.effect==='glow')f.push('brightness(1.15) saturate(1.25)');
  ctx.filter=f.join(' ');ctx.drawImage(img,-w/2,-h/2,w,h);ctx.filter='none';
  if(e.effect==='vignette'){let g=ctx.createRadialGradient(0,0,Math.min(w,h)*.2,0,0,Math.max(w,h)*.75);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,.58)');ctx.fillStyle=g;ctx.fillRect(-sw/2,-sh/2,sw,sh);}
  if(e.effect==='grain'){for(let i=0;i<Math.min(9000,sw*sh/8);i++){ctx.fillStyle='rgba(255,255,255,'+(Math.random()*.12)+')';ctx.fillRect((Math.random()-.5)*sw,(Math.random()-.5)*sh,1,1);}}
  if(e.effect==='duotone'){let d=ctx.getImageData(0,0,sw,sh),p=d.data;for(let i=0;i<p.length;i+=4){let l=(p[i]+p[i+1]+p[i+2])/3/255;p[i]=30+170*l;p[i+1]=20+100*l;p[i+2]=90+140*l;}ctx.putImageData(d,0,0);}
  if(e.text){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.max(22,Math.round(sw*.055))+'px Arial';ctx.lineWidth=5;ctx.strokeStyle='#000b';ctx.fillStyle='white';ctx.strokeText(e.text,0,sh*.36);ctx.fillText(e.text,0,sh*.36);}
  ctx.restore();canvas.hidden=false;$('imageEmpty').hidden=true;
 }
 function library(){ $('imageCount').textContent=items.length;$('imageLibrary').innerHTML=items.map((x,i)=>'<div class="image-library-item '+(i===active?'active':'')+'"><img src="'+x.url+'"><span title="'+x.name+'">'+x.name+'</span><button data-open="'+i+'" title="Open image">↗</button><button data-remove="'+i+'" title="Remove image">×</button></div>').join('');
  $('imageLibrary').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>select(+b.dataset.open));
  $('imageLibrary').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{let i=+b.dataset.remove;URL.revokeObjectURL(items[i].url);items.splice(i,1);if(active===i){active=-1;img=null;canvas.hidden=true;$('imageEmpty').hidden=false;}else if(active>i)active--;library();});
 }
 function select(i){active=i;img=items[i].img;reset();$('imageStatus').textContent=items[i].name;$('imageDimensions').textContent=img.naturalWidth+' × '+img.naturalHeight;library();controls('adjust');draw();}
 function importFiles(files){[...files].filter(f=>f.type.startsWith('image/')).forEach(file=>{let url=URL.createObjectURL(file),im=new Image();im.onload=()=>{items.push({file,url,img:im,name:file.name});select(items.length-1);};im.onerror=()=>URL.revokeObjectURL(url);im.src=url;});}
 function controls(tab){document.querySelectorAll('.image-tool').forEach(b=>b.classList.toggle('active',b.dataset.imageTab===tab));$('imagePanelTitle').textContent=({adjust:'Image Adjustments',filters:'Professional Filters',effects:'Creative Effects',transform:'Crop & Transform',text:'Text & Design'})[tab];
  let range=(k,n,min,max)=>'<label class="control-group"><label>'+n+' <b id="v-'+k+'">'+e[k]+'</b></label><input type="range" min="'+min+'" max="'+max+'" value="'+e[k]+'" data-range="'+k+'"></label>';
  if(tab==='adjust')$('imageControls').innerHTML=range('brightness','Brightness',0,200)+range('contrast','Contrast',0,200)+range('saturation','Saturation',0,200)+range('blur','Lens blur',0,20);
  if(tab==='filters')$('imageControls').innerHTML='<div class="filter-grid">'+Object.entries(filters).map(([k,n])=>'<button class="filter-chip '+(e.filter===k?'active':'')+'" data-filter="'+k+'">'+n+'</button>').join('')+'</div>';
  if(tab==='effects')$('imageControls').innerHTML='<div class="effect-grid">'+Object.entries(fx).map(([k,n])=>'<button class="effect-chip '+(e.effect===k?'active':'')+'" data-fx="'+k+'">'+n+'</button>').join('')+'</div>';
  if(tab==='transform')$('imageControls').innerHTML='<div class="image-transform-buttons"><button class="btn ghost" data-act="rotl">↶ Rotate left</button><button class="btn ghost" data-act="rotr">↷ Rotate right</button><button class="btn ghost" data-act="flipx">↔ Flip horizontal</button><button class="btn ghost" data-act="flipy">↕ Flip vertical</button></div><label class="control-group">Crop aspect ratio<select id="imgCrop"><option value="free">Original</option><option>1:1</option><option>4:5</option><option>16:9</option><option>9:16</option></select></label><p class="studio-note">Choose an aspect ratio to crop the exported image.</p>';
  if(tab==='text')$('imageControls').innerHTML='<label class="control-group">Text overlay<input id="imgText" type="text" placeholder="Enter title or caption" value="'+e.text.replace(/"/g,'&quot;')+'"></label>';
  $('imageControls').querySelectorAll('[data-range]').forEach(b=>b.oninput=()=>{e[b.dataset.range]=+b.value;$('v-'+b.dataset.range).textContent=b.value;draw();});
  $('imageControls').querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{e.filter=b.dataset.filter;controls('filters');draw();});
  $('imageControls').querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{e.effect=b.dataset.fx;controls('effects');draw();});
  $('imageControls').querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{let a=b.dataset.act;if(a==='rotl')e.rotation=(e.rotation+270)%360;if(a==='rotr')e.rotation=(e.rotation+90)%360;if(a==='flipx')e.flipX=!e.flipX;if(a==='flipy')e.flipY=!e.flipY;draw();});
  $('imgCrop')?.addEventListener('change',b=>{e.crop=b.target.value;draw();});$('imgText')?.addEventListener('input',b=>{e.text=b.target.value;draw();});
 }
 document.querySelectorAll('.image-tool').forEach(b=>b.addEventListener('click',()=>{if(active<0){toast('Import an image first.');return;}controls(b.dataset.imageTab);}));
 $('imageImport').onclick=$('imageImportEmpty').onclick=()=>picker.click();picker.onchange=ev=>{importFiles(ev.target.files);picker.value='';};
 $('imageReset').onclick=()=>{if(active<0)return;reset();draw();controls('adjust');};
 $('imageExport').onclick=()=>{if(active<0){toast('Import an image first.');return;}canvas.toBlob(blob=>{if(!blob)return;let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='tamil-pasanga-vtc-image.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);},'image/png');};
 $('imageCanvasWrap').addEventListener('dragover',e=>e.preventDefault());$('imageCanvasWrap').addEventListener('drop',e=>{e.preventDefault();importFiles(e.dataTransfer.files);});
 $('imageFit').onclick=()=>{canvas.style.maxWidth='100%';canvas.style.maxHeight='100%';};
})();