(() => {
 const $=id=>document.getElementById(id);
 const gate=$('modeGate'), video=$('videoApp'), image=$('imageStudio'), topbar=document.querySelector('body > .topbar');
 if(!gate||!video||!image){console.error('Studio layout elements missing');return;}
 const hide=(el)=>{el.hidden=true;el.style.setProperty('display','none','important');};
 const show=(el,display)=>{el.hidden=false;el.style.setProperty('display',display,'important');};
 function home(){show(gate,'flex');hide(video);hide(image);if(topbar)hide(topbar);document.body.classList.remove('video-mode-open','image-mode-open');}
 function openVideo(){hide(gate);hide(image);show(video,'grid');if(topbar)show(topbar,'flex');document.body.classList.add('video-mode-open');}
 function openImage(){hide(gate);hide(video);if(topbar)hide(topbar);show(image,'block');document.body.classList.add('image-mode-open');}
 $('enterVideo').onclick=openVideo;
 $('enterImage').onclick=()=>{openImage();};
 $('backVideoModes').onclick=home;
 $('backToModes').onclick=home;
 home();
 // Keep workspace hidden/visible even when the base stylesheet sets display:grid.
 window.addEventListener('pageshow',()=>{if(!document.body.classList.contains('video-mode-open')&&!document.body.classList.contains('image-mode-open'))home();});
})();