// Only defer synchronous host route creation until the existing owned-page
// animation completes. Do not coalesce native History pushes. Flush before
// starting another navigation, leaving Touch UI or destroying the controller.
function ltFlushPendingHost(controller){
 const pending=controller.archPendingHostRoute;if(!pending)return;
 controller.archPendingHostRoute=null;
 if(controller.history.location?.pathname!==pending.path){
  controller.issuingRoute=true;
  try{controller.history.push(pending.path);}finally{controller.issuingRoute=false;}
 }
 if(controller.history.location?.pathname===pending.path){
  pending.request.pending=false;controller.observedHostPath=pending.path;controller.lastRoutePath=pending.path;
  if(controller.pendingRoute?.path===pending.path)controller.pendingRoute=null;
 }
 controller.queueCatalogRefresh();
}
