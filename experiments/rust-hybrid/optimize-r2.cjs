'use strict';
// R2: change the amount of work performed by the renderer, not just JS-speed.
// The default lightweight motion is reversible in Settings. Stable screens
// retain the original CSS, artwork, content, and Spotify APIs.
module.exports=function optimizeR2(replace){
  replace('lite: false, blackBackground: false, lowMemory: false, reduceMotion: false,',
    'lite: false, blackBackground: false, lowMemory: false, efficientMotion: true, reduceMotion: false,');
  replace("'lite','blackBackground','lowMemory','reduceMotion'", "'lite','blackBackground','lowMemory','efficientMotion','reduceMotion'");
  replace('          ${toggle("lowMemory", "Low-RAM mode",',
    '          ${toggle("efficientMotion", "Lightweight page transitions", "Animate the navigation during drag and slide in the selected page on release, with lighter moving glass. Turn off for the full two-page swipe preview.")}\n          ${toggle("lowMemory", "Low-RAM mode",');
  // No second DOM tree / duplicate artwork decode on a normal tab swipe.
  // Keep the original preview implementation as a user-selectable option.
  replace("if(!this.prefs.lowMemory && !g.dialog && !g.player && ['tab','back'].includes(intent.kind) && this.drawPagePreview",
    "if(!this.prefs.efficientMotion && !this.prefs.lowMemory && !g.dialog && !g.player && ['tab','back'].includes(intent.kind) && this.drawPagePreview");
  replace("if(!this.prefs.lowMemory && !g.dialog && !g.player && ['tab','back'].includes(intent.kind)){if(this.motionAllowed()",
    "if(!this.prefs.efficientMotion && !this.prefs.lowMemory && !g.dialog && !g.player && ['tab','back'].includes(intent.kind)){if(this.motionAllowed()");
  replace("        if(!this.prefs.lowMemory && intent.kind==='track' && this.drawTrackPeek",
    "        if(this.prefs.efficientMotion && !g.dialog && !g.player && ['tab','back','boundary'].includes(intent.kind))return;\n        if(!this.prefs.lowMemory && intent.kind==='track' && this.drawTrackPeek");
  // A short single-layer drag gives directional feedback; actual destination
  // is constructed once at commit, then enters by the existing motion path.
  replace("          target.style.transform=`translate3d(${x}px,${y}px,0)`+(intent.kind==='playerClose' ? ` scale(${1-progress*.035})` : '');\n          target.style.opacity=String(1-progress*.18);",
    `          const singlePage=this.prefs.efficientMotion && !g.dialog && !g.player && ['tab','back','boundary'].includes(intent.kind);
          setStyle(target,'transform',\`translate3d(\${singlePage ? Math.sign(x)*Math.min(Math.abs(x)*.40,innerWidth*.22) : x}px,\${y}px,0)\`+(intent.kind==='playerClose' ? \` scale(\${1-progress*.035})\` : ''));
          setStyle(target,'opacity',singlePage?'1':String(1-progress*.18));`);
  replace("target.style.willChange='transform,opacity';", "setStyle(target,'will-change',this.prefs.efficientMotion && !g.dialog && !g.player && ['tab','back','boundary'].includes(intent.kind)?'transform':'transform,opacity');");
  replace("this.playMotion(target,[{opacity:.72,transform:direction ?",
    "this.playMotion(target,[{opacity:this.prefs.efficientMotion?1:.72,transform:direction ?");
  replace("const start=distance ?? (direction ? clamp(innerWidth*.09,32,88) : 9);",
    "const start=this.prefs.efficientMotion&&direction?Math.min(distance ?? 48,32):(distance ?? (direction ? clamp(innerWidth*.09,32,88) : 9));if(this.prefs.efficientMotion&&direction)duration=Math.min(duration,100);");
  // One bounded timer, not a timer or style write per animation frame.
  // The class only affects glass during motion; cleanup on teardown and opt-out.
  replace("    playMotion(target,frames,options={}){",
    `    markEfficientMotion(ms=260){
      if(!this.prefs.efficientMotion || this.prefs.lowMemory || !this.motionAllowed())return;
      this.fastMotionUntil=Math.max(this.fastMotionUntil || 0,performance.now()+ms);
      setData(document.body,'ltFastMotion','true');
      if(this.fastMotionTimer)return;
      const settle=()=>{
        this.fastMotionTimer=0;if(this.destroyed)return;
        const remaining=this.fastMotionUntil-performance.now();
        if(remaining>0 || (this.activeGesture?.intent && this.pointerHeld) || this.playerPresentation){this.fastMotionTimer=setTimeout(settle,Math.max(32,remaining));return;}
        delete document.body.dataset.ltFastMotion;this.fastMotionUntil=0;
      };
      this.fastMotionTimer=setTimeout(settle,ms);
    }
    clearEfficientMotion(){clearTimeout(this.fastMotionTimer);this.fastMotionTimer=0;this.fastMotionUntil=0;delete document.body.dataset.ltFastMotion;}
    playMotion(target,frames,options={}){`);
  replace("      const {motion='surfaceSpeed',...timing}=options;\n      const animation=",
    "      const {motion='surfaceSpeed',...timing}=options;\n      if(['pageSpeed','navSpeed'].includes(motion)||target===this.pageSurface()&&!this.nowPlaying.open)this.markEfficientMotion(this.motionDuration(timing.duration ?? 140,motion)+50);\n      const animation=");
  replace("      if(!this.motionAllowed())return;\n      if(intent.kind==='playerOpen'",
    "      if(!this.motionAllowed())return;\n      if(['tab','back','boundary'].includes(intent.kind))this.markEfficientMotion();\n      if(intent.kind==='playerOpen'");
  replace("duration=this.motionDuration(duration,motion);if(this.prefs.lowMemory)duration=Math.min(duration,100);",
    "duration=this.motionDuration(duration,motion);if(this.prefs.lowMemory)duration=Math.min(duration,100);if(this.prefs.efficientMotion&&!this.prefs.lowMemory)duration*=.62;");
  replace("      this.hybridHistory?.stop();\n      this.destroyed = true;", "      this.hybridHistory?.stop();this.clearEfficientMotion();\n      this.destroyed = true;");
  replace("      d.ltLowMemory=String(this.prefs.lowMemory);",
    "      d.ltLowMemory=String(this.prefs.lowMemory);\n      if(!this.prefs.efficientMotion || this.prefs.lowMemory || !this.motionAllowed())this.clearEfficientMotion();");
  // A single compositor transform replaces a full dialog clip-path plus
  // three individually animated layers. Keep the original reveal when the
  // lightweight-motion switch is off. No settled visual or playback changes.
  replace("      const progress=clamp(value,0,1);this.playerReveal=progress;const offset=(1-progress)*innerHeight;",
    `      const progress=clamp(value,0,1);this.playerReveal=progress;const offset=(1-progress)*innerHeight;
      if(this.prefs.efficientMotion && !this.prefs.lowMemory){
        setStyle(this.nowPlaying,'clip-path','');setStyle(this.nowPlaying,'transform',progress>=.9999?'':\`translate3d(0,\${offset}px,0)\`);
        for(const target of this.playerMotionTargets()){this.motionAnimations.get(target)?.cancel();setStyle(target,'transform','');}
        return;
      }
      setStyle(this.nowPlaying,'transform','');`);
  replace(`          for(const node of this.playerMotionTargets())this.motionAnimations.get(node)?.cancel();
          animations.push(this.nowPlaying.animate`,
    `          for(const node of this.playerMotionTargets())this.motionAnimations.get(node)?.cancel();
          if(this.prefs.efficientMotion){
            animations.push(this.nowPlaying.animate([{transform:\`translate3d(0,\${offset(start)}px,0)\`},{transform:\`translate3d(0,\${offset(target)}px,0)\`}],options));
            this.playerPresentation={animations,start,target};
            Promise.all(animations.map(a=>a.finished)).then(finish,()=>{if(token===this.playerMotionToken&&!this.destroyed)finish();});return;
          }
          animations.push(this.nowPlaying.animate`);
  replace(`      d.ltLowMemory=String(this.prefs.lowMemory);
      if(!this.prefs.efficientMotion`,
    `      d.ltLowMemory=String(this.prefs.lowMemory);
      if(this.lastEfficientMotion!==this.prefs.efficientMotion){this.lastEfficientMotion=this.prefs.efficientMotion;if(this.nowPlaying?.open){this.cancelPlayerPresentation();this.setPlayerReveal(1);this.playerPhase='open';}}
      if(!this.prefs.efficientMotion`);
  // Strip the weak node reuse layer from R1; keep metadata but never retain
  // large detached trees or image references merely to make a tab switch fast.
  replace("this.libraryOpen && !this.previewMode ? this.makeLibraryCard(entry) : this.makeCard(entry)", "this.makeCard(entry)");
  replace("if(!this.previewMode && previousKind && previousKind!==kind && !this.prefs.lowMemory){",
    "if(!this.previewMode && previousKind==='library' && previousKind!==kind && !this.prefs.lowMemory && this.browse.querySelectorAll('*').length<=600){\n        this.browsePages.clear();");
  replace("if(transition.owned && !this.prefs.lowMemory && !this.destroyed){",
    "if(transition.owned && transition.kind==='library' && !this.prefs.lowMemory && !this.destroyed && transition.outgoing.querySelectorAll('*').length<=600){\n        this.browsePages.clear();");
  // Preserve Library scroll when a detached fragment is deliberately not
  // retained. Remembered tab state is independent of rendered DOM.
  replace("if(tab==='library'){this.showLibrary();return;}",
    "if(tab==='library'){const previous=this.tabViews.get('library');this.showLibrary();if(previous?.library){const view=this.snapshotView();this.restoreScroll({...view,scroll:previous.scroll});}return;}");
  // Lower initial DOM budget while keeping every item reachable and full
  // metadata/filter/search behavior. Existing Show more buttons expand it.
  replace("const limit=this.previewMode ? 8 : this.prefs.lowMemory ? (this.gridLimits?.get(key) || 24) : entries.length;",
    "const batch=this.prefs.lowMemory?24:48;const limit=this.previewMode?8:(this.gridLimits?.get(key)||batch);");
  replace("this.gridLimits.set(key,(this.gridLimits.get(key) || 24)+24);",
    "const batch=this.prefs.lowMemory?24:48;this.gridLimits.set(key,(this.gridLimits.get(key)||batch)+batch);");
  replace("const trackLimit=this.previewMode ? 8 : this.prefs.lowMemory ? (page.visibleTracks || 40) : page.tracks.length;",
    "const trackLimit=this.previewMode?8:(page.visibleTracks || (this.prefs.lowMemory?40:100));");
  replace("page.visibleTracks=(page.visibleTracks || 40)+40;", "const batch=this.prefs.lowMemory?40:100;page.visibleTracks=(page.visibleTracks||batch)+batch;");
  replace("const limit=this.previewMode ? 2 : this.prefs.lowMemory ? (this.homeShelfLimit || 3) : Infinity;",
    "const limit=this.previewMode?2:(this.homeShelfLimit || (this.prefs.lowMemory?3:8));");
  replace("this.homeShelfLimit=(this.homeShelfLimit || 3)+3;", "const batch=this.prefs.lowMemory?3:8;this.homeShelfLimit=(this.homeShelfLimit||batch)+batch;");
  replace("this.gridLimits?.clear();this.homeShelfLimit=3;", "this.gridLimits?.clear();this.homeShelfLimit=this.prefs.lowMemory?3:8;");
  // Evict artwork work that belongs to former pages. No redundant predecode
  // of adjacent tracks just because Now Playing was expanded.
  replace("if(this.prefs.lowMemory)return;\n      this.warmedArtwork ||= new Set();",
    "if(this.prefs.lowMemory || this.prefs.efficientMotion)return;\n      this.warmedArtwork ||= new Set();");
  replace("      this.browseKind=kind;if(!this.previewMode)this.imageObserver?.disconnect();this.browse.replaceChildren();",
    "      this.browseKind=kind;if(!this.previewMode){this.imageObserver?.disconnect();if(previousKind!==kind)this.artJobs.length=0;}this.browse.replaceChildren();");
  // Reduce background cache high-water marks (metadata only). User collections,
  // pins, listening history, and accessible result pagination are not evicted.
  for(const [before,after] of [
    ["(this.prefs.lowMemory ? 8 : 32)","(this.prefs.lowMemory ? 8 : 16)"],
    ["(this.prefs.lowMemory ? 32 : 200)","(this.prefs.lowMemory ? 32 : 64)"],
    ["(this.prefs.lowMemory ? 4 : 32)","(this.prefs.lowMemory ? 4 : 12)"],
    ["(this.prefs.lowMemory ? 2 : 12)","(this.prefs.lowMemory ? 2 : 5)"],
  ])replace(before,after);
  replace("memoryCaches:{pages:this.browsePages.size,", "memoryCaches:{pages:this.browsePages.size,detachedNodes:[...this.browsePages.values()].reduce((n,p)=>n+p.fragment.querySelectorAll('*').length,0),");
};
