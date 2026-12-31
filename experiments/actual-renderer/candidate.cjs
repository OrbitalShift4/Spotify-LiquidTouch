'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..');
const file=path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json');
const raw=fs.readFileSync(file);
if(crypto.createHash('sha256').update(raw).digest('hex')!=='7abfa1efb8b38b17dd29e4c1bab5e68bdd8a73008a48b543884a2028de98af64')throw Error('R4 baseline hash mismatch');
const base=JSON.parse(raw);
function replace(s,a,b){if(s.split(a).length!==2)throw Error('R4 source mismatch: '+a.slice(0,100));return s.replace(a,b);}
const probe=fs.readFileSync(path.join(__dirname,'probe.js'),'utf8');
function build(variant='base'){
 let js=base.javascript,css='';
 const has=(...names)=>names.includes(variant)||variant==='combined';
 if(has('state','lifecycle')){
  // A speculative incoming preview is detached until it is complete. Its own
  // render must not toggle the real native page or invalidate global selectors.
  js=replace(js,'document.body.dataset.ltCustomPage=kind;\n      this.browse.hidden=!kind;', 'if(!this.previewMode && document.body.dataset.ltCustomPage!==kind)document.body.dataset.ltCustomPage=kind;\n      this.browse.hidden=!kind;');
  js=replace(js,'}finally{Object.assign(this,saved);document.body.dataset.ltCustomPage=custom;}','}finally{Object.assign(this,saved);if(document.body.dataset.ltCustomPage!==custom)document.body.dataset.ltCustomPage=custom;}');
  js=replace(js,'document.body.dataset.ltGesture=intent.kind;','if(document.body.dataset.ltGesture!==intent.kind)document.body.dataset.ltGesture=intent.kind;');
  js=replace(js,'document.body.dataset.ltPage = tab;','if(document.body.dataset.ltPage!==tab)document.body.dataset.ltPage = tab;');
  js=replace(js,"for(const current of path)current.dataset.ltNativeLayout='true';\n      if(viewport)viewport.dataset.ltNativeViewport='true';","for(const current of path)if(current.dataset.ltNativeLayout!=='true')current.dataset.ltNativeLayout='true';\n      if(viewport && viewport.dataset.ltNativeViewport!=='true')viewport.dataset.ltNativeViewport='true';");
  js=replace(js,'document.body.style.setProperty("--lt-card-columns",String(Math.min(4,Math.max(1,Math.floor((innerWidth-64)/Math.max(180*this.prefs.uiScale/100,145*this.prefs.textScale/100))))));','const cols=String(Math.min(4,Math.max(1,Math.floor((innerWidth-64)/Math.max(180*this.prefs.uiScale/100,145*this.prefs.textScale/100)))));if(document.body.style.getPropertyValue("--lt-card-columns")!==cols)document.body.style.setProperty("--lt-card-columns",cols);');
  js=replace(js,'if (footer && footer.getBoundingClientRect().height) {\n        const size = Math.ceil(footer.getBoundingClientRect().height + Math.max(10, innerHeight - footer.getBoundingClientRect().bottom) + 8);','const footerRect=footer?.getBoundingClientRect();if (footerRect?.height) {\n        const size = Math.ceil(footerRect.height + Math.max(10, innerHeight - footerRect.bottom) + 8);');
  js=replace(js,'const key=this.viewKey(view),surface=this.pageSurface(),r=surface.getBoundingClientRect(),direction=dx<0 ? 1 : -1;\n      if(this.pagePreview?.key!==key){','const key=this.viewKey(view),surface=this.pageSurface(),direction=dx<0 ? 1 : -1;\n      if(this.pagePreview?.key!==key){\n        const r=surface.getBoundingClientRect();');
  js=replace(js,'const p=this.pagePreview,move=clamp(dx,-p.width,p.width);p.direction=direction;p.dx=move;', 'if(intent.kind===\'tab\' && (!g.navMetrics || g.navMetricsEpoch!==this.navMetricsEpoch)){const b=this.shell.querySelectorAll(\'.lt-nav button\');g.navMetrics={left:b[0].offsetLeft,width:b[0].offsetWidth,step:b[1].offsetLeft-b[0].offsetLeft};g.navMetricsEpoch=this.navMetricsEpoch;}\n      const p=this.pagePreview,move=clamp(dx,-p.width,p.width);p.direction=direction;p.dx=move;');
  js=replace(js,'if (!this.shell || this.destroyed) return;\n      this.updateSearchPreviewBounds();','if (!this.shell || this.destroyed) return;\n      this.navMetricsEpoch=(this.navMetricsEpoch||0)+1;\n      this.updateSearchPreviewBounds();');
  js=replace(js,"pill.style.left=m.left+'px';pill.style.width=m.width+'px';pill.style.transform=after;this.navVisualIndex=index;","if(pill.style.left!==m.left+'px')pill.style.left=m.left+'px';if(pill.style.width!==m.width+'px')pill.style.width=m.width+'px';if(pill.style.transform!==after)pill.style.transform=after;this.navVisualIndex=index;");
 }
 if(has('catalog','lifecycle')){
  // The mutation observer already coalesces requests; do not scan the large
  // native tree while the outgoing and incoming overlay are still moving.
  js=replace(js,'if(this.pointerHeld){this.queueCatalogRefresh();return;}this.refreshNative();','if(this.pointerHeld || this.pageTransitionOverlays){this.queueCatalogRefresh();return;}this.refreshNative();');
 }
 if(has('local-colors')){
  // No texture allocations or extra nodes: same color-mix calculation, but
  // weight is non-inherited and written only on the two consuming elements.
  css+='\n@property --lt-nav-weight { syntax:"<number>"; inherits:false; initial-value:0; }\n';
  js=replace(js,"buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));","buttons.forEach((button,i)=>{const value=String(Math.max(0,1-Math.abs(index-i))),glyph=button.querySelector('.lt-icon svg');if(button.style.getPropertyValue('--lt-nav-weight')!==value)button.style.setProperty('--lt-nav-weight',value);if(glyph && glyph.style.getPropertyValue('--lt-nav-weight')!==value)glyph.style.setProperty('--lt-nav-weight',value);});");
 }
 if(has('animation')){
  // Only timed settle; the actual held-touch path is unchanged. On interruption
  // sample the actual animation time and restore the exact original inline state.
  js=replace(js,'cancelPlayerPresentation(){this.playerMotionToken=(this.playerMotionToken || 0)+1;cancelAnimationFrame(this.playerMotionFrame);this.playerMotionFrame=0;}','cancelPlayerPresentation(){this.playerMotionToken=(this.playerMotionToken || 0)+1;cancelAnimationFrame(this.playerMotionFrame);this.playerMotionFrame=0;const m=this.rendererSettle;if(m){this.rendererSettle=null;const t=clamp(Number(m.animations[0].currentTime ?? 0)/m.duration,0,1);for(const a of m.animations)a.cancel();this.setPlayerReveal(m.start+(m.target-m.start)*(1-Math.pow(1-t,3)));}}');
  const a=js.indexOf('    animatePlayerReveal(target,duration=300,close=false,'),b=js.indexOf('    preparePlayer(start=0)',a);
  if(a<0||b<0)throw Error('R4 animation mismatch');
  js=js.slice(0,a)+`    animatePlayerReveal(target,duration=300,close=false,motion=close ? 'playerCloseSpeed' : 'playerOpenSpeed'){
      duration=this.motionDuration(duration,motion);if(this.prefs.lowMemory)duration=Math.min(duration,100);
      this.cancelPlayerPresentation();const token=this.playerMotionToken,start=this.playerReveal ?? 1,began=performance.now();this.playerPhase=target ? 'opening' : 'closing';
      const finish=()=>{if(token!==this.playerMotionToken || this.destroyed)return;this.playerMotionFrame=0;const m=this.rendererSettle;this.rendererSettle=null;if(m)for(const a of m.animations)a.cancel();this.setPlayerReveal(target);this.playerPhase=target ? 'open' : 'closed';if(close)this.closeDialog(this.nowPlaying);};
      if(!this.motionAllowed() || Math.abs(target-start)<.001){finish();return;}
      const fallback=()=>{const frame=now=>{if(token!==this.playerMotionToken || this.destroyed)return;const t=clamp((now-began)/duration,0,1);this.setPlayerReveal(start+(target-start)*(1-Math.pow(1-t,3)));if(t<1)this.playerMotionFrame=requestAnimationFrame(frame);else finish();};this.playerMotionFrame=requestAnimationFrame(frame);};
      if(!this.nowPlaying.animate || !duration || this.prefs.lowMemory){fallback();return;}
      const from=(1-start)*innerHeight,to=(1-target)*innerHeight,animations=[],timing={duration,easing:'cubic-bezier(.333333333333,1,.666666666667,1)',fill:'both'};
      try{
        animations.push(this.nowPlaying.animate([{clipPath:'inset('+from+'px 0 0 0)'},{clipPath:'inset('+to+'px 0 0 0)'}],timing));
        for(const node of [this.nowPlaying.querySelector('.lt-np-layout'),this.$('lt-np-header'),this.nowPlaying.querySelector('.lt-player-wallpaper')]){
          this.motionAnimations.get(node)?.cancel();animations.push(node.animate([{transform:'translate3d(0,'+from+'px,0)'},{transform:'translate3d(0,'+to+'px,0)'}],timing));
        }
      }catch(error){for(const a of animations)a.cancel();fallback();return;}
      const m=this.rendererSettle={animations,start,target,duration};
      const update=()=>{if(token!==this.playerMotionToken || this.rendererSettle!==m || this.destroyed)return;const t=clamp(Number(animations[0].currentTime ?? 0)/duration,0,1);this.playerReveal=start+(target-start)*(1-Math.pow(1-t,3));if(t<1)this.playerMotionFrame=requestAnimationFrame(update);};
      this.playerMotionFrame=requestAnimationFrame(update);Promise.all(animations.map(a=>a.finished)).then(finish,()=>{if(token===this.playerMotionToken&&this.rendererSettle===m){this.rendererSettle=null;for(const a of animations)a.cancel();fallback();}});
    }
`+js.slice(b);
 }
 // Hidden native suppression: diagnostic only, never combined by default.
 if(variant==='hidden-native')css+='\nbody.lt-active[data-lt-custom-page]:not([data-lt-custom-page=""]):not([data-lt-native-modal="true"])[data-lt-gesture="tab"] [data-lt-native="main"]{content-visibility:hidden!important;}\n';
 js=replace(js,'  let cancelled = false, booting = false, startupTimer, statusNode, controller;',probe+'\n  let cancelled = false, booting = false, startupTimer, statusNode, controller;');
 return {js,css};
}
module.exports={build,base};
