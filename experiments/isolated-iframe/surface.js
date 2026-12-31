// Experimental same-origin document surface. One R4 controller, one player,
// one profile. No network bridge, credential copy, or new playback provider.
const ltHostDocument=window.document;
let document=ltHostDocument;
const ltFrameStyle=__LT_FRAME_CSS__;
function ltOwnedRoots(c){
 return [c.atmosphere,c.shell,c.nowPlaying,c.settings,c.historyPage,c.releaseDialog,c.utility,c.choiceDialog,c.rescue,c.toast];
}
function ltBodyCopy(from,to){
 const keys=Object.keys(from.dataset).filter(k=>k.startsWith('lt'));
 for(const key of Object.keys(to.dataset))if(key.startsWith('lt')&&!keys.includes(key))delete to.dataset[key];
 for(const key of keys)if(to.dataset[key]!==from.dataset[key])to.dataset[key]=from.dataset[key];
 for(const key of [...to.style])if(key.startsWith('--lt-')&&!from.style.getPropertyValue(key))to.style.removeProperty(key);
 for(const key of [...from.style])if(key.startsWith('--lt-'))to.style.setProperty(key,from.style.getPropertyValue(key),from.style.getPropertyPriority(key));
 to.classList.toggle('lt-active',from.classList.contains('lt-active'));
}
function ltFrameInit(c){
 if(c.ltFrame || c.ltFrameFailed)return;
 let f;
 try{
  f=ltHostDocument.createElement('iframe');
  f.id='lt-render-surface';f.title='LiquidTouch';f.hidden=true;
  f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;margin:0;padding:0;z-index:2147482000;display:none;background:transparent;';
  ltHostDocument.body.append(f);
  const d=f.contentDocument;
  if(!d?.body||!d.head)throw Error('Same-origin frame document unavailable');
  // Initial about:blank is quirks mode in Chromium. Use a fixed, trusted
  // standards-mode document (no user data, external URL or script). If CSP
  // denies this, the original document remains the active fallback.
  if(d.compatMode!=='CSS1Compat'){d.open();d.write('<!doctype html><html><head></head><body></body></html>');d.close();}
  if(d.compatMode!=='CSS1Compat')throw Error('Standards-mode frame unavailable');
  d.documentElement.lang=ltHostDocument.documentElement.lang||'en';
  if(ltHostDocument.documentElement.dir)d.documentElement.dir=ltHostDocument.documentElement.dir;
  const meta=d.createElement('meta');meta.name='color-scheme';meta.content='dark';d.head.append(meta);
  const st=d.createElement('style');st.textContent='html,body{margin:0;height:100%;width:100%;}*,*::before,*::after{box-sizing:border-box;}button{color:inherit;font-family:inherit;cursor:pointer;}'+ltFrameStyle;d.head.append(st);
  // CSS may be blocked by the host's policy. Never suppress native Spotify
  // until the child document demonstrably has the original theme.
  if(!getComputedStyle(d.documentElement).getPropertyValue('--lt-header').trim())throw Error('Frame CSS unavailable');
  c.ltFrame=f;c.ltFrameDoc=d;c.ltInert=new Map();
 }catch(e){f?.remove();c.ltFrameFailed=true;console.warn('[LiquidTouch iframe] Native fallback:',e.message);}
}
function ltRestoreHost(c){
 for(const [n,original] of c.ltInert||[]){
  if(n.inert===true)n.inert=original;
 }
 c.ltInert?.clear();c.ltHostObserver?.disconnect();c.ltHostObserver=null;
}
function ltQuarantineHost(c){
 if(document!==c.ltFrameDoc)return;
 for(const n of ltHostDocument.body.children){
  if(n===c.ltFrame||['SCRIPT','STYLE','LINK','META','TEMPLATE'].includes(n.tagName))continue;
  if(!c.ltInert.has(n))c.ltInert.set(n,n.inert);
  if(!n.inert)n.inert=true;
 }
 // A new native root may appear during asynchronous host routing. Release
 // removed nodes instead of retaining them indefinitely.
 for(const [n,value] of c.ltInert)if(!n.isConnected){if(n.inert)n.inert=value;c.ltInert.delete(n);}
}
function ltSwitchSurface(c,wanted){
 if(!c.ltFrameDoc||c.ltFrameFailed||c.ltSwitching||c.destroyed)return;
 const from=document,to=wanted?c.ltFrameDoc:ltHostDocument;
 if(from===to){c.ltPendingSurface=null;return;}
 if(wanted&&(c.pageTransitionCommitting||c.pageTransitionOverlays)){c.ltPendingSurface=true;return;}
 // A native dialog's top-layer state cannot be adopted across documents.
 // Native modal handoff closes sheets with the original R4 logic first.
 if(ltOwnedRoots(c).some(n=>n?.tagName==='DIALOG'&&n.open)){c.ltPendingSurface=wanted;return;}
 c.ltPendingSurface=null;c.ltSwitching=true;
 const focus=from.activeElement,scroll=c.browse?.scrollTop||0;
 try{
  if(wanted){
   c.ltFrame.hidden=false;c.ltFrame.style.display='block';
   ltBodyCopy(from.body,to.body);
   // The parent native document keeps a stable owned-page state, rather than
   // receiving each gesture, preference or page transition mutation.
   ltHostDocument.body.dataset.ltCustomPage='home';
   for(const n of ltOwnedRoots(c))if(n)to.body.append(n);
   document=to;
   ltQuarantineHost(c);
   c.ltHostObserver=new MutationObserver(()=>{
    if(!c.ltFrame.isConnected||c.ltFrame.contentDocument!==c.ltFrameDoc){
     // A host update removed/replaced the iframe. Restore parent interaction
     // first; if a modal was open, close it through the original controller.
     ltRecoverDetached(c);return;
    }
    ltQuarantineHost(c);
   });
   c.ltHostObserver.observe(ltHostDocument.body,{childList:true});
  }else{
   ltRestoreHost(c);
   ltBodyCopy(from.body,to.body);
   for(const n of ltOwnedRoots(c))if(n)to.body.append(n);
   document=to;
   c.ltFrame.hidden=true;c.ltFrame.style.display='none';
  }
  if(c.browse)c.browse.scrollTop=scroll;
  if(focus?.ownerDocument===to&&focus.isConnected&&focus!==to.body)focus.focus({preventScroll:true});
  else if(wanted&&!to.hasFocus())c.ltFrame.contentWindow.focus();
  c.ltSurfaceSwitches=(c.ltSurfaceSwitches||0)+1;
 }catch(error){
  // Abort isolation on any unexpected navigation/adoption failure.
  ltRestoreHost(c);
  if(document!==ltHostDocument)ltBodyCopy(document.body,ltHostDocument.body);
  for(const n of ltOwnedRoots(c))if(n)ltHostDocument.body.append(n);
  document=ltHostDocument;c.ltFrame.hidden=true;c.ltFrame.style.display='none';
  c.ltFrameFailed=true;console.warn('[LiquidTouch iframe] Original surface restored:',error.message);
 }finally{c.ltSwitching=false;}
}
// Detached browsing contexts can no longer execute native modal operations
// reliably. Adopt the original nodes first, then let R4 reset sheet state in
// the live parent document. No user-visible transition survives a destroyed
// frame, but Spotify must never be left inert or without a rescue surface.
function ltRecoverDetached(c){
 ltRestoreHost(c);c.ltFrameFailed=true;c.ltPendingSurface=null;c.ltSwitching=true;
 try{
  const from=document;
  if(from!==ltHostDocument&&from.body)ltBodyCopy(from.body,ltHostDocument.body);
  for(const n of ltOwnedRoots(c))if(n){
   if(n.tagName==='DIALOG'&&n.open){try{n.close();}catch{}n.removeAttribute('open');}
   ltHostDocument.body.append(n);
  }
  document=ltHostDocument;
  c.ltFrame?.remove();
 }finally{document=ltHostDocument;c.ltSwitching=false;}
 for(const n of [c.choiceDialog,c.utility,c.releaseDialog,c.settings,c.historyPage,c.nowPlaying])if(n)try{c.closeDialog(n,true);}catch{}
 c.choiceState=null;c.activeGesture=null;c.pointerHeld=false;c.playerPhase='closed';c.playerOpening=false;
 c.syncLyricClock();c.renderBrowse();c.render();
}
function ltSyncSurface(c,kind=document.body.dataset.ltCustomPage){
 if(c.previewMode||c.ltSwitching)return;
 // If native window controls are required (and occupy the web document),
 // stay in the original document until the custom chrome capability succeeds.
 const chromeSafe=c.nativeTitlebarHeight()===0||c.nativeChromeOwned&&c.chromeMode==='custom';
 const want=Boolean(c.enabled&&!c.nativeModal&&kind&&chromeSafe);
 ltSwitchSurface(c,want);
}
function ltListen(c,target,type,fn,options){
 const host=ltHostDocument,child=c.ltFrameDoc;
 if(target!==host&&target!==child&&target!==window){
  target.addEventListener(type,fn,{...options,signal:c.abort.signal});return;
 }
 const globalLife=['resize','pagehide','beforeunload','fullscreenchange','visibilitychange'].includes(type);
 const isWin=target===window;
 const attach=(dest,owner)=>dest?.addEventListener(type,e=>{
  if(c.ltSwitching)return;
  if(globalLife?owner===host:document===owner)fn.call(dest,e);
 },{...options,signal:c.abort.signal});
 attach(isWin?window:host,host);
 if(child&&!globalLife)attach(isWin?child.defaultView:child,child);
}
function ltDisposeSurface(c){
 ltRestoreHost(c);
 if(document===c.ltFrameDoc){
  ltBodyCopy(document.body,ltHostDocument.body);
  // R4 teardown removes the same nodes regardless of owner document.
  document=ltHostDocument;
 }
 c.ltFrame?.remove();c.ltFrame=null;c.ltFrameDoc=null;
}
