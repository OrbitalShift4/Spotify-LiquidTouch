'use strict';
const fs=require('fs'),path=require('path');
const sources=Object.fromEntries(['nav-planes.js','nav-planes.css','nav-group.js','nav-group.css','artwork-cache.js'].map(n=>[n,fs.readFileSync(path.join(__dirname,n),'utf8')]));
function sub(s,a,b){if(s.split(a).length!==2)throw Error('R4 source mismatch: '+a.slice(0,80));return s.replace(a,b);}
function optimize(js,css,variant){
 const nav=['candidate-nav-planes','candidate-combined','candidate-nav-planes-lite','candidate-nav-planes-retained','candidate-nav-geometry','candidate-combined-geometry'].includes(variant);
 const art=['candidate-art-bitmap','candidate-combined','candidate-art-canvas','candidate-art-stable','candidate-combined-geometry','candidate-group-combined'].includes(variant);
 if(nav){
  js=sub(js,'  class LiquidTouchController {',sources['nav-planes.js']+'\n  class LiquidTouchController {');
  js=sub(js,"buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));",
    "if(!this.navPlanes)this.navPlanes=new LTNavPlanes();this.navPlanes.update(buttons,index,this.prefs.lowMemory);");
  css+=sources['nav-planes.css'];
  if(variant==='candidate-nav-planes-lite')css+='\n.lt-nav-plane {will-change:auto!important}\n';
  if(variant==='candidate-nav-planes-retained')css+='\n.lt-nav-plane {transform:translateZ(0)}\n';
 }
 if(['candidate-nav-group','candidate-group-combined'].includes(variant)){
  js=sub(js,'  class LiquidTouchController {',sources['nav-group.js']+'\n  class LiquidTouchController {');
  js=sub(js,"buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));","if(!this.navPlanes)this.navPlanes=new LTNavGroup();this.navPlanes.update(buttons,index,this.prefs.lowMemory||innerWidth<480||this.prefs.textScale>160||this.prefs.uiScale>160);");
  js=sub(js,"this.playMotion(next.querySelector('.lt-icon'),[{transform:'translateY(3px) scale(.92)'},{transform:'none'}],{motion:'navSpeed',duration:140});","for(const glyph of next.querySelectorAll('.lt-icon'))this.playMotion(glyph,[{transform:'translateY(3px) scale(.92)'},{transform:'none'}],{motion:'navSpeed',duration:140});");
  css+=sources['nav-group.css'];
 }
 if(['candidate-nav-geometry','candidate-combined-geometry','candidate-group-combined'].includes(variant)){
  // Reuse the existing root-cause geometry patch only; no color patch.
  const o=require('../root-cause/candidate.cjs').optimize(js,css,'candidate-geometry');
  js=o.js;css=o.css;
 }
 if(art){
  js=sub(js,'  class LiquidTouchController {',sources['artwork-cache.js']+'\n  class LiquidTouchController {');
  js=sub(js,'this.openDialog(this.nowPlaying);this.applyLyricsLayout();this.warmAdjacentArtwork();','this.openDialog(this.nowPlaying);this.applyLyricsLayout();this.warmAdjacentArtwork();if(!this.focusedArtCache)this.focusedArtCache=new LTFocusedArtCache(this,'+JSON.stringify(variant!== 'candidate-art-canvas')+');');
  js=sub(js,"this.playerPhase=target ? 'open' : 'closed';if(close)this.closeDialog(this.nowPlaying);","this.playerPhase=target ? 'open' : 'closed';if(target)this.focusedArtCache?.schedule();if(close)this.closeDialog(this.nowPlaying);");
  js=sub(js,'    enable(enabled, persist = true) {','    enable(enabled, persist = true) {\n      if(!enabled)this.focusedArtCache?.invalidate();');
  js=sub(js,'    destroy() {\n      this.stopBackspaceRepeat();','    destroy() {\n      this.focusedArtCache?.destroy();this.stopBackspaceRepeat();');
  css+='\n#lt-player-background[data-lt-focused-cache="true"] {visibility:hidden;}\n';
 }
 return {js,css};
}
module.exports={optimize};
