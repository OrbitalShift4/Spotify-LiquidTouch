// Source-isolated native catalog extraction. Only captureNativeCatalog uses
// this path; native fallback and search scraping keep their original calls.
// Native DOM is never relocated, hidden, resized, or modified by this index.
function ltCatalogSnapshot(controller,key,root,options={}){
 if(!root || !window.MutationObserver)return controller.collectNativeEntities(root,options);
 const slots=controller.archCatalogSlots ||= new Map();
 let slot=slots.get(key);
 if(slot?.root!==root){
  if(slot)ltCatalogDrop(controller,key);
  slot={root,dirty:true,raw:null};slot.invalidate=()=>{slot.dirty=true;};
  slot.inspect=records=>{if(records.some(r=>r.type!=='attributes'||(!['data-lt-native','data-lt-native-layout','data-lt-native-viewport'].includes(r.attributeName)&&r.oldValue!==r.target.getAttribute(r.attributeName))))slot.dirty=true;};
  slot.observer=new MutationObserver(slot.inspect);
  // Keep attribute and text changes, including virtualized row reuse and
  // lazy-image src/srcset replacement. No reliance on a fixed Spotify class.
  slot.observer.observe(root,{subtree:true,childList:true,attributes:true,attributeOldValue:true,characterData:true});
  root.addEventListener('load',slot.invalidate,true);root.addEventListener('error',slot.invalidate,true);
  slots.set(key,slot);
  if(!controller.archCatalogResize){controller.archCatalogResize=()=>{for(const value of slots.values())value.dirty=true;};window.addEventListener('resize',controller.archCatalogResize);}
 }
 slot.inspect(slot.observer.takeRecords());
 if(slot.dirty || !slot.raw){
  const previous=controller.archRawCatalog;controller.archRawCatalog=true;
  try{slot.raw=controller.collectNativeEntities(root,options);slot.dirty=false;controller.archCatalogBuilds=(controller.archCatalogBuilds||0)+1;}
  finally{controller.archRawCatalog=previous;}
 }else controller.archCatalogHits=(controller.archCatalogHits||0)+1;
 // Merge logic mutates entries. Never expose cached records themselves.
 // Re-evaluate image fallbacks against live provider/cache data on every read.
 return new Map(Array.from(slot.raw,([id,raw])=>{
  const entry={...raw};entry.image ||= controller.homeEntities.get(entry.uri)?.image || controller.libraryEntities.get(entry.uri)?.image || controller.entities.get(entry.uri)?.image || controller.artCache.get(entry.uri)?.image || '';
  return [id,entry];
 }));
}
function ltCatalogDrop(controller,key){
 const slot=controller.archCatalogSlots?.get(key);if(!slot)return;
 slot.observer.disconnect();slot.root.removeEventListener('load',slot.invalidate,true);slot.root.removeEventListener('error',slot.invalidate,true);controller.archCatalogSlots.delete(key);
}
function ltCatalogDispose(controller){
 for(const key of controller.archCatalogSlots?.keys()||[])ltCatalogDrop(controller,key);if(controller.archCatalogResize)window.removeEventListener('resize',controller.archCatalogResize);
}
