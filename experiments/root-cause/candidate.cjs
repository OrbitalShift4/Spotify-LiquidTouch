'use strict';
// No visual removal. Each substitution requires an exact R4 source match.
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('R4 source mismatch: '+a.slice(0,100));return s.replace(a,b);}
function optimize(js,css,variant){
 if(['candidate','candidate-geometry','candidate-both','candidate-final','candidate-targeted','candidate-local-color','candidate-color-player','candidate-direct-color'].includes(variant)){
  js=replaceOnce(js,
   'const key=this.viewKey(view),surface=this.pageSurface(),r=surface.getBoundingClientRect(),direction=dx<0 ? 1 : -1;\n      if(this.pagePreview?.key!==key){',
   'const key=this.viewKey(view),surface=this.pageSurface(),direction=dx<0 ? 1 : -1;\n      if(this.pagePreview?.key!==key){\n        const r=surface.getBoundingClientRect();');
  // Read navigation geometry before the current frame writes. Invalidate it
  // whenever original resize/layout metrics update (including scale changes).
  js=replaceOnce(js,
   'const p=this.pagePreview,move=clamp(dx,-p.width,p.width);p.direction=direction;p.dx=move;',
   'if(intent.kind===\'tab\' && (!g.navMetrics || g.navMetricsEpoch!==this.navMetricsEpoch)){\n        const buttons=this.shell.querySelector(\'.lt-nav\').querySelectorAll(\'button\');\n        g.navMetrics={left:buttons[0].offsetLeft,width:buttons[0].offsetWidth,step:buttons[1].offsetLeft-buttons[0].offsetLeft};g.navMetricsEpoch=this.navMetricsEpoch;\n      }\n      const p=this.pagePreview,move=clamp(dx,-p.width,p.width);p.direction=direction;p.dx=move;');
  js=replaceOnce(js,'if (!this.shell || this.destroyed) return;\n      this.updateSearchPreviewBounds();','if (!this.shell || this.destroyed) return;\n      this.navMetricsEpoch=(this.navMetricsEpoch||0)+1;\n      this.updateSearchPreviewBounds();');
  // Avoid repeatedly marking the entire body attribute style dirty.
  js=replaceOnce(js,'document.body.dataset.ltGesture=intent.kind;','if(document.body.dataset.ltGesture!==intent.kind)document.body.dataset.ltGesture=intent.kind;');
 }
 if(['candidate-layer','candidate-both','candidate-final'].includes(variant)){
  css+='\n/* Experiment: retain original full-resolution CSS filter; hint a separate compositing layer. */\nbody.lt-active:not([data-lt-low-memory="true"]) .lt-atmosphere img,body.lt-active:not([data-lt-low-memory="true"]) .lt-player-wallpaper img {will-change:transform;}\n';
 }
 if(variant==='no-nav-colors')js=replaceOnce(js,"buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));","if(Number.isInteger(index))buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));");
 if(variant==='no-nav-pill')js=replaceOnce(js,"pill.style.left=m.left+'px';pill.style.width=m.width+'px';pill.style.transform=after;this.navVisualIndex=index;","pill.style.left=m.left+'px';pill.style.width=m.width+'px';if(Number.isInteger(index))pill.style.transform=after;this.navVisualIndex=index;");
 if(variant==='candidate-player-layer'||variant==='candidate-targeted'){css+='\nbody.lt-active:not([data-lt-low-memory="true"]) .lt-player-wallpaper img {will-change:transform;}\n';}
 if(variant==='candidate-nav-layer'||variant==='candidate-final'||variant==='candidate-targeted'){
  css+='\nbody.lt-active:not([data-lt-low-memory="true"]) .lt-nav-selection,body.lt-active:not([data-lt-low-memory="true"]) .lt-nav > button {will-change:transform;}\n';
 }
 if(variant==='candidate-clip'||variant==='candidate-final'){
  js=replaceOnce(js,"this.nowPlaying.style.clipPath=progress>=.9999 ? '' : `inset(\${offset}px 0 0 0)`;","this.nowPlaying.style.willChange=progress>=.9999 ? '' : 'clip-path';this.nowPlaying.style.clipPath=progress>=.9999 ? '' : `inset(\${offset}px 0 0 0)`;");
 }
 if(variant==='candidate-local-color'||variant==='candidate-color-player'){
  css+='\n@property --lt-nav-weight {syntax:"<number>";inherits:false;initial-value:0;}\n';
  js=replaceOnce(js,"buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));","buttons.forEach((button,i)=>{const value=String(Math.max(0,1-Math.abs(index-i))),svg=button.querySelector('.lt-icon svg');if(button.style.getPropertyValue('--lt-nav-weight')!==value)button.style.setProperty('--lt-nav-weight',value);if(svg&&svg.style.getPropertyValue('--lt-nav-weight')!==value)svg.style.setProperty('--lt-nav-weight',value);});");
 }
 if(variant==='candidate-direct-color'){
  // Preserve identical color-mix expression and current theme values, but do
  // not invalidate an inherited custom property for each fractional weight.
  js=replaceOnce(js,"buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));","buttons.forEach((button,i)=>{const value=String(Math.max(0,1-Math.abs(index-i))),svg=button.querySelector('.lt-icon svg');if(Number.isInteger(index)){button.style.removeProperty('color');svg?.style.removeProperty('color');button.style.setProperty('--lt-nav-weight',value);}else{const pct=Number(value)*100;const label='color-mix(in srgb,var(--lt-ink) '+pct+'%,var(--lt-muted))',icon='color-mix(in srgb,var(--lt-accent) '+pct+'%,var(--lt-muted))';if(button.style.getPropertyValue('color')!==label)button.style.setProperty('color',label,'important');if(svg&&svg.style.getPropertyValue('color')!==icon)svg.style.setProperty('color',icon);}});");
 }
 if(variant==='candidate-waapi'||variant==='candidate-color-player'){
  js=replaceOnce(js,"cancelPlayerPresentation(){this.playerMotionToken=(this.playerMotionToken || 0)+1;cancelAnimationFrame(this.playerMotionFrame);this.playerMotionFrame=0;}","cancelPlayerPresentation(){this.playerMotionToken=(this.playerMotionToken || 0)+1;cancelAnimationFrame(this.playerMotionFrame);this.playerMotionFrame=0;const motion=this.playerCompositorMotion;if(motion){this.playerCompositorMotion=null;const t=clamp(Number(motion.animations[0].currentTime || 0)/motion.duration,0,1);this.setPlayerReveal(motion.start+(motion.target-motion.start)*(1-Math.pow(1-t,3)));for(const a of motion.animations)a.cancel();}}");
  const a=js.indexOf('    animatePlayerReveal(target,duration=300,close=false,'),b=js.indexOf('    preparePlayer(start=0)',a);
  if(a<0||b<0)throw Error('missing reveal method');
  js=js.slice(0,a)+`    animatePlayerReveal(target,duration=300,close=false,motion=close ? 'playerCloseSpeed' : 'playerOpenSpeed'){
      duration=this.motionDuration(duration,motion);if(this.prefs.lowMemory)duration=Math.min(duration,100);
      this.cancelPlayerPresentation();const token=this.playerMotionToken,start=this.playerReveal ?? 1;this.playerPhase=target ? 'opening' : 'closing';
      const finish=()=>{if(token!==this.playerMotionToken || this.destroyed)return;this.playerMotionFrame=0;const m=this.playerCompositorMotion;this.playerCompositorMotion=null;this.setPlayerReveal(target);if(m)for(const a of m.animations)a.cancel();this.playerPhase=target ? 'open' : 'closed';if(close)this.closeDialog(this.nowPlaying);};
      if(!this.motionAllowed() || Math.abs(target-start)<.001 || !this.nowPlaying.animate){finish();return;}
      const offset=(1-start)*innerHeight,end=(1-target)*innerHeight;
      const timing={duration,easing:'cubic-bezier(.333333333333,1,.666666666667,1)',fill:'both'};
      const animations=[];
      try{
        animations.push(this.nowPlaying.animate([{clipPath:'inset('+offset+'px 0 0 0)'},{clipPath:'inset('+end+'px 0 0 0)'}],timing));
        for(const node of [this.nowPlaying.querySelector('.lt-np-layout'),this.$('lt-np-header'),this.nowPlaying.querySelector('.lt-player-wallpaper')]){
          this.motionAnimations.get(node)?.cancel();
          animations.push(node.animate([{transform:'translate3d(0,'+offset+'px,0)'},{transform:'translate3d(0,'+end+'px,0)'}],timing));
        }
      }catch(error){for(const a of animations)a.cancel();finish();return;}
      this.playerCompositorMotion={animations,start,target,duration};
      const sample=()=>{if(token!==this.playerMotionToken||this.destroyed)return;const t=clamp(Number(animations[0].currentTime || 0)/duration,0,1);this.playerReveal=start+(target-start)*(1-Math.pow(1-t,3));if(t<1)this.playerMotionFrame=requestAnimationFrame(sample);};
      this.playerMotionFrame=requestAnimationFrame(sample);
      Promise.all(animations.map(a=>a.finished)).then(finish,()=>{});
    }
`+js.slice(b);
 }
 if(variant==='candidate-cache-lifecycle'){
  const code=require('fs').readFileSync(require('path').join(__dirname,'artwork-cache.js'),'utf8');
  js=replaceOnce(js,'  class LiquidTouchController {',code+'\n  class LiquidTouchController {');
  js=replaceOnce(js,'this.openDialog(this.nowPlaying);this.applyLyricsLayout();this.warmAdjacentArtwork();','this.openDialog(this.nowPlaying);this.applyLyricsLayout();this.warmAdjacentArtwork();if(!this.playerArtworkCache)this.playerArtworkCache=new LTNativeArtworkCache(this);this.playerArtworkCache.schedule();');
  js=replaceOnce(js,'    destroy() {\n      this.stopBackspaceRepeat();','    destroy() {\n      this.playerArtworkCache?.destroy();this.stopBackspaceRepeat();');
  css+='\n#lt-player-background[data-lt-cached-artwork="true"] {visibility:hidden;}\n';
 }
 return {js,css};
}
module.exports={optimize};
