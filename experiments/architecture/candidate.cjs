'use strict';
const fs=require('fs'),path=require('path'),{build:previous,base}=require('../actual-renderer/candidate.cjs');
const isolated=fs.readFileSync(path.join(__dirname,'isolated-player.js'),'utf8');
const host=fs.readFileSync(path.join(__dirname,'host-route.js'),'utf8');
const fence=fs.readFileSync(path.join(__dirname,'modal-fence.js'),'utf8');
const index=fs.readFileSync(path.join(__dirname,'catalog-index.js'),'utf8');
function once(s,a,b){if(s.split(a).length!==2)throw Error('source mismatch: '+a.slice(0,100));return s.replace(a,b);}
function build(variant='base'){
 const indexed=['index','partition-index','combined','fence-combined','route-combined','isolated-combined'].includes(variant),partition=['partition','partition-index','combined','fence-combined','route-combined','isolated-combined'].includes(variant);
 let {js,css}=previous(['combined','fence-combined','route-combined','isolated-combined'].includes(variant)?'refined':'base'),fullCSS=base.css+css;
 if(partition){
  // The native CSS consumes only owned/fallback and Library/non-Library.
  // Keep actual view kind for JS/compatibility but never invalidate a large
  // native tree just because one owned page changes to another owned page.
  fullCSS=fullCSS.replaceAll('[data-lt-custom-page]:not([data-lt-custom-page=""])','[data-lt-owned-page="true"]').replaceAll('[data-lt-custom-page=""]','[data-lt-owned-page="false"]').replaceAll('[data-lt-page="library"]','[data-lt-native-library-layout="true"]');
  const custom=['combined','fence-combined','route-combined','isolated-combined'].includes(variant)?'if(!this.previewMode && document.body.dataset.ltCustomPage!==kind)document.body.dataset.ltCustomPage=kind;':'document.body.dataset.ltCustomPage=kind;';
  js=once(js,custom,`if(!this.previewMode){if(document.body.dataset.ltCustomPage!==kind)document.body.dataset.ltCustomPage=kind;const v=String(Boolean(kind));if(document.body.dataset.ltOwnedPage!==v)document.body.dataset.ltOwnedPage=v;}`);
  const route=['combined','fence-combined','route-combined','isolated-combined'].includes(variant)?'if(document.body.dataset.ltPage!==tab)document.body.dataset.ltPage = tab;':'document.body.dataset.ltPage = tab;';
  js=once(js,route,route+`const lv=String(tab==='library');if(document.body.dataset.ltNativeLibraryLayout!==lv)document.body.dataset.ltNativeLibraryLayout=lv;`);
 }
 if(indexed){
  js=once(js,'entity.image ||= this.homeEntities.get(entity.uri)?.image || this.libraryEntities.get(entity.uri)?.image || this.entities.get(entity.uri)?.image || this.artCache.get(entity.uri)?.image || \'\';','if(!this.archRawCatalog)entity.image ||= this.homeEntities.get(entity.uri)?.image || this.libraryEntities.get(entity.uri)?.image || this.entities.get(entity.uri)?.image || this.artCache.get(entity.uri)?.image || \'\';');
  js=once(js,'const snapshot=this.collectNativeEntities(this.main,{omitHomeRecents:true});','const snapshot=ltCatalogSnapshot(this,"home",this.main,{omitHomeRecents:true});');
  js=once(js,'merge(this.collectNativeEntities(this.library),this.libraryEntities);','merge(ltCatalogSnapshot(this,"library",this.library),this.libraryEntities);');
  js=once(js,'if (this.main !== main) {','if (this.main !== main) {ltCatalogDrop(this,"home");');
  js=once(js,'if (this.library !== library) {','if (this.library !== library) {ltCatalogDrop(this,"library");');
  js=once(js,'this.observer?.disconnect(); this.resizeObserver?.disconnect();','ltCatalogDispose(this);this.observer?.disconnect(); this.resizeObserver?.disconnect();');
  js=once(js,'// Private experiment observer: aggregates numeric data only, no media/account info.',index+'\n// Private experiment observer: aggregates numeric data only, no media/account info.');
  js=once(js,'nativeScans:c?.nativeScans||0,ready:', 'nativeScans:c?.nativeScans||0,catalogIndexBuilds:c?.archCatalogBuilds||0,catalogIndexHits:c?.archCatalogHits||0,ready:');
 }
 if(['fence-open','fence-cycle','fence-combined'].includes(variant)){
  js=once(js,"ltExperimentStep('playerModalTotal',()=>ltExperimentStep('playerShowModal',()=>dialog.showModal()))","ltExperimentStep('playerModalTotal',()=>ltNativeModalFence(this,()=>ltExperimentStep('playerShowModal',()=>dialog.showModal())))");
  if(variant!=='fence-open')js=once(js,"ltExperimentStep('playerCloseModal',()=>dialog.close())","ltExperimentStep('playerCloseModal',()=>ltNativeModalFence(this,()=>dialog.close()))");
  js=once(js,'// Private experiment observer: aggregates numeric data only, no media/account info.',fence+'\n// Private experiment observer: aggregates numeric data only, no media/account info.');
 }
 if(['host-route','route-combined'].includes(variant)){
  js=once(js,'navigate(path, remember=true,library=false) {','navigate(path, remember=true,library=false) {ltFlushPendingHost(this);');
  js=once(js,'showLibrary() {','showLibrary() {ltFlushPendingHost(this);');
  js=once(js,'enable(enabled, persist = true) {','enable(enabled, persist = true) {if(!enabled)ltFlushPendingHost(this);');
  js=once(js,'destroy() {\n      this.stopBackspaceRepeat();','destroy() {\n      ltFlushPendingHost(this);this.stopBackspaceRepeat();');
  js=once(js,'if(!local && this.history.location?.pathname!==path){this.issuingRoute=true;try{this.history.push(path);}finally{this.issuingRoute=false;}}','if(!local && this.history.location?.pathname!==path){if(this.pageTransitionCommitting && !library && (path===\'/\' || path===\'/search\'))this.archPendingHostRoute={path,request};else{this.issuingRoute=true;try{this.history.push(path);}finally{this.issuingRoute=false;}}}');
  js=once(js,"transition.surface.style.removeProperty('will-change');","transition.surface.style.removeProperty('will-change');const pending=this.archPendingHostRoute;if(pending)requestAnimationFrame(()=>{if(!this.destroyed&&this.archPendingHostRoute===pending)ltFlushPendingHost(this);});");
  // External host navigation supersedes the deferred request. This is a
  // semantic risk: original host history would already contain that entry.
  js=once(js,'if(!path)return;const previousHost=this.observedHostPath;','if(!path)return;if(this.archPendingHostRoute && !this.issuingRoute && path!==this.observedHostPath){this.archPendingHostRoute.request.pending=false;this.archPendingHostRoute=null;}const previousHost=this.observedHostPath;');
  js=once(js,'// Private experiment observer: aggregates numeric data only, no media/account info.',host+'\n// Private experiment observer: aggregates numeric data only, no media/account info.');
 }
 if(['isolated-player','isolated-combined','isolated-root'].includes(variant)){
  const owned=variant==='isolated-combined'?'[data-lt-owned-page="true"]':'[data-lt-custom-page]:not([data-lt-custom-page=""])';
  fullCSS+=`\nbody.lt-active${owned} :is([data-lt-native="main"],[data-lt-native="library"]){interactivity:inert;}\n`;
  js=once(js,"ltExperimentStep('playerModalTotal',()=>ltExperimentStep('playerShowModal',()=>dialog.showModal()))","ltExperimentStep('playerModalTotal',()=>ltExperimentStep('playerShowModal',()=>ltIsolatedPlayerOpen(this,dialog)))");
  js=once(js,"ltExperimentStep('playerCloseModal',()=>dialog.close())","ltExperimentStep('playerCloseModal',()=>ltIsolatedPlayerClose(this,dialog))");
  js=once(js,'destroy() {\n      this.stopBackspaceRepeat();','destroy() {\n      if(this.archIsolatedPlayer)ltIsolatedPlayerClose(this,this.nowPlaying);this.stopBackspaceRepeat();');
  if(variant==='isolated-root'){
   fullCSS+='\nbody.lt-active[data-lt-custom-page]:not([data-lt-custom-page=""])[data-lt-native-root-quiet="true"] .Root{interactivity:inert;}\n';
   js=once(js,'this.renderBrowse();\n      if(this.browse.hidden){','this.renderBrowse();ltQuietNativeRoot(this);\n      if(this.browse.hidden){');
   js=once(js,'this.updateLayoutMetrics();\n    }\n    measureNativeLayout()','this.updateLayoutMetrics();ltQuietNativeRoot(this);\n    }\n    measureNativeLayout()');
  }
  js=once(js,'// Private experiment observer: aggregates numeric data only, no media/account info.',isolated+'\n// Private experiment observer: aggregates numeric data only, no media/account info.');
 }
 return {js,css:fullCSS};
}
module.exports={build,base};
