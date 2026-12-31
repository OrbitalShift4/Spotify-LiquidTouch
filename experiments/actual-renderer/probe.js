// Private experiment observer: aggregates numeric data only, no media/account info.
const ltExperimentMethods=['drawPagePreview','previewView','placeNavigation','setPlayerReveal','animatePlayerReveal','preparePlayer','renderBrowse','settlePageGesture','finishPageTransition','captureNativeCatalog','collectNativeEntities','refreshNative','measureNativeLayout','updateLayoutMetrics','queueCatalogRefresh','routeChanged','render','updatePlaybackProgress','applyLyricsLayout','showKeyboard','syncNavigation','snapshotView','hideSearchPreview','showQuickSearch','showKeyboard','updateSearchPreviewBounds','openDialog','updateTimingControls','warmAdjacentArtwork','paintPlaybackProgress','nativeTrackDetails','prefetchNextLyrics','paintQuickPreferences','loadLyrics'];
let ltExperimentCounts=Object.create(null),ltExperimentController=null;
function ltExperimentStep(key,fn){
 const start=performance.now();
 try{return fn();}
 finally{const a=ltExperimentCounts[key]||={calls:0,total_ms:0,max_ms:0};const d=performance.now()-start;a.calls++;a.total_ms+=d;a.max_ms=Math.max(a.max_ms,d);}
}
// Diagnostic only: split native modal activation from initial close-button
// focus. No substitute modal, visual changes, or delayed focus.
function ltExperimentModalFocus(dialog){
 const button=dialog.querySelector('[data-action="closePlayer"][autofocus]');
 if(!button || dialog.hasAttribute('autofocus'))return ltExperimentStep('playerShowModal',()=>dialog.showModal());
 button.removeAttribute('autofocus');dialog.setAttribute('autofocus','');
 try{ltExperimentStep('playerShowModal',()=>dialog.showModal());}
 finally{dialog.removeAttribute('autofocus');button.setAttribute('autofocus','');}
 if(dialog.open)ltExperimentStep('playerInitialFocus',()=>button.focus({preventScroll:true}));
}
// A synchronous opening/closing microbenchmark: no actual animation,
// no paint between open and close, and not a performance acceptance phase.
// All modifications are undone even if Chromium rejects a call.
function ltExperimentModalIsolation(mode){
 const c=ltExperimentController,player=c?.nowPlaying;
 if(!player || player.open || !c.enabled || c.nativeModal || document.querySelector('dialog:modal'))throw Error('MODAL_PROBE_NOT_READY');
 if(!['player','player-preflush','player-focus','minimal-modal','player-nonmodal','player-preinert'].includes(mode))throw Error('MODAL_PROBE_MODE');
 const previous=document.activeElement,changed=[],out={mode,setup_ms:0,open_ms:0,close_ms:0,cleanup_ms:0,hidden_roots:0,expected_focus:false,native_modal:false,restored:false};
 let dialog=player,created=false;
 const start=performance.now();
 try {
  if(mode==='minimal-modal'){
   dialog=document.createElement('dialog');dialog.className='lt-dialog';dialog.setAttribute('aria-label','Local diagnostics');dialog.setAttribute('autofocus','');created=true;document.body.append(dialog);
  }
  if(mode==='player-preinert'){
   for(const root of new Set([c.main,c.library])){
    if(!root?.isConnected || root.contains(player) || getComputedStyle(root).visibility!=='hidden')continue;
    out.hidden_roots++;if(!root.inert){root.inert=true;changed.push(root);}
   }
  }
  if(mode==='player-preinert'||mode==='player-preflush')void document.body.offsetHeight;
  out.setup_ms=performance.now()-start;
  let t=performance.now();
  if(mode==='player-focus')ltExperimentModalFocus(dialog);
  else if(mode==='player-nonmodal')dialog.show();
  else dialog.showModal();
  out.open_ms=performance.now()-t;out.native_modal=dialog.matches(':modal');
  out.expected_focus=mode==='minimal-modal'?document.activeElement===dialog:document.activeElement===player.querySelector('[data-action="closePlayer"]');
  t=performance.now();dialog.close();out.close_ms=performance.now()-t;
 }finally{
  const t=performance.now();if(dialog.open)dialog.close();
  if(created)dialog.remove();for(const root of changed)root.inert=false;
  if(previous?.isConnected && document.activeElement!==previous)previous.focus({preventScroll:true});
  out.restored=!player.open && changed.every(root=>!root.inert) && (!previous?.isConnected || document.activeElement===previous);
  out.cleanup_ms=performance.now()-t;
 }
 return out;
}
for(const method of ltExperimentMethods){
 const original=LiquidTouchController.prototype[method];
 if(typeof original!=='function')continue;
 LiquidTouchController.prototype[method]=function(...args){
  ltExperimentController=this;const start=performance.now();
  try{return original.apply(this,args);}
  finally{const key=method+(method==='renderBrowse'&&this.previewMode?':preview':'');const a=ltExperimentCounts[key]||={calls:0,total_ms:0,max_ms:0};const d=performance.now()-start;a.calls++;a.total_ms+=d;a.max_ms=Math.max(a.max_ms,d);}
 };
}
window.__ltRendererExperiment={
 reset(){ltExperimentCounts=Object.create(null);},
 modalIsolation:ltExperimentModalIsolation,
 read(){
  const c=ltExperimentController;
  const size=n=>n?.querySelectorAll('*').length||0;
  return {calls:ltExperimentCounts,nodes:{nativeMain:size(c?.main),nativeLibrary:size(c?.library),shell:size(c?.shell),player:size(c?.nowPlaying),ownedBrowse:size(c?.browse),preview:size(c?.pagePreview?.element),cachedPages:[...(c?.browsePages||new Map()).values()].reduce((n,p)=>n+size(p.fragment),0)},builds:c?.browseBuildCount||0,reuses:c?.browseReuseCount||0,nativeScans:c?.nativeScans||0,ready:!!c&&!c.destroyed};
 }
};
