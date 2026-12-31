class LTFocusedArtCache {
 constructor(owner,bitmap){
  this.owner=owner;this.bitmap=bitmap;this.img=owner.$('lt-player-background');this.canvas=null;this.pending=null;this.epoch=0;this.disposed=false;this.builds=0;this.invalidations=0;this.hits=0;
  this.change=()=>{this.reconcile();};
  this.img.addEventListener('load',this.change);this.img.addEventListener('error',this.change);window.addEventListener('resize',this.change);
  this.observer=new MutationObserver(this.change);
  this.observer.observe(this.img,{attributes:true,attributeFilter:['src','hidden','class','style']});
  this.observer.observe(document.body,{attributes:true,attributeFilter:['data-lt-low-memory','data-lt-lite','data-lt-surface-style','data-lt-black-background']});
 }
 signature(){
  // Closed dialogs have zero client dimensions. Retain the valid last surface
  // through close/reopen, but discard it immediately on source, viewport, or
  // preference changes. The source stays original until a successful build.
  const i=this.img,b=document.body.dataset;
  return JSON.stringify([i.src,i.currentSrc,i.hidden,innerWidth,innerHeight,devicePixelRatio,
     b.ltLowMemory,b.ltLite,b.ltSurfaceStyle,b.ltBlackBackground,i.className,i.style.cssText]);
 }
 reconcile(){
  if(this.disposed)return;
  const key=this.signature();
  if(this.key!==key&&this.pendingKey!==key){this.invalidate();this.schedule();}
 }
 invalidate(){
  this.epoch++;this.invalidations++;this.pendingKey=null;
  if(this.pending!==null){if(this.idle)cancelIdleCallback(this.pending);else clearTimeout(this.pending);this.pending=null;}
  if(this.canvas){this.canvas.remove();this.canvas.width=this.canvas.height=0;this.canvas=null;}
  delete this.img.dataset.ltFocusedCache;this.key=null;
 }
 schedule(){
  if(this.disposed||!this.owner.nowPlaying.open||!this.owner.enabled||this.owner.playerPhase!=='open'||this.owner.activeGesture)return;
  const key=this.signature();
  if(this.canvas&&this.key===key){this.hits++;return;}
  if(this.pendingKey===key||this.failedKey===key)return;
  if(this.canvas||this.pending!==null||this.pendingKey)this.invalidate();
  const epoch=this.epoch;this.pendingKey=key;
  const callback=()=>{this.pending=null;void this.build(epoch,key).finally(()=>{if(this.pendingKey===key&&this.epoch===epoch)this.pendingKey=null;});};
  this.idle=typeof requestIdleCallback==='function';
  this.pending=this.idle?requestIdleCallback(callback,{timeout:500}):setTimeout(callback,40);
 }
 async build(epoch,key){
  const i=this.img;if(this.disposed||!this.owner.nowPlaying.open||!this.owner.enabled||this.owner.playerPhase!=='open'||this.owner.activeGesture||this.owner.prefs.lowMemory||i.hidden||!i.complete||!i.naturalWidth||devicePixelRatio!==1)return;
  const s=getComputedStyle(i),w=i.clientWidth,h=i.clientHeight;
  if(s.display==='none'||s.visibility==='hidden'||s.filter==='none'||!w||!h||w*h>1920*1080)return;
  const style={opacity:s.opacity,transform:s.transform,transformOrigin:s.transformOrigin,filter:s.filter};
  const start=performance.now();let c,src,filtered,bm;
  try{
   src=document.createElement('canvas');src.width=w;src.height=h;filtered=document.createElement('canvas');filtered.width=w;filtered.height=h;
   const source=src.getContext('2d'),g=filtered.getContext('2d');if(!source||!g||!('filter' in g))throw Error('native filter unavailable');
   const crop=Math.max(w/i.naturalWidth,h/i.naturalHeight),iw=i.naturalWidth*crop,ih=i.naturalHeight*crop;
   source.drawImage(i,(w-iw)/2,(h-ih)/2,iw,ih);g.filter=style.filter;if(g.filter==='none')throw Error('filter rejected');g.drawImage(src,0,0);
   // No serialized image or pixel readback, including cross-origin artwork.
   if(this.bitmap){bm=await createImageBitmap(filtered);c=document.createElement('canvas');c.width=w;c.height=h;const bc=c.getContext('bitmaprenderer');if(!bc)throw Error('bitmaprenderer unavailable');bc.transferFromImageBitmap(bm);bm=null;}
   else {c=filtered;filtered=null;}
   if(this.disposed||epoch!==this.epoch||key!==this.signature()||!this.owner.nowPlaying.open||this.owner.playerPhase!=='open'||this.owner.activeGesture){c.width=c.height=0;return;}
   Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',opacity:style.opacity,transform:style.transform,transformOrigin:style.transformOrigin,willChange:'transform'});
   c.setAttribute('aria-hidden','true');c.dataset.ltFocusedArtwork='true';i.parentElement.append(c);this.canvas=c;this.key=key;i.dataset.ltFocusedCache='true';this.builds++;this.lastBuild={ms:performance.now()-start,bytes:w*h*4,filter:style.filter,bitmap:this.bitmap};
  }catch(e){c?.remove();if(c)c.width=c.height=0;this.error=String(e?.message||e);if(epoch===this.epoch)this.failedKey=key;}
  finally{bm?.close();if(src)src.width=src.height=0;if(filtered)filtered.width=filtered.height=0;}
 }
 destroy(){this.disposed=true;this.invalidate();this.observer.disconnect();this.img.removeEventListener('load',this.change);this.img.removeEventListener('error',this.change);window.removeEventListener('resize',this.change);}
}
