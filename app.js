const $=id=>document.getElementById(id), video=$('video'), fileInput=$('fileInput');
let assets=[], clips=[], audioClips=[], editUndo=[], selectedAsset=-1, selectedClip=-1, selectedAudio=-1, studioMode='video', projectTransition='fade', transitionDuration=0.6, zoom=1, playing=false, playTimer=null, overlayText='',stickerItems=[],effectItems=[],filterItems=[],textItems=[],transitionItems=[];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>{s=Math.max(0,Number(s)||0);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')};
const toast=s=>{let t=$('toast');t.textContent=s;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2400)};
const totalDuration=()=>clips.reduce((n,c)=>n+c.end-c.start,0);
const timelineStart=i=>clips.slice(0,i).reduce((n,c)=>n+c.end-c.start,0);
const exportFrameRate=()=>Math.max(1,Math.min(60,Number(window.JESUS_EXPORT_FPS)||30));
const transitionFrameDuration=()=>1/exportFrameRate();
function maxAvailableTransitionDuration(){
 if(clips.length<2)return Infinity;
 const frame=transitionFrameDuration();
 return Math.max(0,Math.min(...clips.slice(1).map((clip,i)=>Math.min(clips[i].end-clips[i].start,clip.end-clip.start)-frame)));
}
function importFiles(list){[...list].forEach(file=>{if(!/^(video|audio|image)\//.test(file.type))return;const a={file,url:URL.createObjectURL(file),name:file.name,type:file.type,duration:0};assets.push(a);const index=assets.length-1;if(file.type.startsWith('video/')){const probe=document.createElement('video');probe.preload='metadata';probe.src=a.url;probe.onloadedmetadata=()=>{a.duration=Number.isFinite(probe.duration)?probe.duration:0;renderAssets();addAssetToTimeline(index);};}else if(file.type.startsWith('audio/')){const probe=new Audio();probe.src=a.url;probe.onloadedmetadata=()=>{a.duration=probe.duration;renderAssets();};}renderAssets();});}
function previewImportedAsset(i){const a=assets[i];if(!a||!a.type.startsWith('video/'))return;stopPlayback();selectedAsset=i;selectedClip=-1;video.pause();video.style.display='block';$('emptyState').style.display='none';if(video.dataset.assetUrl!==a.url){video.src=a.url;video.dataset.assetUrl=a.url;video.load();}video.currentTime=0;$('previewStatus').textContent='Previewing · '+a.name;$('currentTime').textContent='00:00';$('duration').textContent=fmt(a.duration);$('inspectorContent').innerHTML='<div class="studio-banner"><b>READY TO EDIT</b><small>'+esc(a.name)+'</small></div><p class="studio-note">Preview your imported video here. When you are ready, choose <b>Add to timeline</b> in the Media Library to start editing.</p>';$('playBtn').textContent='▶';renderAssets();}
function renderAssets(){$('assetList').innerHTML=assets.map((a,i)=>'<div class="asset '+(selectedAsset===i?'selected':'')+'" data-i="'+i+'"><button class="asset-remove" data-remove-asset="'+i+'" title="Remove from media library" aria-label="Remove '+esc(a.name)+'">×</button><div class="asset-thumb">'+(a.type.startsWith('video/')?'▶':a.type.startsWith('audio/')?'♫':'▧')+'</div><div class="asset-name" title="'+esc(a.name)+'">'+esc(a.name)+'</div><div class="asset-type">'+(a.duration?fmt(a.duration):a.type.split('/')[0])+'</div><button class="asset-add" data-add-asset="'+i+'">'+(a.type.startsWith('image/')?'Open image':'＋ Add to timeline')+'</button></div>').join('');document.querySelectorAll('[data-remove-asset]').forEach(el=>el.onclick=e=>{e.stopPropagation();removeAsset(+el.dataset.removeAsset);});document.querySelectorAll('[data-add-asset]').forEach(el=>el.onclick=e=>{e.stopPropagation();addAssetToTimeline(+el.dataset.addAsset);});document.querySelectorAll('.asset[data-i]').forEach(el=>el.addEventListener('click',()=>previewImportedAsset(+el.dataset.i)));}

function removeAsset(index){
 const a=assets[index];if(!a)return;
 const usedVideo=clips.some(c=>c.asset===index),usedAudio=audioClips.some(c=>c.asset===index);
 if(usedVideo||usedAudio){if(!confirm('This media is used on the timeline. Remove it and its timeline clips too?'))return;}
 stopPlayback();
 clips=clips.filter(c=>c.asset!==index).map(c=>({...c,asset:c.asset>index?c.asset-1:c.asset}));
 audioClips=audioClips.filter(c=>c.asset!==index).map(c=>({...c,asset:c.asset>index?c.asset-1:c.asset}));
 if(selectedClip>=clips.length)selectedClip=clips.length-1;
 if(selectedClip>=0)setPreviewForClip(selectedClip);else{video.pause();video.removeAttribute('src');video.load();video.style.display='none';$('emptyState').style.display='block';}
 if(selectedAsset===index)selectedAsset=-1;else if(selectedAsset>index)selectedAsset--;
 URL.revokeObjectURL(a.url);assets.splice(index,1);renderAssets();renderTimeline();showInspector();toast('Media removed from project.');
}
async function setPreviewForClip(i,autoplay=false,keepPlaying=false){
 const c=clips[i];if(!c)return;
 const a=assets[c.asset];if(!a||!a.type.startsWith('video/')){toast('Select a video clip to preview.');return;}
 clearInterval(playTimer);if(!keepPlaying)playing=false;video.pause();selectedClip=i;selectedAsset=c.asset;
 video.style.display='block';$('emptyState').style.display='none';$('previewStatus').textContent='Loading '+a.name+'…';
 try{
   if(video.dataset.assetUrl!==a.url){
     video.onloadedmetadata=null;video.onerror=null;video.src=a.url;video.dataset.assetUrl=a.url;video.load();
     await new Promise((resolve,reject)=>{
       if(video.readyState>=1){resolve();return;}
       const ok=()=>{cleanup();resolve();},bad=()=>{cleanup();reject(new Error('Unsupported or damaged video file'));};
       const cleanup=()=>{video.removeEventListener('loadedmetadata',ok);video.removeEventListener('error',bad);};
       video.addEventListener('loadedmetadata',ok,{once:true});video.addEventListener('error',bad,{once:true});
     });
   } else if(video.readyState<1) {
     await new Promise((resolve,reject)=>{video.addEventListener('loadedmetadata',resolve,{once:true});video.addEventListener('error',()=>reject(new Error('Video could not be decoded')),{once:true});});
   }
   if(i!==selectedClip)return;
   video.currentTime=Math.min(c.start,Math.max(0,(video.duration||c.end)-.05));
   video.playbackRate=+$('speed')?.value||1;
   applyClipEffect(c);$('previewStatus').textContent=a.name;updatePreviewLabels();
   if(autoplay){playing=true;await video.play();$('playBtn').textContent='Ⅱ';}
 }catch(err){playing=false;toast('Video playback failed: '+err.message+'. Try MP4 H.264.');$('previewStatus').textContent='Cannot play this video';}
 renderTimeline();renderAssets();showInspector();
}
function addAssetToTimeline(i){const a=assets[i];selectedAsset=i;if(a.type.startsWith('video/')){if(!a.duration){toast('Video is still loading. Try again in a moment.');return;}clips.push({id:crypto.randomUUID(),asset:i,start:0,end:a.duration});setPreviewForClip(clips.length-1);toast('Video clip added to timeline.');}else if(a.type.startsWith('audio/')){audioClips.push({id:crypto.randomUUID(),asset:i,start:0,end:a.duration||0,volume:1,audioEffect:'clean',fadeIn:0,fadeOut:0,voiceEffect:'normal',speed:1});renderTimeline();toast('Audio added to AUDIO 1 track.');}else{const existing=imageItems.findIndex(x=>x.file===a.file);$('modeGate').hidden=true;$('videoApp').hidden=true;$('imageStudio').hidden=false;if(existing>=0)loadImageItem(imageItems[existing],existing);else importImageFiles([a.file]);toast('Opened in Image Editing Studio.');}renderAssets();}
function saveEditUndo(){editUndo.push({clips:clips.map(x=>({...x})),audioClips:audioClips.map(x=>({...x})),selectedClip,selectedAudio});if(editUndo.length>30)editUndo.shift();$('undoEditBtn').disabled=false;}
function undoEdit(){const s=editUndo.pop();if(!s)return;clips=s.clips;audioClips=s.audioClips;selectedClip=s.selectedClip;selectedAudio=s.selectedAudio;$('undoEditBtn').disabled=!editUndo.length;if(selectedClip>=0)setPreviewForClip(selectedClip);else{renderTimeline();showInspector();}toast('Last timeline edit undone.');}
function playheadTime(){const c=clips[selectedClip];return c?Math.max(c.start,Math.min(c.end,video.currentTime||c.start)):0;}
function splitSelected(){
 if(selectedClip>=0){const c=clips[selectedClip],t=playheadTime();if(t<=c.start+.06||t>=c.end-.06)return toast('Move the playhead inside the selected video clip.');saveEditUndo();const right={...c,id:crypto.randomUUID(),start:t};c.end=t;clips.splice(selectedClip+1,0,right);renderTimeline();setPreviewForClip(selectedClip);toast('Video split at playhead.');return;}
 if(selectedAudio>=0){const c=audioClips[selectedAudio],t=Math.max(c.start||0,Math.min(c.end||0,video.currentTime||0));if(t<.06||t>(c.end||0)-.06)return toast('Select an audio clip and place the playhead inside it.');saveEditUndo();const right={...c,id:crypto.randomUUID(),start:t};c.end=t;audioClips.splice(selectedAudio+1,0,right);renderTimeline();toast('Audio split at playhead.');return;}
 toast('Select a video or audio clip first.');
}
function trimSelected(side){
 if(selectedClip>=0){const c=clips[selectedClip],t=playheadTime();if(side==='left'){if(t>=c.end-.06)return toast('Move playhead before the clip end.');saveEditUndo();c.start=t;}else{if(t<=c.start+.06)return toast('Move playhead after the clip start.');saveEditUndo();c.end=t;}setPreviewForClip(selectedClip);toast(side==='left'?'Deleted video before playhead.':'Deleted video after playhead.');return;}
 if(selectedAudio>=0){const c=audioClips[selectedAudio],t=Math.max(c.start||0,Math.min(c.end||0,video.currentTime||0));if(side==='left'){if(t>=(c.end||0)-.06)return toast('Move playhead before audio end.');saveEditUndo();c.start=t;}else{if(t<=(c.start||0)+.06)return toast('Move playhead after audio start.');saveEditUndo();c.end=t;}renderTimeline();toast('Audio trimmed at playhead.');return;}
 toast('Select a video or audio clip first.');
}
function deleteSelected(){
 if(selectedClip>=0){saveEditUndo();clips.splice(selectedClip,1);selectedClip=Math.min(selectedClip,clips.length-1);if(selectedClip>=0)setPreviewForClip(selectedClip);else{stopPlayback();video.removeAttribute('src');video.load();video.style.display='none';$('emptyState').style.display='block';renderTimeline();showInspector();}}
 else if(selectedAudio>=0){saveEditUndo();audioClips.splice(selectedAudio,1);selectedAudio=-1;renderTimeline();showInspector();}
 else return toast('Select a timeline clip to delete.');
 toast('Selected clip deleted.');
}
function renderLayerTrack(id,items,kind,scale){
 const host=$(id);if(!host)return;host.innerHTML='';
 items.forEach((item,i)=>{const el=document.createElement('button');el.type='button';el.className='timeline-layer '+kind;el.textContent=item.label||item.value||kind;el.style.left=(Math.max(0,item.start||0)*scale)+'px';el.style.width=Math.max(42,((item.end??((item.start||0)+2))-(item.start||0))*scale)+'px';el.title='Tap to edit duration or remove';el.onclick=()=>{const d=prompt('Duration in seconds',String(Math.max(.1,(item.end??((item.start||0)+2))-(item.start||0))));if(d===null)return;const n=Number(d);if(!Number.isFinite(n)||n<=0)return toast('Enter a valid duration.');item.end=(item.start||0)+n;if(!confirm('Keep this timeline item? Choose Cancel to remove it.'))items.splice(i,1);renderTimeline();};host.append(el);});
}
function renderTimeline(){const scale=5*zoom;$('videoTrack').innerHTML='';$('audioTrack').innerHTML='';if(!clips.length)$('videoTrack').innerHTML='<div class="track-placeholder">Click an imported video to add it here</div>';clips.forEach((c,i)=>{const a=assets[c.asset],el=document.createElement('div');el.className='clip'+(i===selectedClip?' selected':'');el.draggable=true;el.dataset.index=i;el.textContent=a.name+' · '+fmt(c.end-c.start);el.style.left=(timelineStart(i)*scale)+'px';el.style.width=Math.max(48,(c.end-c.start)*scale)+'px';el.title='Drag to reorder · click to select';el.onclick=()=>setPreviewForClip(i);el.ondragstart=e=>{e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move';};el.ondragover=e=>e.preventDefault();el.ondrop=e=>{e.preventDefault();const from=+e.dataTransfer.getData('text/plain'),to=+el.dataset.index;if(from===to||!Number.isInteger(from))return;const moved=clips.splice(from,1)[0];clips.splice(to,0,moved);selectedClip=to;renderTimeline();toast('Clip order updated.');};$('videoTrack').append(el);});const timedEffects=clips.flatMap((c,i)=>{const name=assets[c.asset]?.name||('Clip '+(i+1)),base=timelineStart(i),dur=Math.max(.05,c.end-c.start),out=[];if(c.effect&&c.effect!=='none')out.push({label:(EFFECTS[c.effect]?.label||c.effect)+' · '+name,start:base+(c.effectFrom||0),end:base+Math.min(dur,c.effectTo??dur)});return out;});const timedFilters=clips.flatMap((c,i)=>{const name=assets[c.asset]?.name||('Clip '+(i+1)),base=timelineStart(i),dur=Math.max(.05,c.end-c.start);return c.filter&&c.filter!=='natural'?[{label:(FILTER_PRESETS[c.filter]?.label||c.filter)+' · '+name,start:base+(c.filterFrom||0),end:base+Math.min(dur,c.filterTo??dur)}]:[];});renderLayerTrack('effectTrack',timedEffects,'effect-layer',scale);renderLayerTrack('filterTrack',timedFilters,'filter-layer',scale);renderLayerTrack('stickerTrack',stickerItems,'sticker-layer-item',scale);renderLayerTrack('textTrack',textItems,'text-layer-item',scale);renderLayerTrack('transitionTrack',transitionItems,'transition-layer',scale);audioClips.forEach((c,i)=>{const a=assets[c.asset],el=document.createElement('div');el.className='clip audio';el.textContent='♫ '+a.name;el.style.left='0px';el.style.width=Math.max(48,(c.end||10)*scale)+'px';el.title='Click to edit audio effects';el.onclick=()=>{selectedAudio=i;selectedClip=-1;studioMode='audio';renderTimeline();showStudio();};$('audioTrack').append(el);});const total=totalDuration();$('timelineInfo').textContent=clips.length+' video clip(s) · '+fmt(total)+' total'+(audioClips.length?' · '+audioClips.length+' audio asset(s)':'');const hasVideo=selectedClip>=0,hasAny=hasVideo||selectedAudio>=0;$('splitBtn').disabled=!hasVideo;$('deleteLeftBtn').disabled=!hasVideo;$('deleteRightBtn').disabled=!hasVideo;$('deleteBtn').disabled=!hasAny;const width=Math.max(500,total*scale+120);['videoTrack','audioTrack','textTrack','effectTrack','filterTrack','stickerTrack','transitionTrack'].forEach(id=>{if($(id))$(id).style.width=width+'px';});$('trackArea')?.style.setProperty('--timeline-width',width+'px');}
function updatePreviewLabels(){const c=clips[selectedClip];if(!c)return;$('duration').textContent=fmt(c.end-c.start);$('currentTime').textContent=fmt(Math.max(0,video.currentTime-c.start));$('seek').max=Math.max(1,c.end-c.start);$('seek').value=Math.max(0,video.currentTime-c.start);const pct=totalDuration()?timelineStart(selectedClip)/totalDuration()*100:0;$('playhead').style.left=pct+'%';}
const EFFECTS={
 none:{label:'Original',css:'none',ff:()=>''},
 cinematic:{label:'Cinematic Teal',css:'contrast(1.16) saturate(1.22) brightness(.96)',ff:k=>'eq=contrast='+(1+.18*k).toFixed(2)+':saturation='+(1+.32*k).toFixed(2)+':brightness='+(-.025*k).toFixed(3)},
 teal:{label:'Teal & Orange',css:'contrast(1.12) saturate(1.38) sepia(.12) hue-rotate(325deg)',ff:k=>'eq=contrast='+(1+.12*k).toFixed(2)+':saturation='+(1+.5*k).toFixed(2)+',colorbalance=rs='+(0.10*k).toFixed(2)+':gs='+(0.015*k).toFixed(2)+':bs='+(-.10*k).toFixed(2)},
 noir:{label:'Film Noir',css:'grayscale(1) contrast(1.45) brightness(.92)',ff:k=>'hue=s=0,eq=contrast='+(1+.55*k).toFixed(2)+':brightness='+(-.04*k).toFixed(2)},
 vintage:{label:'Vintage Film',css:'sepia(.78) contrast(1.12) saturate(.82)',ff:k=>'colorchannelmixer=.90:.10:0:0:.08:.82:.10:0:0:.06:.72:0,eq=contrast='+(1+.12*k).toFixed(2)},
 dream:{label:'Dream Glow',css:'brightness(1.08) saturate(1.2) blur(.35px)',ff:k=>'gblur=sigma='+(0.2+1.0*k).toFixed(2)+',eq=brightness='+(0.04*k).toFixed(2)+':saturation='+(1+.3*k).toFixed(2)},
 vhs:{label:'Retro VHS',css:'contrast(1.18) saturate(1.28) hue-rotate(8deg)',ff:k=>'noise=alls='+(3+18*k).toFixed(0)+':allf=t+u,eq=saturation='+(1+.3*k).toFixed(2)+':contrast=1.08'},
 sharpen:{label:'Smart Sharpen',css:'contrast(1.08) saturate(1.05)',ff:k=>'unsharp=5:5:'+(0.2+1.1*k).toFixed(2)+':3:3:0'},
 night:{label:'Night Mood',css:'brightness(.78) contrast(1.28) saturate(.72) hue-rotate(12deg)',ff:k=>'eq=brightness='+(-.08-.12*k).toFixed(2)+':contrast='+(1+.35*k).toFixed(2)+':saturation='+(1-.38*k).toFixed(2)},
 glow:{label:'Neon Pop',css:'saturate(1.8) contrast(1.18) brightness(1.05)',ff:k=>'eq=saturation='+(1+.9*k).toFixed(2)+':contrast='+(1+.18*k).toFixed(2)+':brightness='+(0.025*k).toFixed(2)},
 mono:{label:'Matte Mono',css:'grayscale(1) contrast(1.12) brightness(1.08)',ff:k=>'hue=s=0,eq=contrast='+(1+.18*k).toFixed(2)+':brightness='+(0.04*k).toFixed(2)},
film:{label:'Film Grain',css:'contrast(1.08) saturate(.9)',ff:k=>'noise=alls='+(5+24*k).toFixed(0)+':allf=t+u'},
 vignette:{label:'Cinematic Vignette',css:'brightness(.96) contrast(1.12)',ff:k=>'vignette=PI/5'},
 blur:{label:'Motion Soft Blur',css:'blur(1.2px)',ff:k=>'gblur=sigma='+(0.5+2.5*k).toFixed(2)},
 edge:{label:'Edge Sketch',css:'grayscale(1) contrast(1.8)',ff:k=>'edgedetect=mode=colormix:high='+(0.08+0.3*k).toFixed(2)},
 negative:{label:'Negative',css:'invert(1)',ff:k=>'negate'},
 mirror:{label:'Mirror',css:'none',ff:k=>'hflip'},
 flip:{label:'Vertical Flip',css:'none',ff:k=>'vflip'},
 chroma:{label:'Color Boost',css:'saturate(1.9) contrast(1.15)',ff:k=>'eq=saturation='+(1+1.1*k).toFixed(2)+':contrast=1.15'},
 bleach:{label:'Bleach Bypass',css:'grayscale(.55) contrast(1.35) saturate(.7)',ff:k=>'hue=s='+(1-.55*k).toFixed(2)+',eq=contrast='+(1+.35*k).toFixed(2)},
 hazy:{label:'Hazy Light',css:'brightness(1.13) contrast(.9) saturate(1.12)',ff:k=>'gblur=sigma='+(0.2+.7*k).toFixed(2)+',eq=brightness='+(0.04+.06*k).toFixed(2)+':contrast=.92'}
};
function applyClipEffect(c){
 const effect=EFFECTS[c.effect||'none'],filter=FILTER_PRESETS[c.filter||'natural'];
 const t=Math.max(0,(Number(video.currentTime)||c.start)-c.start),duration=Math.max(.05,c.end-c.start);
 const inRange=(from,to)=>t>=(Number(from)||0)&&t<=Math.min(duration,Number.isFinite(Number(to))?Number(to):duration);
 const effectOn=(c.effect||'none')==='none'||inRange(c.effectFrom,c.effectTo??duration);
 const filterOn=(c.filter||'natural')==='natural'||inRange(c.filterFrom,c.filterTo??duration);
 const effectCss=effectOn?(effect?.css||'none'):'none',filterCss=filterOn?(filter?.css||'none'):'none';
 if(video.src===assets[c.asset]?.url){
  const active=[effectCss,filterCss].filter(x=>x&&x!=='none');
  video.style.filter=active.join(' ')||'none';
  video.dataset.activeEffect=effectOn?(c.effect||'none'):'none';
  video.dataset.activeFilter=filterOn?(c.filter||'natural'):'natural';
 }
}
function showInspector(){const c=clips[selectedClip];if(!c){$('inspectorContent').innerHTML='<div class="inspector-empty"><b>Nothing selected yet</b><p>Choose a clip on the timeline to see its editing controls here. You can also open a tool from the left panel.</p></div>';return;}const a=assets[c.asset];c.effect=c.effect||'none';c.intensity=c.intensity??75;$('inspectorContent').innerHTML='<div class="control-group"><label>Selected clip</label><b>'+esc(a.name)+'</b></div><div class="control-group"><label>Clip in · <span id="inVal">'+fmt(c.start)+'</span></label><input id="trimStart" type="range" min="0" max="'+a.duration+'" step=".05" value="'+c.start+'"></div><div class="control-group"><label>Clip out · <span id="outVal">'+fmt(c.end)+'</span></label><input id="trimEnd" type="range" min="0" max="'+a.duration+'" step=".05" value="'+c.end+'"></div><div class="control-group"><label>Playback speed</label><select id="speed"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1× Normal</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div><div class="control-group"><label>Volume</label><input id="volume" type="range" min="0" max="1" step=".05" value="1"></div><div class="control-group"><label>Overlay text</label><input id="overlayInput" type="text" placeholder="Add title or caption" value="'+esc(overlayText)+'"></div><div class="control-group"><button class="btn ghost" id="resetTrim">Reset this clip trim</button></div>';
$('trimStart').oninput=e=>{c.start=Math.min(+e.target.value,c.end-.05);$('inVal').textContent=fmt(c.start);if(video.src===a.url)video.currentTime=c.start;renderTimeline();};$('trimEnd').oninput=e=>{c.end=Math.max(+e.target.value,c.start+.05);$('outVal').textContent=fmt(c.end);renderTimeline();};$('speed').onchange=e=>video.playbackRate=+e.target.value;$('volume').oninput=e=>video.volume=+e.target.value;$('overlayInput').oninput=e=>{overlayText=e.target.value;prepareTextOverlay();if(textItems.length)textItems[textItems.length-1].label=overlayText||'Text';else if(overlayText){const start=playheadTime();textItems.push({label:overlayText,start,end:start+3});}renderTimeline();};$('resetTrim').onclick=()=>{c.start=0;c.end=a.duration;setPreviewForClip(selectedClip);};applyClipEffect(c);}


const AUDIO_EFFECTS={
 clean:{label:'Clean Voice',ff:'highpass=f=75,lowpass=f=15000'},
 voice:{label:'Voice Clarity',ff:'highpass=f=90,equalizer=f=2500:t=q:w=1:g=3,acompressor=threshold=0.12:ratio=3:attack=15:release=180'},
 bass:{label:'Deep Bass',ff:'bass=g=7:f=100'},
 radio:{label:'Radio Voice',ff:'highpass=f=300,lowpass=f=3400,acompressor=threshold=0.1:ratio=4'},
 telephone:{label:'Telephone',ff:'highpass=f=450,lowpass=f=3200'},
 warm:{label:'Warm Tone',ff:'equalizer=f=180:t=q:w=1:g=3,equalizer=f=5000:t=q:w=1:g=-1.5'},
 bright:{label:'Bright Audio',ff:'equalizer=f=5000:t=q:w=1:g=4'},
 muffled:{label:'Muffled',ff:'lowpass=f=1800'},
 echo:{label:'Echo',ff:'aecho=0.8:0.7:700:0.35'},
 reverb:{label:'Room Reverb',ff:'aecho=0.8:0.88:60|120|180:0.35|0.25|0.15'},
 chorus:{label:'Chorus',ff:'chorus=0.7:0.9:55:0.4:0.25:2'},
 robot:{label:'Robot / Metallic',ff:'aecho=0.8:0.88:35:0.4,highpass=f=180'},
 underwater:{label:'Underwater',ff:'lowpass=f=700,highpass=f=100'}
};
const FILTER_PRESETS={
 natural:{label:'Natural',css:'none',ff:''},
 clean:{label:'Clean',css:'contrast(1.05) saturate(1.05)',ff:'eq=contrast=1.05:saturation=1.05'},
 warm:{label:'Warm',css:'sepia(.18) saturate(1.12)',ff:'colorbalance=rs=.04:gs=.01:bs=-.04'},
 cool:{label:'Cool',css:'hue-rotate(12deg) saturate(1.08)',ff:'colorbalance=rs=-.04:gs=.01:bs=.05'},
 vivid:{label:'Vivid',css:'saturate(1.45) contrast(1.12)',ff:'eq=saturation=1.45:contrast=1.12'},
 soft:{label:'Soft',css:'brightness(1.06) contrast(.92)',ff:'eq=brightness=.06:contrast=.92'},
 faded:{label:'Faded',css:'contrast(.86) brightness(1.08) saturate(.8)',ff:'eq=contrast=.86:brightness=.08:saturation=.8'},
 golden:{label:'Golden Hour',css:'sepia(.3) saturate(1.25) brightness(1.04)',ff:'colorbalance=rs=.08:gs=.025:bs=-.08,eq=saturation=1.25:brightness=.04'},
 ice:{label:'Icy Blue',css:'hue-rotate(175deg) saturate(.72) brightness(1.05)',ff:'colorbalance=rs=-.08:gs=.01:bs=.1,eq=saturation=.85'},
 fadedmono:{label:'Soft B&W',css:'grayscale(1) contrast(.9)',ff:'hue=s=0,eq=contrast=.9'},
portrait:{label:'Portrait Pop',css:'contrast(1.08) saturate(1.18) brightness(1.02)',ff:'eq=contrast=1.08:saturation=1.18:brightness=.02'},
 cinema:{label:'Cinema 238',css:'contrast(1.2) saturate(.9) brightness(.96)',ff:'eq=contrast=1.2:saturation=.9:brightness=-.04'},
 arctic:{label:'Arctic',css:'hue-rotate(18deg) saturate(.9) contrast(1.08)',ff:'colorbalance=rs=-.06:gs=.01:bs=.08'},
 rose:{label:'Rose',css:'sepia(.16) hue-rotate(320deg) saturate(1.2)',ff:'colorbalance=rs=.08:gs=-.02:bs=.03'},
 lavender:{label:'Lavender',css:'hue-rotate(285deg) saturate(.82)',ff:'colorbalance=rs=.04:gs=-.02:bs=.07'},
 forest:{label:'Forest',css:'hue-rotate(25deg) saturate(1.2) contrast(1.06)',ff:'colorbalance=rs=-.03:gs=.07:bs=-.04'},
 sunset:{label:'Sunset',css:'sepia(.22) saturate(1.5) hue-rotate(345deg)',ff:'colorbalance=rs=.1:gs=.02:bs=-.08,eq=saturation=1.25'},
 pastel:{label:'Pastel',css:'saturate(.72) brightness(1.12) contrast(.88)',ff:'eq=saturation=.72:brightness=.12:contrast=.88'},
 drama:{label:'Drama',css:'contrast(1.4) saturate(.88) brightness(.92)',ff:'eq=contrast=1.4:saturation=.88:brightness=-.08'},
 matte:{label:'Matte',css:'contrast(.88) brightness(1.06) saturate(.9)',ff:'eq=contrast=.88:brightness=.06:saturation=.9'},
 bleach:{label:'Bleach',css:'contrast(1.25) saturate(.55)',ff:'eq=contrast=1.25:saturation=.55'},
 amber:{label:'Amber',css:'sepia(.4) saturate(1.25)',ff:'colorbalance=rs=.1:gs=.03:bs=-.1'},
 emerald:{label:'Emerald',css:'hue-rotate(55deg) saturate(1.18)',ff:'colorbalance=rs=-.04:gs=.09:bs=-.03'},
 slate:{label:'Slate',css:'saturate(.6) contrast(1.1) hue-rotate(8deg)',ff:'eq=saturation=.6:contrast=1.1'}
};
const TRANSITIONS=[
 ['fade','Fade'],['dissolve','Cross Dissolve'],['wipeleft','Wipe Left'],['wiperight','Wipe Right'],['wipeup','Wipe Up'],['wipedown','Wipe Down'],['slideleft','Slide Left'],['slideright','Slide Right'],['slideup','Slide Up'],['slidedown','Slide Down'],['smoothleft','Smooth Left'],['smoothright','Smooth Right'],['smoothup','Smooth Up'],['smoothdown','Smooth Down'],['radial','Radial'],['pixelize','Pixelize'],['diagtl','Diagonal TL'],['diagtr','Diagonal TR'],['diagbl','Diagonal BL'],['diagbr','Diagonal BR'],['zoomin','Zoom In'],['fadeblack','Fade Through Black'],['fadewhite','Fade Through White'],['fadegrays','Fade Through Grey'],['distance','Distance'],['circleopen','Circle Open'],['circleclose','Circle Close']
];
function ensureStickerLayer(){const stage=$('stage');stage.style.position='relative';let layer=$('stickerLayer');if(!layer){layer=document.createElement('div');layer.id='stickerLayer';layer.style.cssText='position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden;';stage.appendChild(layer);}return layer;}
function renderStickerLayer(){
 const layer=ensureStickerLayer();layer.innerHTML='';
 const now=Math.max(0,Number(video.currentTime)||0);
 stickerItems.forEach((item,i)=>{
  if(item.start!=null&&(now<item.start||now>(item.end??item.start+3)))return;
  const node=document.createElement('span');node.textContent=typeof item==='string'?item:item.value;
  node.style.cssText='position:absolute;left:'+(item.x??(18+(i%5)*16))+'%;top:'+(item.y??(22+(Math.floor(i/5)%4)*18))+'%;transform:translate(-50%,-50%);font-size:clamp(30px,6vw,76px);line-height:1;filter:drop-shadow(0 3px 7px #000b);pointer-events:none;user-select:none;';
  layer.appendChild(node);
 });
}
function prepareTextOverlay(){const node=$('textOverlay');node.style.cssText='position:absolute;left:50%;top:82%;transform:translate(-50%,-50%);z-index:7;max-width:90%;text-align:center;white-space:pre-wrap;pointer-events:none;color:#fff;font-size:44px;font-weight:800;text-shadow:0 2px 8px #000;';node.textContent=overlayText;}

function showStudio(){
 const host=$('inspectorContent');
 const panel=$('toolSettingsPanel');if(panel)panel.classList.add('is-open');
 if(!host){toast('Tool settings panel is unavailable. Refresh the page and try again.');return;}
 if(studioMode==='audio'){
  const c=audioClips[selectedAudio];
  if(!c){host.innerHTML='<div class="inspector-empty">Select an audio clip in the AUDIO 1 track to edit its sound.</div>';return;}
  host.innerHTML='<div class="studio-banner"><b>♫ AUDIO CREATIVE STUDIO</b><small>Track '+(selectedAudio+1)+' · '+esc(assets[c.asset].name)+'</small></div><div class="control-group"><label>Audio volume · <span id="audVolVal">'+Math.round(c.volume*100)+'%</span></label><input id="audVol" type="range" min="0" max="200" value="'+Math.round(c.volume*100)+'"></div><div class="control-group"><label>Audio effect preset</label><div class="audio-effect-grid">'+Object.entries(AUDIO_EFFECTS).map(([k,v])=>'<button class="effect-chip '+((c.audioEffect||'clean')===k?'active':'')+'" data-audiofx="'+k+'">'+v.label+'</button>').join('')+'</div></div><div class="control-group"><label>Fade in · <span id="fadeInVal">'+c.fadeIn.toFixed(1)+'</span>s</label><input id="fadeIn" type="range" min="0" max="10" step=".1" value="'+c.fadeIn+'"></div><div class="control-group"><label>Fade out · <span id="fadeOutVal">'+c.fadeOut.toFixed(1)+'</span>s</label><input id="fadeOut" type="range" min="0" max="10" step=".1" value="'+c.fadeOut+'"></div><div class="control-group"><label>Voice changer</label><select id="voiceEffect"><option value="normal">Original</option><option value="deep">Deep voice</option><option value="high">High pitch</option><option value="robot">Robot</option><option value="echo">Echo</option></select></div><div class="control-group"><label>Speed</label><input id="audioSpeed" type="range" min=".5" max="2" step=".05" value="1"></div><button class="btn ghost" id="audioReset">Reset audio effects</button>';
  $('voiceEffect').value=c.voiceEffect||'normal';$('voiceEffect').onchange=e=>c.voiceEffect=e.target.value;$('audioSpeed').value=c.speed||1;$('audioSpeed').oninput=e=>c.speed=+e.target.value;$('audVol').oninput=e=>{c.volume=+e.target.value/100;$('audVolVal').textContent=e.target.value+'%';};$('fadeIn').oninput=e=>{c.fadeIn=+e.target.value;$('fadeInVal').textContent=c.fadeIn.toFixed(1);};$('fadeOut').oninput=e=>{c.fadeOut=+e.target.value;$('fadeOutVal').textContent=c.fadeOut.toFixed(1);};document.querySelectorAll('[data-audiofx]').forEach(b=>b.onclick=()=>{c.audioEffect=b.dataset.audiofx;showStudio();});$('audioReset').onclick=()=>{c.volume=1;c.audioEffect='clean';c.fadeIn=0;c.fadeOut=0;showStudio();};
  return;
 }
 host.innerHTML='<div class="studio-banner"><b>✦ '+({video:'EFFECTS',filters:'FILTERS',transition:'TRANSITIONS',audio:'AUDIO'}[studioMode]||'EDITING TOOLS')+' PANEL</b><small>Choose a tool from the left toolbar · settings appear here</small></div><div id="studioBody"></div>';
 const body=$('studioBody');
  if(studioMode==='text'){
  body.innerHTML='<div class="control-group"><label>Text / title</label><input id="studioTextInput" type="text" placeholder="Type your title" value="'+esc(overlayText)+'"></div><div class="control-group"><label>Text colour</label><input id="studioTextColor" type="color" value="#ffffff"></div><div class="control-group"><label>Text size</label><input id="studioTextSize" type="range" min="16" max="96" value="44"></div>';
  $('studioTextInput').oninput=e=>{overlayText=e.target.value;prepareTextOverlay();};$('studioTextColor').oninput=e=>$('textOverlay').style.color=e.target.value;$('studioTextSize').oninput=e=>$('textOverlay').style.fontSize=e.target.value+'px';
 }else if(studioMode==='stickers'){
  const packs={
   'Popular':['⭐','🔥','❤️','⚡','✨','👑','🎬','🚀','💥','🌟','🎵','🏆','💯','😍','🥳','👏','👍','💖','💫','🎉','🫶','🤩','😎','💎'],
   'Emotions':['😀','😂','🥹','😍','😘','😎','😭','😡','🤔','😴','🥰','🤯','😱','🤗','🙌','🙏','💪','🤝','🫡','🥺','😇','😈','🤩','😜'],
   'Fashion':['👗','👚','👕','👖','🧥','🥻','👘','🧢','👒','🎩','👑','👠','👟','🥾','👜','👛','💍','💄','🕶️','🧣','🧤','🎀','🪭','🪡'],
   'Love':['❤️','🩷','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💘','💝','💞','💕','💓','💗','💖','💟','💌','🌹','🌷','💐','🫶','💋'],
   'Arrows & Shapes':['➡️','⬅️','⬆️','⬇️','↗️','↘️','↙️','↖️','⭕','❌','✅','❗','❓','⭐','🔻','🔺','💠','🔷','🔶','🟣','🟡','🟢','🔴','⚫'],
   'Travel & Fun':['🚗','🏎️','🏍️','🚲','✈️','🚀','🚁','🚢','🌍','🏖️','⛰️','🌈','☀️','🌙','⚽','🏏','🎮','🎧','🎤','🎸','🎂','🎁','🎊','🎈']
  };
  const cats=Object.keys(packs);
  body.innerHTML='<div class="sticker-library"><div class="sticker-library-head"><b>Sticker Library</b><small>Choose a sticker · appears at the playhead</small></div><div class="sticker-categories">'+cats.map((c,i)=>'<button class="sticker-category '+(!i?'active':'')+'" data-sticker-cat="'+i+'">'+c+'</button>').join('')+'</div><div class="sticker-grid" id="stickerGrid"></div><div class="sticker-timing"><label>Sticker duration (seconds)</label><input id="stickerDuration" type="number" min="0.2" max="120" step="0.5" value="3"></div><button class="btn ghost" id="clearStickers">Remove all stickers</button></div>';
  const drawPack=(cat)=>{const grid=$('stickerGrid');grid.innerHTML=packs[cats[cat]].map((s,i)=>'<button class="sticker-choice" data-sticker-value="'+encodeURIComponent(s)+'" title="Add '+s+'">'+s+'</button>').join('');grid.querySelectorAll('[data-sticker-value]').forEach(b=>b.onclick=()=>{const value=decodeURIComponent(b.dataset.stickerValue),start=playheadTime(),duration=Math.max(.2,Math.min(120,Number($('stickerDuration').value)||3));stickerItems.push({label:value,value,start,end:start+duration,x:50,y:50});renderStickerLayer();renderTimeline();toast('Sticker added at the playhead.');});};
  body.querySelectorAll('[data-sticker-cat]').forEach(b=>b.onclick=()=>{body.querySelectorAll('[data-sticker-cat]').forEach(x=>x.classList.toggle('active',x===b));drawPack(+b.dataset.stickerCat);});
  drawPack(0);ensureStickerLayer();renderStickerLayer();
  $('clearStickers').onclick=()=>{stickerItems=[];renderStickerLayer();renderTimeline();toast('All stickers removed.');};
 }else if(studioMode==='adjustment'){
  const c=clips[selectedClip];body.innerHTML='<div class="control-group"><label>Brightness</label><input id="adjBright" type="range" min="50" max="150" value="100"></div><div class="control-group"><label>Contrast</label><input id="adjContrast" type="range" min="50" max="150" value="100"></div><div class="control-group"><label>Saturation</label><input id="adjSaturation" type="range" min="0" max="200" value="100"></div><p class="studio-note">Adjust the selected clip preview.</p>';
  ['adjBright','adjContrast','adjSaturation'].forEach(id=>$(id).oninput=()=>{if(!c)return;video.style.filter='brightness('+$('adjBright').value+'%) contrast('+$('adjContrast').value+'%) saturate('+$('adjSaturation').value+'%)';});
 }else if(studioMode==='transition'){
  body.innerHTML='<div class="control-group"><label>Transition between every adjacent clip</label><div class="transition-grid">'+TRANSITIONS.map(([k,v])=>'<button class="effect-chip '+(projectTransition===k?'active':'')+'" data-transition="'+k+'">'+v+'</button>').join('')+'</div></div><div class="control-group"><label>Transition duration (seconds) · <span id="transVal">'+transitionDuration.toFixed(2)+'</span>s</label><input id="transDuration" type="number" min="0.03" step="0.05" value="'+transitionDuration+'"></div><p class="studio-note">The selected transition is rendered between every adjacent clip during MP4 export. Add at least two clips, then choose a transition and duration. Preview playback uses direct cuts; the exported MP4 contains the selected transition.</p>';
  const transInput=$('transDuration'),minTransition=transitionFrameDuration(),maxTransition=maxAvailableTransitionDuration();transInput.min=minTransition.toFixed(3);if(Number.isFinite(maxTransition))transInput.max=maxTransition.toFixed(3);
  document.querySelectorAll('[data-transition]').forEach(b=>b.onclick=()=>{if(clips.length<2){toast('Add at least two video clips to use a transition.');return;}projectTransition=b.dataset.transition;{const at=selectedClip>=0?timelineStart(Math.min(clips.length-1,selectedClip+1)):0;transitionItems.push({label:TRANSITIONS.find(x=>x[0]===projectTransition)?.[1]||projectTransition,start:Math.max(0,at-transitionDuration/2),end:at+transitionDuration/2});}renderTimeline();showStudio();});
  transInput.onchange=e=>{const requested=Number(e.target.value),max=maxAvailableTransitionDuration(),min=transitionFrameDuration();if(!Number.isFinite(requested)||requested<=0){e.target.value=transitionDuration.toFixed(2);return toast('Enter a valid transition duration.');}if(Number.isFinite(max)&&max<min)return toast('The neighbouring clips are too short for a transition at the selected frame rate.');transitionDuration=Math.max(min,Math.min(requested,max));e.target.value=transitionDuration.toFixed(2);$('transVal').textContent=transitionDuration.toFixed(2);if(transitionDuration<requested)toast('Duration limited to '+transitionDuration.toFixed(2)+'s by the shortest neighbouring clip.');};
 }else if(studioMode==='audio'){
  body.innerHTML='<p class="studio-note">Choose an audio clip on the AUDIO 1 timeline track to open its sound controls. Import music or voice recordings from Media.</p>';
 }else if(studioMode==='cinematic'){
  const c=clips[selectedClip];
  const looks=[['cinematic','Cinematic Teal'],['teal','Teal + Orange'],['noir','Film Noir'],['vintage','Vintage Film'],['dream','Dream Glow'],['vhs','Retro VHS'],['night','Night Mood'],['glow','Neon Pop'],['film','Film Grain'],['bleach','Bleach Bypass']];
  body.innerHTML='<div class="studio-banner"><b>◈ CINEMATIC LOOKS</b><small>Choose a look for the selected video clip</small></div>'+(c?'<div class="control-group"><label>Creative looks</label><div class="effect-grid">'+looks.map(([k,label])=>'<button class="effect-chip '+((c.effect||'none')===k?'active':'')+'" data-cinematic="'+k+'">'+label+'</button>').join('')+'</div></div><div class="control-group"><label>Look intensity · <span id="cineIntensity">'+(c.intensity??75)+'%</span></label><input id="cineStrength" type="range" min="0" max="100" value="'+(c.intensity??75)+'"></div><div class="control-group"><label>Apply look from · <b id="cineFromVal">'+(c.effectFrom??0).toFixed(2)+'</b>s</label><input id="cineFrom" type="range" min="0" max="'+Math.max(.05,c.end-c.start)+'" step=".05" value="'+(c.effectFrom??0)+'"><label>Apply look until · <b id="cineToVal">'+(c.effectTo??(c.end-c.start)).toFixed(2)+'</b>s</label><input id="cineTo" type="range" min="0" max="'+Math.max(.05,c.end-c.start)+'" step=".05" value="'+(c.effectTo??(c.end-c.start))+'"></div><p class="studio-note">These looks use the existing clip effect pipeline and are included in MP4 export where the selected effect is supported.</p>':'<div class="inspector-empty"><b>Select a video clip first</b><p>Add a clip to the timeline, then choose a cinematic look.</p></div>');
  if(c){
   document.querySelectorAll('[data-cinematic]').forEach(b=>b.onclick=()=>{c.effect=b.dataset.cinematic;c.intensity=c.intensity??75;applyClipEffect(c);renderTimeline();showStudio();});
   $('cineStrength').oninput=e=>{c.intensity=+e.target.value;$('cineIntensity').textContent=c.intensity+'%';applyClipEffect(c);};
   $('cineFrom').oninput=e=>{c.effectFrom=Math.min(+e.target.value,c.effectTo-.05);$('cineFromVal').textContent=c.effectFrom.toFixed(2);applyClipEffect(c);renderTimeline();};
   $('cineTo').oninput=e=>{c.effectTo=Math.max(+e.target.value,c.effectFrom+.05);$('cineToVal').textContent=c.effectTo.toFixed(2);applyClipEffect(c);renderTimeline();};
  }
 }else if(studioMode==='filters'){
  const c=clips[selectedClip];
  const duration=c?Math.max(.05,c.end-c.start):1;if(c){c.filterFrom=c.filterFrom??0;c.filterTo=c.filterTo??duration;}
  body.innerHTML='<div class="control-group"><label>Color filters · choose one preset</label><div class="filter-grid">'+Object.entries(FILTER_PRESETS).map(([k,v])=>'<button class="filter-chip '+((c?.filter||'natural')===k?'active':'')+'" data-filter="'+k+'"><span class="filter-swatch swatch-'+k+'"></span>'+v.label+'</button>').join('')+'</div></div>'+(c?'<div class="control-group timing-group"><label>Apply from · <b id="filterFromVal">'+c.filterFrom.toFixed(2)+'</b>s</label><input id="filterFrom" type="range" min="0" max="'+duration+'" step=".05" value="'+c.filterFrom+'"><label>Apply until · <b id="filterToVal">'+c.filterTo.toFixed(2)+'</b>s</label><input id="filterTo" type="range" min="0" max="'+duration+'" step=".05" value="'+c.filterTo+'"></div>':'')+'<div class="studio-note">Choose a clip, select a look, then set the exact section of that clip where the filter should appear. The filter range is visible on the timeline and included in supported MP4 export.</div>';
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{if(!c){toast('Select a video clip first.');return;}c.filter=b.dataset.filter;applyClipEffect(c);renderTimeline();showStudio();});
  if(c){$('filterFrom').oninput=e=>{c.filterFrom=Math.min(+e.target.value,c.filterTo-.05);$('filterFromVal').textContent=c.filterFrom.toFixed(2);applyClipEffect(c);};$('filterTo').oninput=e=>{c.filterTo=Math.max(+e.target.value,c.filterFrom+.05);$('filterToVal').textContent=c.filterTo.toFixed(2);applyClipEffect(c);};}
 }else{
  const c=clips[selectedClip];
  const duration=c?Math.max(.05,c.end-c.start):1;if(c){c.effectFrom=c.effectFrom??0;c.effectTo=c.effectTo??duration;}
  body.innerHTML='<div class="control-group"><label>Video effects · choose one</label><div class="effect-grid">'+Object.entries(EFFECTS).map(([k,v])=>'<button class="effect-chip '+((c?.effect||'none')===k?'active':'')+'" data-studiofx="'+k+'">'+v.label+'</button>').join('')+'</div></div><div class="control-group"><label>Effect strength · <span id="studioIntensity">'+(c?.intensity??75)+'%</span></label><input id="studioStrength" type="range" min="0" max="100" value="'+(c?.intensity??75)+'" '+(!c?'disabled':'')+'></div>'+(c?'<div class="control-group timing-group"><label>Effect starts · <b id="effectFromVal">'+c.effectFrom.toFixed(2)+'</b>s</label><input id="effectFrom" type="range" min="0" max="'+duration+'" step=".05" value="'+c.effectFrom+'"><label>Effect ends · <b id="effectToVal">'+c.effectTo.toFixed(2)+'</b>s</label><input id="effectTo" type="range" min="0" max="'+duration+'" step=".05" value="'+c.effectTo+'"></div>':'')+'<div class="studio-note">Select a clip, choose an effect and set when it starts and ends. Timing is relative to the selected clip.</div>';
  document.querySelectorAll('[data-studiofx]').forEach(b=>b.onclick=()=>{if(!c){toast('Select a video clip first.');return;}c.effect=b.dataset.studiofx;c.intensity=c.intensity??75;applyClipEffect(c);renderTimeline();showStudio();});
  if(c){$('effectFrom').oninput=e=>{c.effectFrom=Math.min(+e.target.value,c.effectTo-.05);$('effectFromVal').textContent=c.effectFrom.toFixed(2);applyClipEffect(c);};$('effectTo').oninput=e=>{c.effectTo=Math.max(+e.target.value,c.effectFrom+.05);$('effectToVal').textContent=c.effectTo.toFixed(2);applyClipEffect(c);};}
  $('studioStrength').oninput=e=>{if(!c)return;c.intensity=+e.target.value;$('studioIntensity').textContent=c.intensity+'%';applyClipEffect(c);};
 }
}

function stopPlayback(){playing=false;clearInterval(playTimer);video.pause();$('playBtn').textContent='▶';}
async function playTimeline(){
 if(!clips.length){toast('Add a video clip first.');return;}
 let idx=Math.max(0,selectedClip);
 playing=true;$('playBtn').textContent='Ⅱ';
 while(idx<clips.length&&playing){
  await setPreviewForClip(idx,false,true);
  if(!playing)break;
  const c=clips[idx];
  try{await video.play();}catch(err){playing=false;toast('Playback blocked or video format unsupported. Try MP4 (H.264).');break;}
  await new Promise(resolve=>{
   let finished=false;
   const done=()=>{if(finished)return;finished=true;video.removeEventListener('timeupdate',tick);video.removeEventListener('ended',done);resolve();};
   const tick=()=>{if(!playing||video.currentTime>=c.end-.04||video.ended)done();};
   video.addEventListener('timeupdate',tick);video.addEventListener('ended',done);
   if(!playing||video.currentTime>=c.end-.04)done();
  });
  video.pause();
  if(playing)idx++;
 }
 playing=false;$('playBtn').textContent='▶';
}
$('playBtn').onclick=async()=>{
 if(playing||!video.paused){stopPlayback();return;}
 if(selectedClip<0){toast('Select a video clip on the timeline first.');return;}
 playTimeline();
};
video.onplay=()=>{$('playBtn').textContent='Ⅱ';};
video.onpause=()=>{if(!playing)$('playBtn').textContent='▶';};
video.ontimeupdate=()=>{renderStickerLayer();const c=clips[selectedClip];if(!c)return;applyClipEffect(c);updatePreviewLabels();if(playing&&video.currentTime>=c.end-.04){video.pause();}else if(!playing&&video.currentTime>=c.end){video.pause();video.currentTime=c.end;}};

$('seek').oninput=e=>{const c=clips[selectedClip];if(c)video.currentTime=c.start+(+e.target.value);};$('muteBtn').onclick=()=>{video.muted=!video.muted;$('muteBtn').textContent=video.muted?'🔇':'🔊';};
$('splitBtn').onclick=splitSelected;
$('deleteLeftBtn').onclick=()=>trimSelected('left');
$('deleteRightBtn').onclick=()=>trimSelected('right');
$('deleteBtn').onclick=deleteSelected;
$('undoEditBtn').onclick=undoEdit;
$('audioImportBtn').onclick=()=>$('audioImportInput').click();
$('audioImportInput').onchange=e=>{importFiles(e.target.files);e.target.value='';};
$('mediaImportBtn').onclick=()=>$('fileInput').click();

function openPicker(){$('fileInput').click();}$('importBtn').onclick=$('importSide').onclick=$('stageImport').onclick=openPicker;$('dropzone').onclick=openPicker;fileInput.onchange=e=>{importFiles(e.target.files);fileInput.value='';};['dragover','drop'].forEach(ev=>$('dropzone').addEventListener(ev,e=>{e.preventDefault();$('dropzone').classList.toggle('drag',ev==='dragover');if(ev==='drop')importFiles(e.dataTransfer.files);}));
$('ratio').onchange=e=>$('stage').style.aspectRatio=e.target.value.replace(':',' / ');
$('newProject').onclick=()=>{if(!confirm('Start a new project? All imported media and timeline edits will be cleared.'))return;stopPlayback();assets.forEach(a=>URL.revokeObjectURL(a.url));assets=[];clips=[];audioClips=[];selectedAsset=selectedClip=-1;video.removeAttribute('src');video.load();video.style.display='none';$('emptyState').style.display='block';$('assetList').innerHTML='';$('textOverlay').textContent='';overlayText='';$('inspectorContent').innerHTML='<div class="inspector-empty">Select a clip or import media to see editing controls.</div>';renderTimeline();};
$('zoomIn').onclick=()=>{zoom=Math.min(4,zoom+.25);renderTimeline();};$('zoomOut').onclick=()=>{zoom=Math.max(.5,zoom-.25);renderTimeline();};
let ffmpegInstance=null,ffmpegLoading=null;
async function getFFmpeg(){
 if(ffmpegInstance)return ffmpegInstance;
 if(!ffmpegLoading)ffmpegLoading=(async()=>{
  toast('Loading MP4 export engine (first load may take a minute)…');
  let FFmpeg,toBlobURL;
  let moduleError=null;
  for(const cdn of ['https://cdn.jsdelivr.net/npm','https://unpkg.com']){
   try{
    ({FFmpeg}=await import(cdn+'/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js'));
    ({toBlobURL}=await import(cdn+'/@ffmpeg/util@0.12.1/dist/esm/index.js'));
    break;
   }catch(err){moduleError=err;console.warn('FFmpeg module CDN failed: '+cdn,err);FFmpeg=null;toBlobURL=null;}
  }
  if(!FFmpeg||!toBlobURL)throw new Error('FFmpeg JavaScript modules could not load from jsDelivr or unpkg. '+(moduleError?.message||''));
  const ff=new FFmpeg();
  ff.on('log',({message})=>{if(message){window.JESUS_LAST_FFMPEG_LOG=message;if(/frame=/.test(message))$('exportBtn').textContent='Rendering…';}});
  ff.on('progress',({progress})=>{$('exportBtn').textContent='Rendering '+Math.max(0,Math.min(99,Math.round(progress*100)))+'%';});
  const coreBases=[
   'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd',
   'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd'
  ];
  let coreError=null,loaded=false;
  for(const base of coreBases){
   try{
    const coreURL=await toBlobURL(base+'/ffmpeg-core.js','text/javascript');
    const wasmURL=await toBlobURL(base+'/ffmpeg-core.wasm','application/wasm');
    await ff.load({coreURL,wasmURL});
    loaded=true;break;
   }catch(loadError){coreError=loadError;console.warn('FFmpeg core load failed from '+base,loadError);}
  }
  if(!loaded)throw new Error('Could not load the video export engine from either CDN. Check your internet connection, ad blocker, firewall or browser permissions. '+(coreError?.message||''));
  ffmpegInstance=ff;return ff;
 })();
 try{return await ffmpegLoading;}catch(err){ffmpegLoading=null;throw err;}
}
$('exportBtn').onclick=async()=>{
 if(!clips.length){toast('Add at least one video clip before exporting.');return;}
 const btn=$('exportBtn');if(btn.dataset.busy==='1')return;btn.dataset.busy='1';btn.disabled=true;
 let ff;
 try{
  ff=await getFFmpeg();
  const names=[],inputs=[],filters=[],labels=[];
  for(let i=0;i<clips.length;i++){
   const c=clips[i],a=assets[c.asset],ext=(a.file.name.split('.').pop()||'mp4').replace(/[^a-z0-9]/gi,'').toLowerCase();
   const name='video_'+i+'.'+ext;await ff.writeFile(name,new Uint8Array(await a.file.arrayBuffer()));names.push(name);
   const fx=EFFECTS[c.effect||'none']?.ff((c.intensity??75)/100)||'',filterFx=FILTER_PRESETS[c.filter||'natural']?.ff||'';
   const clipDuration=Math.max(.05,c.end-c.start);
   const boundaries=[0,clipDuration];
   [[c.effectFrom??0,c.effectTo??clipDuration],[c.filterFrom??0,c.filterTo??clipDuration]].forEach(([from,to])=>{[from,to].forEach(v=>{const n=Math.max(0,Math.min(clipDuration,Number(v)||0));if(n>0&&n<clipDuration)boundaries.push(n);});});
   const cuts=[...new Set(boundaries)].sort((a,b)=>a-b),segmentCount=cuts.length-1;
   const splitLabels=Array.from({length:segmentCount},(_,j)=>'[v'+i+'s'+j+']');
   filters.push('['+i+':v]split='+segmentCount+splitLabels.join(''));
   const segmentLabels=[];
   for(let j=0;j<segmentCount;j++){
    const from=cuts[j],to=cuts[j+1],mid=(from+to)/2;
    const effectOn=(c.effect||'none')!=='none'&&mid>=(c.effectFrom??0)&&mid<=(c.effectTo??clipDuration);
    const filterOn=(c.filter||'natural')!=='natural'&&mid>=(c.filterFrom??0)&&mid<=(c.filterTo??clipDuration);
    const activeFx=[effectOn?fx:'',filterOn?filterFx:''].filter(Boolean).join(',');
    const seg='[v'+i+'part'+j+']';segmentLabels.push(seg);
    filters.push(splitLabels[j]+'trim=start='+(c.start+from).toFixed(3)+':end='+(c.start+to).toFixed(3)+',setpts=PTS-STARTPTS'+(activeFx?','+activeFx:'')+',__EXPORT_SCALE__,setsar=1,fps=30,settb=1/1000,format=yuv420p'+seg);
   }
   filters.push(segmentLabels.join('')+'concat=n='+segmentCount+':v=1:a=0[v'+i+']');labels.push('[v'+i+']');
   inputs.push('-i',name);
  }
  let outputDuration=clips[0].end-clips[0].start;
  if(clips.length===1){filters.push(labels[0]+'null[vout]');}
  else{
   let accumulated=outputDuration,prev=labels[0];
   for(let i=1;i<clips.length;i++){
    const previousLength=clips[i-1].end-clips[i-1].start,currentLength=clips[i].end-clips[i].start;
    const frame=transitionFrameDuration(),maxDuration=Math.min(previousLength,currentLength)-frame,requested=Math.max(frame,Number(transitionDuration)||0.6),dur=Math.min(requested,maxDuration);
    if(maxDuration<frame||dur<frame)throw new Error('Clip '+(i+1)+' is too short for a transition at '+exportFrameRate()+' fps. Trim less or choose a shorter transition.');
    const next='[vx'+i+']',off=Math.max(0,accumulated-dur);
    filters.push(prev+labels[i]+'xfade=transition='+projectTransition+':duration='+dur.toFixed(3)+':offset='+off.toFixed(3)+next);
    prev=next;accumulated+=currentLength-dur;
   }
   outputDuration=accumulated;filters.push(prev+'null[vout]');
  }
  const audioLabels=[];
  for(let i=0;i<audioClips.length;i++){
   const a=assets[audioClips[i].asset],ext=(a.file.name.split('.').pop()||'mp3').replace(/[^a-z0-9]/gi,'').toLowerCase(),name='audio_'+i+'.'+ext;
   await ff.writeFile(name,new Uint8Array(await a.file.arrayBuffer()));inputs.push('-stream_loop','-1','-i',name);
   const inputIndex=clips.length+i,ac=audioClips[i],af=AUDIO_EFFECTS[ac.audioEffect||'clean']?.ff||'';let chain='['+inputIndex+':a]atrim=duration='+outputDuration.toFixed(3)+',asetpts=PTS-STARTPTS'+(af?','+af:'')+(ac.voiceEffect==='deep'?',asetrate=44100*0.82,aresample=44100':ac.voiceEffect==='high'?',asetrate=44100*1.22,aresample=44100':ac.voiceEffect==='robot'?',aecho=0.8:0.88:60:0.4':ac.voiceEffect==='echo'?',aecho=0.8:0.7:80:0.35':'')+',atempo='+Math.max(.5,Math.min(2,ac.speed||1)).toFixed(2)+',volume='+(ac.volume??1);if(ac.fadeIn>0)chain+=',afade=t=in:st=0:d='+Math.min(ac.fadeIn,outputDuration).toFixed(2);if(ac.fadeOut>0)chain+=',afade=t=out:st='+Math.max(0,outputDuration-ac.fadeOut).toFixed(2)+':d='+Math.min(ac.fadeOut,outputDuration).toFixed(2);filters.push(chain+'[a'+i+']');audioLabels.push('[a'+i+']');
  }
  if(audioLabels.length)filters.push(audioLabels.join('')+'amix=inputs='+audioLabels.length+':duration=longest:dropout_transition=2[aout]');
  const ratio=$('ratio').value;
  const size=String(window.JESUS_EXPORT_SIZE||'1080'),fps=exportFrameRate();
  const baseW=size==='4k'?3840:size==='720'?1280:1920,baseH=size==='4k'?2160:size==='720'?720:1080;
  const aspect=ratio==='9:16'?9/16:ratio==='4:5'?4/5:ratio==='1:1'?1:16/9;
  const w=aspect<1?Math.round(baseH*aspect):baseW,h=aspect<1?baseH:Math.round(baseW/aspect);
  // Apply the selected delivery resolution and frame rate to every video stream.
  const exportScale='scale='+w+':'+h+':force_original_aspect_ratio=decrease,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2';
  for(let i=0;i<filters.length;i++)filters[i]=filters[i].replaceAll('__EXPORT_SCALE__',exportScale).replaceAll('fps=30,settb=1/30','fps='+fps+',settb=1/1000');
  if(size==='4k')toast('4K rendering uses substantial memory. Keep clips short if your browser runs out of memory.');
  const args=[...inputs,'-filter_complex',filters.join(';'),'-map','[vout]'];
  if(audioLabels.length)args.push('-map','[aout]');else args.push('-an');
  args.push('-c:v','libx264','-preset','ultrafast','-threads','1','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart','-t',outputDuration.toFixed(3));
  if(audioLabels.length)args.push('-c:a','aac','-b:a','192k');
  args.push('tamil-pasanga-vtc-video.mp4');
  toast('Rendering your edited MP4…');
  try{await ff.deleteFile('tamil-pasanga-vtc-video.mp4');}catch(_){}
  const exitCode=await ff.exec(args);
  if(exitCode!==0)throw new Error('FFmpeg render stopped with code '+exitCode+'. '+(window.JESUS_LAST_FFMPEG_LOG||'Check browser console for FFmpeg details.'));
  const data=await ff.readFile('tamil-pasanga-vtc-video.mp4');
  if(!data||!data.length)throw new Error('The renderer finished but produced an empty MP4 file.');
  const blob=new Blob([data.buffer],{type:'video/mp4'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='tamil-pasanga-vtc-video.mp4';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  toast('MP4 export complete!'); 
 }catch(err){console.error('MP4 export error:',err,'Last FFmpeg log:',window.JESUS_LAST_FFMPEG_LOG);toast('Export failed: '+(err?.message||'unknown rendering error')+'. If the engine cannot load, allow CDN access; if memory runs low, try 720p and shorter clips.');}
 finally{btn.dataset.busy='0';btn.disabled=false;btn.textContent='Export video';}
};
/* Progressive disclosure: keep the tool rail grouped and expandable instead of showing every option at once. */
(()=>{
 const rail=document.querySelector('#videoApp .left-panel');if(!rail)return;
 const labels=[...rail.querySelectorAll(':scope > .tool-group-label')];
 labels.forEach((label,index)=>{
  const group=document.createElement('details');group.className='tool-category';group.open=index===0;
  const summary=document.createElement('summary');summary.textContent=label.textContent.trim();group.append(summary);
  const nodes=[];let next=label.nextElementSibling;
  while(next&& !next.classList.contains('tool-group-label')&&!next.classList.contains('storage')){
   const current=next;next=next.nextElementSibling;nodes.push(current);
  }
  label.before(group);nodes.forEach(node=>group.append(node));label.remove();
 });
})();
document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tool').forEach(x=>x.classList.remove('active'));b.classList.add('active');const t=b.dataset.tool;const category=b.closest('.tool-category');if(category)category.open=true;if(t==='media')$('mediaPanel').scrollIntoView({behavior:'smooth'});else if(t==='cut'){$('timelineInfo').scrollIntoView({behavior:'smooth',block:'nearest'});if(selectedClip>=0){toast('Move the playhead and use Split at playhead to cut your clip.');}else toast('Add a video to the timeline, then select it to cut or split.');}else if(t==='merge'){const n=clips.length;$('inspectorContent').innerHTML='<div class="studio-banner"><b>CLIP MERGE WORKSPACE</b><small>Join clips in timeline order</small></div><p class="studio-note">'+n+' video clip(s) are currently arranged on your timeline. Drag clips to reorder them. Export MP4 to render them as one merged video.</p><button class="btn primary" id="mergeExport" '+(!n?'disabled':'')+'>Export merged video</button>';$('mergeExport')?.addEventListener('click',()=>$('exportBtn').click());}else if(t==='text'){studioMode='text';showStudio();}else if(t==='stickers'){studioMode='stickers';showStudio();}else if(t==='adjustment'){studioMode='adjustment';showStudio();}else if(t==='cinematic'){studioMode='cinematic';showStudio();}else if(t==='audio'){studioMode='audio';showStudio();}else{studioMode=t==='transitions'?'transition':t==='filters'?'filters':'video';showStudio();} if(!['media','cut','merge'].includes(t))$('toolSettingsPanel')?.scrollIntoView({behavior:'smooth',block:'nearest'});});
renderTimeline();
/* Dedicated image editing studio: separate media, state, controls and export */
let imageItems=[],imageSelected=-1,imageState={brightness:100,contrast:100,saturation:100,warmth:0,hue:0,blur:0,filter:'original',effect:'none',rotation:0,flipX:1,flipY:1,crop:'free',text:'',textSize:54,textColor:'#ffffff'};
const IMAGE_FILTERS={
 original:{label:'Original',css:''},cinema:{label:'Cinema',css:'contrast(1.18) saturate(.92) brightness(.96)'},portrait:{label:'Portrait',css:'brightness(1.05) contrast(1.08) saturate(1.12)'},golden:{label:'Golden Hour',css:'sepia(.28) saturate(1.25) brightness(1.04)'},moody:{label:'Moody',css:'brightness(.82) contrast(1.3) saturate(.82)'},vivid:{label:'Vivid',css:'saturate(1.55) contrast(1.12)'},pastel:{label:'Pastel',css:'brightness(1.12) contrast(.88) saturate(.78)'},noir:{label:'Noir',css:'grayscale(1) contrast(1.4)'},vintage:{label:'Vintage',css:'sepia(.72) contrast(1.08)'},arctic:{label:'Arctic',css:'hue-rotate(16deg) saturate(.9) contrast(1.08)'},rose:{label:'Rose',css:'sepia(.15) hue-rotate(320deg) saturate(1.25)'},forest:{label:'Forest',css:'hue-rotate(28deg) saturate(1.2)'},matte:{label:'Matte',css:'contrast(.88) brightness(1.07) saturate(.86)'},film:{label:'Film',css:'contrast(1.12) saturate(.9) sepia(.12)'},fade:{label:'Fade',css:'contrast(.84) brightness(1.1) saturate(.8)'}
};
const IMAGE_EFFECTS={
 none:{label:'None',css:''},blur:{label:'Soft Focus',css:'blur(1.4px)'},glow:{label:'Dream Glow',css:'brightness(1.13) saturate(1.18)'},negative:{label:'Negative',css:'invert(1)'},mono:{label:'Monochrome',css:'grayscale(1)'},sharpen:{label:'Crisp Contrast',css:'contrast(1.22) saturate(1.08)'},warm:{label:'Warm Light',css:'sepia(.22) brightness(1.05)'},cool:{label:'Cool Tone',css:'hue-rotate(14deg) saturate(.9)'},duotone:{label:'Dramatic',css:'grayscale(.55) contrast(1.45)'},dream:{label:'Hazy Dream',css:'blur(.5px) brightness(1.1) contrast(.92)'}
};
function currentImage(){return imageItems[imageSelected]||null;}
function imageCss(){const f=IMAGE_FILTERS[imageState.filter]?.css||'',e=IMAGE_EFFECTS[imageState.effect]?.css||'';return [f,e,'brightness('+imageState.brightness+'%)','contrast('+imageState.contrast+'%)','saturate('+imageState.saturation+'%)','hue-rotate('+imageState.hue+'deg)','blur('+imageState.blur+'px)'].join(' ');}
function imageCanvasDraw(){
 const item=currentImage(),canvas=$('imageCanvas'),ctx=canvas.getContext('2d');if(!item)return;
 const img=item.img;if(!img.complete||!img.naturalWidth)return;
 const rotated=Math.abs(imageState.rotation%180)===90,sw=img.naturalWidth,sh=img.naturalHeight;
 canvas.width=rotated?sh:sw;canvas.height=rotated?sw:sh;
 ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(imageState.rotation*Math.PI/180);ctx.scale(imageState.flipX,imageState.flipY);
 const ratio=imageState.crop==='1:1'?1:imageState.crop==='4:5'?.8:imageState.crop==='16:9'?16/9:imageState.crop==='9:16'?9/16:sw/sh;
 let dw=sw,dh=sh;if(sw/sh>ratio)dw=sh*ratio;else dh=sw/ratio;
 ctx.filter=imageCss();ctx.drawImage(img,-dw/2,-dh/2,dw,dh);ctx.filter='none';
 if(imageState.text){const size=Math.max(16,Number(imageState.textSize)||54);ctx.font='700 '+size+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=Math.max(2,size/14);ctx.strokeStyle='rgba(0,0,0,.65)';ctx.fillStyle=imageState.textColor;ctx.strokeText(imageState.text,0,dh*.34);ctx.fillText(imageState.text,0,dh*.34);}
 ctx.restore();
 $('imageCanvas').hidden=false;$('imageEmpty').hidden=true;$('imageStatus').textContent=item.name;$('imageDimensions').textContent=canvas.width+' × '+canvas.height;
}
function loadImageItem(item,index){imageSelected=index;const img=new Image();img.onload=()=>{item.img=img;imageState={brightness:100,contrast:100,saturation:100,warmth:0,hue:0,blur:0,filter:'original',effect:'none',rotation:0,flipX:1,flipY:1,crop:'free',text:'',textSize:54,textColor:'#ffffff'};imageCanvasDraw();renderImageLibrary();showImageControls('adjust');};img.onerror=()=>toast('This image could not be opened.');img.src=item.url;}
function importImageFiles(list){[...list].filter(f=>f.type.startsWith('image/')).forEach(file=>{const item={file,name:file.name,url:URL.createObjectURL(file),img:null};imageItems.push(item);if(imageSelected<0)loadImageItem(item,imageItems.length-1);});renderImageLibrary();if(![...list].some(f=>f.type.startsWith('image/')))toast('Choose an image file.');}
function renderImageLibrary(){$('imageCount').textContent=imageItems.length;$('imageLibrary').innerHTML=imageItems.map((it,i)=>'<div class="image-library-item"><img src="'+it.url+'" alt=""><span title="'+esc(it.name)+'">'+esc(it.name)+'</span><button data-pick-image="'+i+'" title="Open image">↗</button><button data-remove-image="'+i+'" title="Remove image">×</button></div>').join('');document.querySelectorAll('[data-pick-image]').forEach(b=>b.onclick=()=>loadImageItem(imageItems[+b.dataset.pickImage],+b.dataset.pickImage));document.querySelectorAll('[data-remove-image]').forEach(b=>b.onclick=()=>{const i=+b.dataset.removeImage;URL.revokeObjectURL(imageItems[i].url);imageItems.splice(i,1);if(imageSelected===i){imageSelected=-1;$('imageCanvas').hidden=true;$('imageEmpty').hidden=false;$('imageStatus').textContent='Import an image to begin';$('imageDimensions').textContent='No image';}else if(imageSelected>i)imageSelected--;renderImageLibrary();});}
function imageRange(label,key,min,max,step=1,suffix=''){return '<div class="control-group"><label>'+label+' · <span id="ival-'+key+'">'+imageState[key]+suffix+'</span></label><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+imageState[key]+'" data-image-range="'+key+'" data-suffix="'+suffix+'"></div>';}
function showImageControls(tab){
 const host=$('imageControls');$('imagePanelTitle').textContent=({adjust:'Adjustments',filters:'Photo Filters',effects:'Image Effects',transform:'Crop & Transform',text:'Text & Typography'})[tab]||'Adjustments';
 if(!currentImage()){host.innerHTML='<p class="studio-note">Import an image to unlock editing controls.</p>';return;}
 if(tab==='adjust')host.innerHTML=imageRange('Brightness','brightness',0,200,1,'%')+imageRange('Contrast','contrast',0,200,1,'%')+imageRange('Saturation','saturation',0,200,1,'%')+imageRange('Hue','hue',-180,180,1,'°')+imageRange('Soft blur','blur',0,12,.2,'px')+'<button class="btn ghost" id="resetImageAdjust">Reset adjustments</button>';
 else if(tab==='filters')host.innerHTML='<div class="filter-grid">'+Object.entries(IMAGE_FILTERS).map(([k,v])=>'<button class="filter-chip '+(imageState.filter===k?'active':'')+'" data-image-filter="'+k+'"><span class="filter-swatch"></span>'+v.label+'</button>').join('')+'</div>';
 else if(tab==='effects')host.innerHTML='<div class="effect-grid">'+Object.entries(IMAGE_EFFECTS).map(([k,v])=>'<button class="effect-chip '+(imageState.effect===k?'active':'')+'" data-image-effect="'+k+'">'+v.label+'</button>').join('')+'</div><p class="studio-note">Choose one image effect. Combine it with any color filter.</p>';
 else if(tab==='transform')host.innerHTML='<div class="control-group"><label>Crop aspect ratio</label><select id="imageCrop"><option value="free">Original</option><option value="1:1">Square 1:1</option><option value="4:5">Portrait 4:5</option><option value="16:9">Landscape 16:9</option><option value="9:16">Story 9:16</option></select></div><div class="control-group"><label>Rotate</label><div class="image-transform-buttons"><button class="btn ghost" id="rotateLeft">↶ 90°</button><button class="btn ghost" id="rotateRight">↷ 90°</button></div></div><div class="control-group"><label>Flip</label><div class="image-transform-buttons"><button class="btn ghost" id="flipH">↔ Horizontal</button><button class="btn ghost" id="flipV">↕ Vertical</button></div></div>';
 else host.innerHTML='<div class="control-group"><label>Text overlay</label><input type="text" id="imageText" placeholder="Type your title" value="'+esc(imageState.text)+'"></div><div class="control-group"><label>Text size</label><input type="range" min="16" max="150" value="'+imageState.textSize+'" id="imageTextSize"></div><div class="control-group"><label>Text color</label><input type="color" id="imageTextColor" value="'+imageState.textColor+'"></div><p class="studio-note">Text is placed near the upper-middle of the image. Export includes the text.</p>';
 host.querySelectorAll('[data-image-range]').forEach(el=>el.oninput=()=>{const k=el.dataset.imageRange;imageState[k]=+el.value;$('ival-'+k).textContent=el.value+el.dataset.suffix;imageCanvasDraw();});
 host.querySelectorAll('[data-image-filter]').forEach(b=>b.onclick=()=>{imageState.filter=b.dataset.imageFilter;imageCanvasDraw();showImageControls('filters');});
 host.querySelectorAll('[data-image-effect]').forEach(b=>b.onclick=()=>{imageState.effect=b.dataset.imageEffect;imageCanvasDraw();showImageControls('effects');});
 if($('resetImageAdjust'))$('resetImageAdjust').onclick=()=>{['brightness','contrast','saturation','hue','blur'].forEach(k=>imageState[k]=({brightness:100,contrast:100,saturation:100,hue:0,blur:0})[k]);showImageControls('adjust');imageCanvasDraw();};
 if($('imageCrop'))$('imageCrop').onchange=e=>{imageState.crop=e.target.value;imageCanvasDraw();};
 if($('rotateLeft'))$('rotateLeft').onclick=()=>{imageState.rotation=(imageState.rotation+270)%360;imageCanvasDraw();};
 if($('rotateRight'))$('rotateRight').onclick=()=>{imageState.rotation=(imageState.rotation+90)%360;imageCanvasDraw();};
 if($('flipH'))$('flipH').onclick=()=>{imageState.flipX*=-1;imageCanvasDraw();};
 if($('flipV'))$('flipV').onclick=()=>{imageState.flipY*=-1;imageCanvasDraw();};
 if($('imageText'))$('imageText').oninput=e=>{imageState.text=e.target.value;imageCanvasDraw();};
 if($('imageTextSize'))$('imageTextSize').oninput=e=>{imageState.textSize=+e.target.value;imageCanvasDraw();};
 if($('imageTextColor'))$('imageTextColor').oninput=e=>{imageState.textColor=e.target.value;imageCanvasDraw();};
}
document.querySelectorAll('[data-image-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-image-tab]').forEach(x=>x.classList.toggle('active',x===b));showImageControls(b.dataset.imageTab);});
function openImagePicker(){$('imageFileInput').click();}
$('imageImport').onclick=$('imageImportEmpty').onclick=openImagePicker;
$('imageFileInput').onchange=e=>{importImageFiles(e.target.files);e.target.value='';};
$('imageFit').onclick=()=>{const c=$('imageCanvas'),wrap=$('imageCanvasWrap');if(!c.hidden){c.style.maxWidth='100%';c.style.maxHeight='100%';}};
$('imageReset').onclick=()=>{if(!currentImage())return;loadImageItem(currentImage(),imageSelected);};
$('imageExport').onclick=()=>{if(!currentImage())return toast('Import an image first.');const c=$('imageCanvas');c.toBlob(blob=>{if(!blob)return toast('Image export failed.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(currentImage().name.replace(/\.[^.]+$/,'')||'vtc-image')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('PNG image exported.');},'image/png');};
$('enterVideo').onclick=()=>{$('modeGate').hidden=true;$('videoApp').hidden=false;document.body.classList.add('video-mode-open');};
$('backVideoModes').onclick=()=>{$('videoApp').hidden=true;$('imageStudio').hidden=true;$('modeGate').hidden=false;document.body.classList.remove('video-mode-open','image-mode-open');};
$('enterImage').onclick=()=>{$('modeGate').hidden=true;$('videoApp').hidden=true;$('imageStudio').hidden=false;document.body.classList.add('image-mode-open');if(!currentImage())openImagePicker();};
$('backToModes').onclick=()=>{$('imageStudio').hidden=true;$('videoApp').hidden=true;$('modeGate').hidden=false;document.body.classList.remove('image-mode-open','video-mode-open');};


window.JESUS_EDITOR_STATE=()=>({clips,selectedClip});

/* Premium UX feedback: subtle click sound and temporary export notice */
(()=>{
 let audioCtx=null,lastSound=0;
 document.addEventListener('click',e=>{
  const target=e.target.closest('button,[role="button"],.tool,.page-tab,.dash-studio-card,.dash-quick');
  if(!target||target.disabled||target.dataset.silentClick==='1')return;
  const now=Date.now();if(now-lastSound<45)return;lastSound=now;
  try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   audioCtx=audioCtx||new AC();if(audioCtx.state==='suspended')audioCtx.resume();
   const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
   osc.type='sine';osc.frequency.setValueAtTime(740,audioCtx.currentTime);
   osc.frequency.exponentialRampToValueAtTime(510,audioCtx.currentTime+.035);
   gain.gain.setValueAtTime(.0001,audioCtx.currentTime);
   gain.gain.exponentialRampToValueAtTime(.018,audioCtx.currentTime+.006);
   gain.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.055);
   osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+.06);
  }catch(_){}
 },true);
})();



