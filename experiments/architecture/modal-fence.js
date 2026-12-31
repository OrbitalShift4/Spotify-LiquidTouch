// Diagnostic architectural candidate: suppress *only* layout of already
// hidden native branches during synchronous native modal activation.
// Native modal, CSS, focus target, animation and DOM remain the original.
// Inline styles are restored before returning to the event loop/paint.
// A synchronous host focus listener could observe temporary geometry; this
// remains an explicit acceptance risk, not a production feature.
function ltNativeModalFence(controller,fn){
 if(!controller.enabled||controller.nativeModal||controller.browse?.hidden)return fn();
 const roots=[...new Set([controller.main,controller.library])].filter(n=>n?.isConnected && !n.contains(controller.nowPlaying) && getComputedStyle(n).visibility==='hidden');
 if(!roots.length)return fn();
 const edits=[];
 try{
  for(const root of roots){
   const style=root.style,property='content-visibility',value=style.getPropertyValue(property),priority=style.getPropertyPriority(property);
   if(value==='hidden')continue;
   edits.push({style,property,value,priority});style.setProperty(property,'hidden','important');
  }
  return fn();
 }finally{
  for(const {style,property,value,priority} of edits)if(value)style.setProperty(property,value,priority);else style.removeProperty(property);
 }
}
