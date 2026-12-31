/* Experimental full-resolution native blur cache.
   One bounded surface, no network, readback, external dependencies, or flags.
   Unsupported DPR, hidden artwork, low-memory and errors use exact original CSS.
   This class is injected only by the experiment harness. */
class LTNativeArtworkCache {
 constructor(controller){
  this.owner=controller;this.img=controller.$('lt-player-background');this.canvas=null;this.pending=null;this.disposed=false;
  this.change=()=>{this.invalidate();this.schedule();};
  this.img.addEventListener('load',this.change);this.img.addEventListener('error',this.change);
  window.addEventListener('resize',this.change);
  this.observer=new MutationObserver(this.change);
  this.observer.observe(this.img,{attributes:true,attributeFilter:['src','hidden','class','style']});
  this.observer.observe(document.body,{attributes:true,attributeFilter:['data-lt-low-memory','data-lt-lite','data-lt-surface-style','data-lt-black-background']});
 }
 invalidate(){
  if(this.pending!==null){if(this.idle)cancelIdleCallback(this.pending);else clearTimeout(this.pending);this.pending=null;}
  if(this.canvas){this.canvas.remove();this.canvas.width=this.canvas.height=0;this.canvas=null;}
  delete this.img.dataset.ltCachedArtwork;this.key=null;
 }
 schedule(){
  if(this.disposed||this.pending!==null||this.canvas||!this.owner.nowPlaying.open||!this.owner.enabled)return;
  const callback=()=>{this.pending=null;this.build();};
  this.idle=typeof requestIdleCallback==='function';
  this.pending=this.idle?requestIdleCallback(callback,{timeout:500}):setTimeout(callback,100);
 }
 build(){
  if(this.disposed||this.canvas||!this.owner.nowPlaying.open||!this.owner.enabled||this.owner.prefs.lowMemory||this.img.hidden||!this.img.complete||!this.img.naturalWidth||devicePixelRatio!==1)return;
  const img=this.img,s=getComputedStyle(img),w=img.clientWidth,h=img.clientHeight;
  if(s.display==='none'||s.visibility==='hidden'||s.filter==='none'||!w||!h||w*h>1920*1080)return;
  let c,src;
  const start=performance.now();
  try{
   c=document.createElement('canvas');c.width=w;c.height=h;src=document.createElement('canvas');src.width=w;src.height=h;
   const crop=Math.max(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*crop,ih=img.naturalHeight*crop;
   const source=src.getContext('2d'),g=c.getContext('2d');
   if(!source||!g||!('filter' in g))throw Error('canvas filter unavailable');
   source.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);
   g.filter=s.filter;if(g.filter==='none')throw Error('filter rejected');g.drawImage(src,0,0);
   Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',opacity:s.opacity,transform:s.transform,transformOrigin:s.transformOrigin});
   c.setAttribute('aria-hidden','true');c.dataset.ltNativeArtworkCache='true';
   img.parentElement.append(c);this.canvas=c;img.dataset.ltCachedArtwork='true';this.key=img.currentSrc;
   this.lastBuild={ms:performance.now()-start,bytes:w*h*4,filter:s.filter};
  }catch(error){c?.remove();if(c)c.width=c.height=0;delete img.dataset.ltCachedArtwork;this.canvas=null;this.key=null;this.lastError=String(error?.message||error);}
  finally{if(src)src.width=src.height=0;}
 }
 destroy(){
  this.disposed=true;this.invalidate();this.observer.disconnect();this.img.removeEventListener('load',this.change);this.img.removeEventListener('error',this.change);window.removeEventListener('resize',this.change);
 }
}
