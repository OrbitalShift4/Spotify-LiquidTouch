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
 const groups={combined:['state','catalog','lifecycle','local-colors','animation'],'player-focused':['player-prep','player-paint'],refined:['state','catalog','lifecycle','local-colors','player-prep','player-paint']};
 const has=(...names)=>names.some(name=>name===variant || groups[variant]?.includes(name));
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
 if(has('player-prep')){
  // Hidden search results are measured immediately when shown (queueLiveSearch).
  // Avoid forcing a style/layout flush against an invisible panel during modal entry.
  js=replace(js,"const panel=this.$('lt-search-preview');if(!panel?.isConnected)return;","const panel=this.$('lt-search-preview');if(!panel?.isConnected || panel.hidden)return;");
  js=replace(js,"panel.style.setProperty('--lt-preview-room',room+'px');panel.dataset.noRoom=String(room<64);","if(panel.style.getPropertyValue('--lt-preview-room')!==room+'px')panel.style.setProperty('--lt-preview-room',room+'px');if(panel.dataset.noRoom!==String(room<64))panel.dataset.noRoom=String(room<64);");
  js=replace(js,"this.quickOpen=show;this.$('lt-quick-search').hidden=!show;document.body.dataset.ltQuick=String(show);","this.quickOpen=show;const quick=this.$('lt-quick-search');if(quick.hidden===show)quick.hidden=!show;if(document.body.dataset.ltQuick!==String(show))document.body.dataset.ltQuick=String(show);");
  js=replace(js,"hideSearchPreview(){clearTimeout(this.searchDebounce);this.$('lt-search-preview').hidden=true;this.liveSearchToken++;}","hideSearchPreview(){clearTimeout(this.searchDebounce);const panel=this.$('lt-search-preview');if(!panel.hidden)panel.hidden=true;this.liveSearchToken++;}");
  js=replace(js,"document.body.dataset.ltHistoryKeyboard=String(Boolean(history));\n      keyboard.classList.toggle('lt-history-keyboard',Boolean(history));\n      const changed=this.$('lt-keyboard').hidden===show;\n      this.$(\"lt-keyboard\").hidden = !show;","if(document.body.dataset.ltHistoryKeyboard!==String(Boolean(history)))document.body.dataset.ltHistoryKeyboard=String(Boolean(history));\n      if(keyboard.classList.contains('lt-history-keyboard')!==Boolean(history))keyboard.classList.toggle('lt-history-keyboard',Boolean(history));\n      const changed=keyboard.hidden===show;\n      if(changed)keyboard.hidden=!show;");
  js=replace(js,"document.body.dataset.ltKeyboard = String(show);\n      this.shell.querySelector('[data-action=\"keyboard\"]').setAttribute(\"aria-expanded\", String(show));","if(document.body.dataset.ltKeyboard!==String(show))document.body.dataset.ltKeyboard=String(show);\n      const toggle=this.shell.querySelector('[data-action=\"keyboard\"]');if(toggle.getAttribute('aria-expanded')!==String(show))toggle.setAttribute('aria-expanded',String(show));");
  js=replace(js,"else this.historyPage.style.removeProperty('--lt-history-keyboard-height');","else if(this.historyPage.style.getPropertyValue('--lt-history-keyboard-height'))this.historyPage.style.removeProperty('--lt-history-keyboard-height');");
  // Keep all three close calls and cancellation/focus/history logic; make redundant writes inert.
  js=replace(js,"this.nowPlaying.dataset.lyrics=String(enabled);this.$('lt-lyrics-panel').hidden=!enabled;this.lastLyricsLayout=enabled;","if(this.nowPlaying.dataset.lyrics!==String(enabled))this.nowPlaying.dataset.lyrics=String(enabled);const panel=this.$('lt-lyrics-panel');if(panel.hidden===enabled)panel.hidden=!enabled;this.lastLyricsLayout=enabled;");
  js=replace(js,"b?.setAttribute('aria-pressed',String(enabled));","if(b && b.getAttribute('aria-pressed')!==String(enabled))b.setAttribute('aria-pressed',String(enabled));");
  js=replace(js,"this.nowPlaying.style.clipPath=progress>=.9999 ? '' : `inset(${offset}px 0 0 0)`;","const clip=progress>=.9999 ? '' : `inset(${offset}px 0 0 0)`;if(this.nowPlaying.style.clipPath!==clip)this.nowPlaying.style.clipPath=clip;");
  js=replace(js,"this.motionAnimations.get(target)?.cancel();target.style.transform=progress>=.9999 ? '' : `translate3d(0,${offset}px,0)`;","this.motionAnimations.get(target)?.cancel();if(progress<.9999)target.style.transform=`translate3d(0,${offset}px,0)`;else if(target.style.transform)target.style.transform='';");
  // Unchanged textContent setters replace text nodes and trigger mutation observers.
  // Preserve all labels, timing state, seek restrictions and live lyric updates.
  js=replace(js,"this.$('lt-timing-value').textContent=offset ? `${(Math.abs(offset)/1000).toFixed(2)} s ${offset>0 ? 'earlier' : 'later'}` : 'Original timing';","this.setText('lt-timing-value',offset ? `${(Math.abs(offset)/1000).toFixed(2)} s ${offset>0 ? 'earlier' : 'later'}` : 'Original timing');");
  js=replace(js,"this.$('lt-timing-note').textContent='Saved for this recording.';","this.setText('lt-timing-note','Saved for this recording.');");
  js=replace(js,"this.$('lt-timing-help').textContent=this.matchLyricLine ? 'Tap the line you hear now. This adjusts timing without moving playback.' : ready ? 'Lyrics late? Tap Earlier. Or choose Match a line, then tap the line you hear.' : 'Timing controls become available with synced lyrics.';","this.setText('lt-timing-help',this.matchLyricLine ? 'Tap the line you hear now. This adjusts timing without moving playback.' : ready ? 'Lyrics late? Tap Earlier. Or choose Match a line, then tap the line you hear.' : 'Timing controls become available with synced lyrics.');");
  js=replace(js,"for(const action of ['lyricsEarlier','lyricsLater','lyricsTimingReset','lyricsMatchLine']){const button=this.nowPlaying.querySelector(`[data-action=\"${action}\"]`);button.disabled=!ready;}\n      this.nowPlaying.querySelector('[data-action=\"lyricsEarlier\"]').disabled=!ready || offset>=15000;\n      this.nowPlaying.querySelector('[data-action=\"lyricsLater\"]').disabled=!ready || offset<=-15000;","for(const action of ['lyricsEarlier','lyricsLater','lyricsTimingReset','lyricsMatchLine']){const button=this.nowPlaying.querySelector(`[data-action=\"${action}\"]`),disabled=!ready || action==='lyricsEarlier' && offset>=15000 || action==='lyricsLater' && offset<=-15000;if(button.disabled!==disabled)button.disabled=disabled;}");
  js=replace(js,"this.nowPlaying.querySelector('[data-action=\"lyricsMatchLine\"]').setAttribute('aria-pressed',String(Boolean(this.matchLyricLine)));","const match=this.nowPlaying.querySelector('[data-action=\"lyricsMatchLine\"]');if(match.getAttribute('aria-pressed')!==String(Boolean(this.matchLyricLine)))match.setAttribute('aria-pressed',String(Boolean(this.matchLyricLine)));");
  js=replace(js,"if(this.matchLyricLine)this.$('lt-lyrics-status').textContent='Tap the line you hear now to match timing.';\n      else if(this.lyricState==='ready')this.$('lt-lyrics-status').textContent=(this.lyricTimed ? '' : 'Text-only lyrics \u00b7 seeking unavailable');","if(this.matchLyricLine)this.setText('lt-lyrics-status','Tap the line you hear now to match timing.');\n      else if(this.lyricState==='ready')this.setText('lt-lyrics-status',this.lyricTimed ? '' : 'Text-only lyrics \u00b7 seeking unavailable');");
  js=replace(js,"b.disabled=!this.lyricTimed || !line || line.at<0 || !this.matchLyricLine && this.seek.disabled;if(line)b.setAttribute('aria-label',`${this.matchLyricLine ? 'Match current playback to' : 'Seek to '+time(line.at-offset)+':'} ${line.text}`);","const disabled=!this.lyricTimed || !line || line.at<0 || !this.matchLyricLine && this.seek.disabled;if(b.disabled!==disabled)b.disabled=disabled;if(line){const label=`${this.matchLyricLine ? 'Match current playback to' : 'Seek to '+time(line.at-offset)+':'} ${line.text}`;if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);}");
 }
 if(has('player-paint')){
  // Visibility alone is not a media-metadata/control change. All controls remain
  // painted while closed; paintPlaybackProgress already updates the open seek bar.
  // Preserve explicit signature invalidations for preference/utility changes.
  js=replace(js,"artistKeys,m.artist_uri,this.nowPlaying.open]);","artistKeys,m.artist_uri]);const visibilityChanged=this.lastPlayerVisibility!==this.nowPlaying.open;this.lastPlayerVisibility=this.nowPlaying.open;");
  js=replace(js,"subtitle:artist,image},playing,progress);\n        return;","subtitle:artist,image,...(visibilityChanged ? {artistLinks:this.currentPlayingEntry?.artistLinks} : {})},playing,progress);\n        return;");
 }
 if(variant==='refined'){
  // Keep identical route behaviour but avoid writes to already-correct page chrome.
  js=replace(js,"this.browse.hidden=!kind;","if(this.browse.hidden===Boolean(kind))this.browse.hidden=!kind;");
  js=replace(js,"this.$(\"lt-page-title\").textContent = this.libraryOpen ? \"Your Library\" : path === \"/\" ? \"Home\" : path.startsWith(\"/queue\") ? \"Queue\" : path.startsWith(\"/search\") ? \"Search\" : \"Your music\";","this.setText(\"lt-page-title\",this.libraryOpen ? \"Your Library\" : path === \"/\" ? \"Home\" : path.startsWith(\"/queue\") ? \"Queue\" : path.startsWith(\"/search\") ? \"Search\" : \"Your music\");");
  js=replace(js,"this.$(\"lt-heading\").hidden = tab === \"search\";\n      this.$(\"lt-search-form\").hidden = tab !== \"search\";","const heading=this.$(\"lt-heading\"),form=this.$(\"lt-search-form\");if(heading.hidden!==(tab===\"search\"))heading.hidden=tab===\"search\";if(form.hidden!==(tab!==\"search\"))form.hidden=tab!==\"search\";");
  js=replace(js,"if (node.dataset.action === tab) node.setAttribute(\"aria-current\", \"page\");\n        else node.removeAttribute(\"aria-current\");","if(node.dataset.action===tab){if(node.getAttribute(\"aria-current\")!==\"page\")node.setAttribute(\"aria-current\",\"page\");}\n        else if(node.hasAttribute(\"aria-current\"))node.removeAttribute(\"aria-current\");");
 }
 // Hidden native suppression: diagnostic only, never combined by default.
 if(variant==='hidden-native')css+='\nbody.lt-active[data-lt-custom-page]:not([data-lt-custom-page=""]):not([data-lt-native-modal="true"])[data-lt-gesture="tab"] [data-lt-native="main"]{content-visibility:hidden!important;}\n';
 // Diagnostic focus ablation: retain the native modal and original close
 // button as final focus, but split browser modal activation from button focus.
 const show=variant==='modal-focus' ? "ltExperimentStep('playerModalTotal',()=>ltExperimentModalFocus(dialog))" : "ltExperimentStep('playerModalTotal',()=>ltExperimentStep('playerShowModal',()=>dialog.showModal()))";
 js=replace(js,'dialog.showModal();if(dialog!==this.nowPlaying)this.animateSurface(dialog);',"if(dialog===this.nowPlaying)"+show+";else dialog.showModal();if(dialog!==this.nowPlaying)this.animateSurface(dialog);");
 js=replace(js,'      dialog.close();','      if(dialog===this.nowPlaying)ltExperimentStep(\'playerCloseModal\',()=>dialog.close());else dialog.close();');
 js=replace(js,'  let cancelled = false, booting = false, startupTimer, statusNode, controller;',probe+'\n  let cancelled = false, booting = false, startupTimer, statusNode, controller;');
 return {js,css};
}
module.exports={build,base};
