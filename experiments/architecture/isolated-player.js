// Experimental independent top-layer player. No changes to reveal or artwork.
// Retains dialog.open, native CloseWatcher via closedby=closerequest, and
// explicit aria-modal/inert. Only used when all large native branches are
// already hidden and interaction-isolated by CSS. Ordinary/native fallback
// pages use the original showModal. This is not yet screen-reader validated.
function ltIsolatedPlayerOpen(c,dialog){
 const roots=[c.main,c.library].filter(Boolean);
 if(!c.enabled||c.nativeModal||c.browse?.hidden||!roots.length||!CSS.supports('interactivity','inert')||!('closedBy' in dialog)||typeof dialog.showPopover!=='function'||roots.some(n=>getComputedStyle(n).visibility!=='hidden'||getComputedStyle(n).interactivity!=='inert'))return dialog.showModal();
 const state={dialog,attrs:new Map(),inerted:new Set(),observer:null};
 const excluded=new Set([dialog,c.settings,c.historyPage,c.utility,c.releaseDialog,c.choiceDialog,c.toast]);
 const block=node=>{if(node.nodeType===1&&!excluded.has(node)&&!['SCRIPT','STYLE','LINK','META'].includes(node.tagName)&&!node.inert&&getComputedStyle(node).interactivity!=='inert'){node.inert=true;state.inerted.add(node);}};
 c.archIsolatedPlayer=state;
 try{
  for(const key of ['popover','aria-modal','closedby'])state.attrs.set(key,dialog.getAttribute(key));
  dialog.setAttribute('popover','manual');dialog.setAttribute('aria-modal','true');dialog.setAttribute('closedby','closerequest');
  for(const child of document.body.children)block(child);
  state.observer=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)block(node);});
  state.observer.observe(document.body,{childList:true});
  dialog.show();dialog.showPopover();
  if(!dialog.matches(':popover-open'))throw Error('popover unavailable');
 }catch(error){
  ltIsolatedPlayerClose(c,dialog);if(!dialog.open)dialog.showModal();
 }
}
function ltIsolatedPlayerClose(c,dialog){
 const state=c.archIsolatedPlayer;
 if(!state||state.dialog!==dialog){dialog.close();return;}
 c.archIsolatedPlayer=null;state.observer?.disconnect();
 try{if(dialog.matches(':popover-open'))dialog.hidePopover();if(dialog.open)dialog.close();}
 finally{
  for(const node of state.inerted)node.inert=false;
  for(const [key,value] of state.attrs)if(value===null)dialog.removeAttribute(key);else dialog.setAttribute(key,value);
 }
}

// Stronger diagnostic only: isolate the full native React root when its
// interactive descendants outside the already-hidden native browsing areas
// are not rendered. Reevaluate on every native refresh/route, and remove
// automatically whenever LT yields to a native modal or fallback view.
function ltQuietNativeRoot(c){
 const root=document.querySelector('.Root');
 let quiet=Boolean(c.enabled&&!c.nativeModal&&!c.browse?.hidden&&root&&c.main&&c.library);
 if(quiet){
  for(const n of root.querySelectorAll('button,input,select,textarea,a[href],[role="button"],[tabindex],[contenteditable=true]')){
   if(c.main.contains(n)||c.library.contains(n))continue;
   if(n.getClientRects().length&&getComputedStyle(n).visibility==='visible'){quiet=false;break;}
  }
 }
 const value=String(quiet);if(document.body.dataset.ltNativeRootQuiet!==value)document.body.dataset.ltNativeRootQuiet=value;
}
