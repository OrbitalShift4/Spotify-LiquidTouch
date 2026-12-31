// Private experiment observer: aggregates numeric data only, no media/account info.
const ltExperimentMethods=['drawPagePreview','previewView','placeNavigation','setPlayerReveal','animatePlayerReveal','preparePlayer','renderBrowse','settlePageGesture','finishPageTransition','captureNativeCatalog','collectNativeEntities','refreshNative','measureNativeLayout','updateLayoutMetrics','queueCatalogRefresh','routeChanged','render','updatePlaybackProgress','applyLyricsLayout','showKeyboard','syncNavigation','snapshotView','hideSearchPreview','showQuickSearch','showKeyboard','updateSearchPreviewBounds','openDialog','updateTimingControls','warmAdjacentArtwork','paintPlaybackProgress','nativeTrackDetails','prefetchNextLyrics','paintQuickPreferences','loadLyrics'];
let ltExperimentCounts=Object.create(null),ltExperimentController=null;
function ltExperimentStep(key,fn){
 const start=performance.now();
 try{return fn();}
 finally{const a=ltExperimentCounts[key]||={calls:0,total_ms:0,max_ms:0};const d=performance.now()-start;a.calls++;a.total_ms+=d;a.max_ms=Math.max(a.max_ms,d);}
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
 read(){
  const c=ltExperimentController;
  const size=n=>n?.querySelectorAll('*').length||0;
  return {calls:ltExperimentCounts,nodes:{nativeMain:size(c?.main),nativeLibrary:size(c?.library),shell:size(c?.shell),player:size(c?.nowPlaying),ownedBrowse:size(c?.browse),preview:size(c?.pagePreview?.element),cachedPages:[...(c?.browsePages||new Map()).values()].reduce((n,p)=>n+size(p.fragment),0)},builds:c?.browseBuildCount||0,reuses:c?.browseReuseCount||0,nativeScans:c?.nativeScans||0,ready:!!c&&!c.destroyed};
 }
};
