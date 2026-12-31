'use strict';
// Source-level changes against the checksummed original R4 runtime. No visual
// substitutions, provider/API changes, new services, or blanket throttles.
module.exports=function optimize(replace) {
  // Avoid unnecessary DOM mutations. Same values and same rendered CSS.
  replace('  const LIVE_REPLACEMENT=',
    `  const setStyle=(el,name,value)=>{if(el.style.getPropertyValue(name)!==value)el.style.setProperty(name,value);};
  const setData=(el,name,value)=>{if(el.dataset[name]!==value)el.dataset[name]=value;};
  const LIVE_REPLACEMENT=`);
  replace("const custom=document.body.dataset.ltCustomPage,preview=node('div','lt-browse lt-glass lt-page-preview');",
    "const preview=node('div','lt-browse lt-glass lt-page-preview');");
  replace("}finally{Object.assign(this,saved);document.body.dataset.ltCustomPage=custom;}",
    "}finally{Object.assign(this,saved);}");
  replace("      document.body.dataset.ltCustomPage=kind;", "      if(!this.previewMode)setData(document.body,'ltCustomPage',kind);");
  replace("      this.entities.set(entry.uri,entry);\n      const article=", "      if(!this.previewMode)this.entities.set(entry.uri,entry);\n      const article=");
  // Lazy artwork observer owns only currently attached cards; never hold all
  // previously filtered/rebuilt trees in IntersectionObserver.
  replace("else if(entry.type!=='collection'){article.dataset.needsArt='true';if(!this.previewMode)this.imageObserver?.observe(article);}",
    "else if(entry.type!=='collection'){article.dataset.needsArt='true';}");
  replace("      this.browseKind=kind;this.browse.replaceChildren();",
    "      this.browseKind=kind;if(!this.previewMode)this.imageObserver?.disconnect();this.browse.replaceChildren();");
  replace("for(const card of root.querySelectorAll('.lt-card'))if(card.dataset.uri===uri)",
    "for(const card of root.querySelectorAll('.lt-card[data-uri='+CSS.escape(uri)+']'))");
  replace("img.hidden=false;img.src=image;delete card.dataset.needsArt;}", "img.hidden=false;if(img.getAttribute('src')!==image)img.src=image;delete card.dataset.needsArt;this.imageObserver?.unobserve(card);}");
  // Preserve exact navigation motion while reading geometry once per gesture.
  replace("const key=this.viewKey(view),surface=this.pageSurface(),r=surface.getBoundingClientRect(),direction=dx<0 ? 1 : -1;",
    "const key=this.viewKey(view),surface=this.pageSurface(),direction=dx<0 ? 1 : -1;");
  replace("        this.clearPagePreview(false);const element=this.previewView(view);",
    "        this.clearPagePreview(false);const r=surface.getBoundingClientRect(),element=this.previewView(view);");
  replace("this.pagePreview={element,surface,width:r.width,key,view,direction};", "this.pagePreview={element,surface,width:r.width,rect:r,key,view,direction};");
  replace("this.motionAnimations.get(surface)?.cancel();surface.style.transform=\`translateX(\${move}px)\`;surface.style.willChange='transform';surface.style.opacity='1';",
    "setStyle(surface,'transform',\`translateX(\${move}px)\`);setStyle(surface,'will-change','transform');setStyle(surface,'opacity','1');");
  // Cancel old page animation once before the gesture takes ownership.
  replace("        this.clearPagePreview(false);const r=surface.getBoundingClientRect(),element=this.previewView(view);",
    "        this.clearPagePreview(false);this.motionAnimations.get(surface)?.cancel();const r=surface.getBoundingClientRect(),element=this.previewView(view);");
  replace("if(intent.kind==='tab'){const start=['home','search','library'].indexOf(document.body.dataset.ltPage),end=['home','search','library'].indexOf(intent.tab);this.placeNavigation(start+(end-start)*clamp(Math.abs(dx)/p.width,0,1),false,g.navMetrics);}",
    "if(intent.kind==='tab'){g.navMetrics ||= this.navigationMetrics();const start=['home','search','library'].indexOf(document.body.dataset.ltPage),end=['home','search','library'].indexOf(intent.tab);this.placeNavigation(start+(end-start)*clamp(Math.abs(dx)/p.width,0,1),false,g.navMetrics);}");
  replace("const surface=preview.surface,r=surface.getBoundingClientRect(),owned=surface===this.browse,outgoing=surface.cloneNode(!owned);",
    "const surface=preview.surface,r=preview.rect,owned=surface===this.browse,outgoing=surface.cloneNode(!owned);");
  replace("left:r.left-dx+'px'", "left:r.left+'px'");
  replace("    placeNavigation(index,animate=false,metrics){\n      const nav=this.shell.querySelector('.lt-nav'),pill=nav.querySelector('.lt-nav-selection'),buttons=[...nav.querySelectorAll('button')];if(!pill || !buttons.length)return;\n      const m=metrics || {left:buttons[0].offsetLeft,width:buttons[0].offsetWidth,step:buttons[1].offsetLeft-buttons[0].offsetLeft};",
    `    navigationNodes(){
      if(!this.navParts){const nav=this.shell.querySelector('.lt-nav');this.navParts={pill:nav.querySelector('.lt-nav-selection'),buttons:[...nav.querySelectorAll('button')]};}
      return this.navParts;
    }
    navigationMetrics(){
      const {buttons}=this.navigationNodes(),left=buttons[0].offsetLeft;
      return {left,width:buttons[0].offsetWidth,step:buttons[1].offsetLeft-left};
    }
    placeNavigation(index,animate=false,metrics){
      const {pill,buttons}=this.navigationNodes();if(!pill || !buttons.length)return;
      const m=metrics || this.navigationMetrics();`);
  replace("pill.style.left=m.left+'px';pill.style.width=m.width+'px';pill.style.transform=after;this.navVisualIndex=index;\n      buttons.forEach((button,i)=>button.style.setProperty('--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));",
    "setStyle(pill,'left',m.left+'px');setStyle(pill,'width',m.width+'px');setStyle(pill,'transform',after);this.navVisualIndex=index;\n      buttons.forEach((button,i)=>setStyle(button,'--lt-nav-weight',String(Math.max(0,1-Math.abs(index-i)))));");
  replace("      document.body.dataset.ltGesture=intent.kind;", "      setData(document.body,'ltGesture',intent.kind);");
  replace("const buttons=this.shell.querySelector('.lt-nav').querySelectorAll('button');g.navMetrics ||= {left:buttons[0].offsetLeft,width:buttons[0].offsetWidth,step:buttons[1].offsetLeft-buttons[0].offsetLeft};",
    "g.navMetrics ||= this.navigationMetrics();");
  replace("    closeDialog(dialog, immediate=false) {",
    `    closeDialog(dialog, immediate=false) {
      // Navigation calls close on already-closed dialogs. Avoid resetting
      // animations, remeasuring nav, and rewriting hidden player styles.
      if(!dialog.open && dialog===this.settings && !this.settingsGestureRunning && !this.settingsBackPreview && !this.choiceDialog?.open)return;
      if(!dialog.open && dialog===this.nowPlaying && !this.playerOpening && !this.playerMotionFrame && this.playerPhase==='closed')return;`);
  // Player open/close used to force clip-path and three transform writes
  // from JavaScript every animation frame. Keep the exact reveal geometry
  // and easing but let the browser animate these properties; synchronize on
  // a touch interruption, resize or dialog close, and retain an rAF fallback.
  replace("    cancelPlayerPresentation(){this.playerMotionToken=(this.playerMotionToken || 0)+1;cancelAnimationFrame(this.playerMotionFrame);this.playerMotionFrame=0;}",
    `    playerMotionTargets(){
      return this.playerRevealTargets ||= [this.nowPlaying.querySelector('.lt-np-layout'),this.$('lt-np-header'),this.nowPlaying.querySelector('.lt-player-wallpaper')];
    }
    currentPlayerReveal(){
      const motion=this.playerPresentation;if(!motion)return this.playerReveal ?? 1;
      const progress=motion.animations[0]?.effect?.getComputedTiming()?.progress ?? 0;
      return motion.start+(motion.target-motion.start)*progress;
    }
    cancelPlayerPresentation(){
      this.playerMotionToken=(this.playerMotionToken || 0)+1;cancelAnimationFrame(this.playerMotionFrame);this.playerMotionFrame=0;
      const motion=this.playerPresentation;if(!motion)return;
      const value=this.currentPlayerReveal();this.playerPresentation=null;
      this.setPlayerReveal(value);for(const animation of motion.animations)animation.cancel();
    }`);
  replace(`      this.nowPlaying.style.clipPath=progress>=.9999 ? '' : \`inset(\${offset}px 0 0 0)\`;
      for(const target of [this.nowPlaying.querySelector('.lt-np-layout'),this.$('lt-np-header'),this.nowPlaying.querySelector('.lt-player-wallpaper')]){
        this.motionAnimations.get(target)?.cancel();target.style.transform=progress>=.9999 ? '' : \`translate3d(0,\${offset}px,0)\`;
      }`,
    `      setStyle(this.nowPlaying,'clip-path',progress>=.9999 ? '' : \`inset(\${offset}px 0 0 0)\`);
      for(const target of this.playerMotionTargets()){
        this.motionAnimations.get(target)?.cancel();setStyle(target,'transform',progress>=.9999 ? '' : \`translate3d(0,\${offset}px,0)\`);
      }`);
  replace("const finish=()=>{if(token!==this.playerMotionToken || this.destroyed)return;this.playerMotionFrame=0;this.setPlayerReveal(target);",
    "const finish=()=>{if(token!==this.playerMotionToken || this.destroyed)return;this.playerMotionFrame=0;const presentation=this.playerPresentation;this.playerPresentation=null;this.setPlayerReveal(target);for(const a of presentation?.animations || [])a.cancel();");
  replace("      const frame=now=>{if(token!==this.playerMotionToken || this.destroyed)return;",
    `      if(!this.prefs.lowMemory && this.nowPlaying.animate && this.playerMotionTargets().every(node=>node?.animate)){
        const animations=[],offset=value=>(1-value)*innerHeight,options={duration,easing:'cubic-bezier(.333333,1,.666667,1)',fill:'both'};
        try{
          for(const node of this.playerMotionTargets())this.motionAnimations.get(node)?.cancel();
          animations.push(this.nowPlaying.animate([{clipPath:\`inset(\${offset(start)}px 0 0 0)\`},{clipPath:\`inset(\${offset(target)}px 0 0 0)\`}],options));
          for(const node of this.playerMotionTargets())animations.push(node.animate([{transform:\`translate3d(0,\${offset(start)}px,0)\`},{transform:\`translate3d(0,\${offset(target)}px,0)\`}],options));
          this.playerPresentation={animations,start,target};
          Promise.all(animations.map(a=>a.finished)).then(finish,()=>{if(token===this.playerMotionToken && !this.destroyed)finish();});return;
        }catch(_){for(const a of animations)a.cancel();}
      }
      const frame=now=>{if(token!==this.playerMotionToken || this.destroyed)return;`);
  replace("startReveal:this.playerReveal ?? 1,", "startReveal:this.currentPlayerReveal(),");
  replace("playerReveal:this.playerReveal ?? 1,", "playerReveal:this.currentPlayerReveal(),");
  replace("!this.playerMotionFrame && this.playerPhase==='closed'", "!this.playerMotionFrame && !this.playerPresentation && this.playerPhase==='closed'");
  replace('this.listen(window, "resize", () => { this.updateLayoutMetrics();', `this.listen(window, "resize", () => { if(this.playerPresentation){const closing=this.playerPhase==='closing';this.cancelPlayerPresentation();this.setPlayerReveal(closing?0:1);this.playerPhase=closing?'closed':'open';if(closing)this.closeDialog(this.nowPlaying);}this.updateLayoutMetrics();`);
  // Do not measure hidden search overlay or read the same footer rect thrice.
  replace("const panel=this.$('lt-search-preview');if(!panel?.isConnected)return;",
    "const panel=this.$('lt-search-preview');if(!panel?.isConnected || panel.hidden)return;");
  replace("panel.style.setProperty('--lt-preview-room',room+'px');panel.dataset.noRoom=String(room<64);",
    "setStyle(panel,'--lt-preview-room',room+'px');setData(panel,'noRoom',String(room<64));");
  replace(`      document.body.style.setProperty("--lt-card-columns",String(Math.min(4,Math.max(1,Math.floor((innerWidth-64)/Math.max(180*this.prefs.uiScale/100,145*this.prefs.textScale/100))))));
      const footer = this.shell.querySelector(".lt-footer");
      if (footer && footer.getBoundingClientRect().height) {
        const size = Math.ceil(footer.getBoundingClientRect().height + Math.max(10, innerHeight - footer.getBoundingClientRect().bottom) + 8);`,
    `      setStyle(document.body,"--lt-card-columns",String(Math.min(4,Math.max(1,Math.floor((innerWidth-64)/Math.max(180*this.prefs.uiScale/100,145*this.prefs.textScale/100))))));
      const footer = this.shell.querySelector(".lt-footer"),rect=footer?.getBoundingClientRect();
      if (rect?.height) {
        const size = Math.ceil(rect.height + Math.max(10, innerHeight - rect.bottom) + 8);`);
  replace('document.body.style.setProperty("--lt-chrome-height", \`\${innerWidth<=650 ? Math.max(52,48*scale+8) : 0}px\`);',
    'setStyle(document.body,"--lt-chrome-height", \`\${innerWidth<=650 ? Math.max(52,48*scale+8) : 0}px\`);');
  replace('document.body.style.setProperty("--lt-caption-width", \`\${132*scale+14}px\`);',
    'setStyle(document.body,"--lt-caption-width", \`\${132*scale+14}px\`);');
  // Limit scope to actual Spotify catalog roots. Other host UI mutation
  // traffic (toasts, internal menus, window chrome) cannot change either list.
  replace(`    queueCatalogRefresh(){
      if(this.catalogRefreshTimer || this.destroyed)return;
      this.catalogRefreshTimer=this.later(()=>{this.catalogRefreshTimer=null;if(!this.enabled || document.hidden || this.nowPlaying.open)return;if(this.pointerHeld){this.queueCatalogRefresh();return;}this.refreshNative();},this.prefs.lowMemory ? 1200 : 150);
    }`,
    `    queueCatalogRefresh(scope=3){
      if(this.destroyed)return;
      this.catalogDirty=(this.catalogDirty||0)|scope;
      if(this.catalogRefreshTimer)return;
      this.catalogRefreshTimer=this.later(()=>{
        this.catalogRefreshTimer=null;
        if(!this.enabled || document.hidden || this.nowPlaying.open)return;
        if(this.pointerHeld || this.activeGesture || this.pageTransitionOverlays){this.queueCatalogRefresh(0);return;}
        const dirty=this.catalogDirty;this.catalogDirty=0;
        if(dirty)this.refreshNative(true,dirty);
      },this.prefs.lowMemory ? 1200 : 150);
    }`);
  replace(`      this.observer = new MutationObserver(records => {
        if (!this.enabled || document.hidden || this.nowPlaying.open || !records.some(record => {
          const node = record.target.nodeType === 1 ? record.target : record.target.parentElement;
          return !node?.closest(OWN+',.Root__now-playing-bar,[data-testid="now-playing-bar"]');
        })) return;
        this.queueCatalogRefresh();
      });
      this.observer.observe(document.querySelector(".Root") || document.body, { childList: true, subtree: true });`,
    `      const mainSelector='.Root__main-view,[data-testid="main-view"],.main-view-container';
      const librarySelector='.Root__nav-bar,.main-yourLibraryX-libraryContainer';
      this.observer = new MutationObserver(records => {
        if(!this.enabled || document.hidden || this.nowPlaying.open)return;
        let scope=0;
        for(const record of records){
          const target=record.target.nodeType===1?record.target:record.target.parentElement;
          if(!target || target.closest(OWN+',.Root__now-playing-bar,[data-testid="now-playing-bar"]'))continue;
          if(this.main?.contains(target))scope|=1;
          if(this.library?.contains(target))scope|=2;
          if(scope===3)break;
          if(record.type==='childList' && scope!==3){
            for(const child of [...record.addedNodes,...record.removedNodes]){
              if(child.nodeType!==1)continue;
              if(!(scope&1) && (child===this.main || child.contains(this.main) || child.matches(mainSelector) || child.querySelector(mainSelector)))scope|=1;
              if(!(scope&2) && (child===this.library || child.contains(this.library) || child.matches(librarySelector) || child.querySelector(librarySelector)))scope|=2;
            }
          }
        }
        if(scope)this.queueCatalogRefresh(scope);
      });
      this.observer.observe(document.querySelector(".Root") || document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['src','href','data-uri','data-track-uri','data-context-uri']});`);
  replace("    refreshNative(scan=true) {", "    refreshNative(scan=true,scope=3) {");
  replace("      if (this.main !== main) {", "      if (this.main !== main) {\n        scope|=1;");
  replace("      if (this.library !== library) {", "      if (this.library !== library) {\n        scope|=2;");
  replace("if(scan && !this.nowPlaying.open){this.nativeScans=(this.nativeScans || 0)+1;this.captureNativeCatalog();}",
    "if(scan && !this.nowPlaying.open){this.nativeScans=(this.nativeScans || 0)+1;this.captureNativeCatalog(scope);}");
  // Scoped capture still performs full snapshots on focus, explicit refresh,
  // native-root replacement and returning from player. No missed queue actions.
  replace("    captureNativeCatalog() {\n      let changed=false;", "    captureNativeCatalog(scope=3) {\n      let homeChanged=false,libraryChanged=false,searchChanged=false;");
  replace("if(!old.image && entry.image){target.set(uri,{...old,image:entry.image});changed=true;}",
    "if(!old.image && entry.image){target.set(uri,{...old,image:entry.image});libraryChanged=true;}");
  replace("if(!old || old.title!==entry.title || old.image!==entry.image || old.section!==entry.section){target.set(uri,entry);changed=true;}",
    "if(!old || old.title!==entry.title || old.subtitle!==entry.subtitle || old.image!==entry.image || old.section!==entry.section){target.set(uri,entry);libraryChanged=true;}");
  replace("      if((this.history.location?.pathname || '/')==='/'){", "      if((scope&1) && (this.history.location?.pathname || '/')==='/'){");
  replace("            changed=true;\n          }\n        }\n      }\n      if(/^\\/search",
    "            homeChanged=true;\n          }\n        }\n      }\n      if((scope&1) && /^\\/search");
  replace("this.recentSearches.push({...entry,at:Date.now()});changed=true;", "this.recentSearches.push({...entry,at:Date.now()});searchChanged=true;");
  replace("if(changed)this.persistRecords('search-items',this.recentSearches);", "if(searchChanged)this.persistRecords('search-items',this.recentSearches);");
  replace("      merge(this.collectNativeEntities(this.library),this.libraryEntities);\n      if(changed){this.catalogVersion++;if(this.browse)this.renderBrowse();}",
    `      if(scope&2)merge(this.collectNativeEntities(this.library),this.libraryEntities);
      if(homeChanged)this.nativeHomeVersion=(this.nativeHomeVersion||0)+1;
      if(libraryChanged)this.nativeLibraryVersion=(this.nativeLibraryVersion||0)+1;
      if(searchChanged)this.recentSearchVersion=(this.recentSearchVersion||0)+1;
      if(homeChanged||libraryChanged||searchChanged){this.catalogVersion++;if(this.browse)this.renderBrowse();}`);
  replace("this.catalogVersion++;this.captureNativeCatalog();this.renderBrowse();", "this.catalogVersion++;this.nativeLibraryVersion=(this.nativeLibraryVersion||0)+1;this.captureNativeCatalog(2);this.renderBrowse();");
  replace("this.persistRecords('search-items',this.recentSearches);this.catalogVersion++;", "this.persistRecords('search-items',this.recentSearches);this.catalogVersion++;this.recentSearchVersion=(this.recentSearchVersion||0)+1;");
  replace("[kind,this.catalogVersion,this.homeRecentVersion,this.welcomeText(),this.prefs.welcomeSubtitle]",
    "[kind,this.nativeHomeVersion,this.nativeHomeShelves.size && !this.personalization.pins.length ? 0 : this.nativeLibraryVersion,this.homeRecentVersion,this.welcomeText(),this.prefs.welcomeSubtitle]");
  replace("[kind,this.catalogVersion,this.libraryQuery,this.libraryFilter,this.libraryBusy,this.libraryHasMore]",
    "[kind,this.nativeLibraryVersion,this.libraryQuery,this.libraryFilter,this.libraryBusy,this.libraryHasMore]");
  replace("[kind,this.catalogVersion]).concat", "[kind,this.recentSearchVersion]).concat");
  replace("      this.queueCatalogRefresh();\n      this.renderBrowse();", "      this.queueCatalogRefresh(1);\n      this.renderBrowse();");
  replace("      this.queueCatalogRefresh();\n    }\n    showLibrary()", "      this.queueCatalogRefresh(1);\n    }\n    showLibrary()");
  // Skip thousands of repeated card metadata selectors on host links that
  // identify the same card. Cache per scan, never across host updates.
  replace("      const found=new Map(); if(!root)return found;", "      const found=new Map(); if(!root)return found;");
  replace("      const selectors='a[href], [data-uri], [data-track-uri], [data-context-uri], [id^=\"listrow-title-spotify:\"]';",
    "      const cardMeta=new WeakMap(),shelfMeta=new WeakMap();\n      const selectors='a[href], [data-uri], [data-track-uri], [data-context-uri], [id^=\"listrow-title-spotify:\"]';");
  replace("const info=candidates.map(uriInfo).find(info=>info && (!trackRow || info.type==='track' || info.type==='episode'));",
    "let info=null;for(const candidate of candidates){const parsed=uriInfo(candidate);if(parsed && (!trackRow || parsed.type==='track' || parsed.type==='episode')){info=parsed;break;}}");
  replace(`        const titleNode=card.querySelector('[data-testid="entityTitle"], [id^="listrow-title-"], [data-testid="internal-track-link"], .main-trackList-rowTitle, .main-cardHeader-text, .main-cardHeader-link, h3, h2, strong');
        const title=cleanText(titleNode?.textContent || element.getAttribute('aria-label') || element.textContent,300).replace(/^Play\\s+/i,'');
        if(!title || title.length>250)continue;
        const images=[...card.querySelectorAll('img')].filter(image=>!image.closest('[data-testid*="equaliz"], [data-testid*="equalis"], [class*="equaliz"], [class*="equalis"], [data-testid="playing-indicator"], [aria-label="Playing"]'));
        const image=images.find(image=>image.matches('.main-cardImage-image, [data-testid="card-image"], [data-testid="cover-art-image"]') && imageURL(image.currentSrc || image.getAttribute('src'))) || images.find(image=>imageURL(image.currentSrc || image.getAttribute('src')));
        const subtitle=cleanText(card.querySelector('.main-cardSubHeader-root, [data-testid="entitySubtitle"], [class*="subtitle"]')?.textContent,300);
        const shelf=card.closest('[data-section-id], [data-section-uri], [data-shelf-id], [data-testid="component-shelf"]') || card.closest('section');
        const section=cleanText(shelf?.querySelector('h2,h3,[role="heading"]')?.textContent || shelf?.getAttribute('aria-label'),100);
        if(omitHomeRecents && (isRecentsTitle(section) || card.closest(NATIVE_RECENTS)))continue;
        const artistLinks=info.type==='track' ? [...card.querySelectorAll('a[href^="/artist/"]')].map(link=>({uri:link.getAttribute('href'),name:link.textContent})) : [];`,
    `        let meta=cardMeta.get(card);
        if(!meta){
          const titleNode=card.querySelector('[data-testid="entityTitle"], [id^="listrow-title-"], [data-testid="internal-track-link"], .main-trackList-rowTitle, .main-cardHeader-text, .main-cardHeader-link, h3, h2, strong');
          const images=[...card.querySelectorAll('img')].filter(image=>!image.closest('[data-testid*="equaliz"], [data-testid*="equalis"], [class*="equaliz"], [class*="equalis"], [data-testid="playing-indicator"], [aria-label="Playing"]'));
          const image=images.find(image=>image.matches('.main-cardImage-image, [data-testid="card-image"], [data-testid="cover-art-image"]') && imageURL(image.currentSrc || image.getAttribute('src'))) || images.find(image=>imageURL(image.currentSrc || image.getAttribute('src')));
          const subtitle=cleanText(card.querySelector('.main-cardSubHeader-root, [data-testid="entitySubtitle"], [class*="subtitle"]')?.textContent,300);
          const shelf=card.closest('[data-section-id], [data-section-uri], [data-shelf-id], [data-testid="component-shelf"]') || card.closest('section');
          let section=shelf && shelfMeta.get(shelf);
          if(section===undefined || section===null){section=cleanText(shelf?.querySelector('h2,h3,[role="heading"]')?.textContent || shelf?.getAttribute('aria-label'),100);if(shelf)shelfMeta.set(shelf,section);}
          meta={titleNode,image,subtitle,shelf,section,omit:omitHomeRecents && (isRecentsTitle(section) || card.closest(NATIVE_RECENTS))};cardMeta.set(card,meta);
        }
        if(meta.omit)continue;
        const {titleNode,image,subtitle,shelf,section}=meta;
        const title=cleanText(titleNode?.textContent || element.getAttribute('aria-label') || element.textContent,300).replace(/^Play\\s+/i,'');
        if(!title || title.length>250)continue;
        const artistLinks=info.type==='track' ? (meta.artistLinks ||= [...card.querySelectorAll('a[href^="/artist/"]')].map(link=>({uri:link.getAttribute('href'),name:link.textContent}))) : [];`);
  // The preview and outgoing page are the only visible layers during a swipe
  // settlement. Mount the full destination after the compositor animation, not
  // on the release frame. State/provider requests still run immediately.
  replace("      if(!kind)return;\n      if(this.pointerHeld)",
    "      if(!kind)return;\n      if(!this.previewMode && this.pageTransitionOverlays?.owned && !this.destroyed){this.pageTransitionOverlays.deferBrowse=true;return;}\n      if(this.pointerHeld)");
  replace("      transition.incoming.remove();transition.outgoing.remove();transition.surface.style.removeProperty('visibility');transition.surface.style.removeProperty('will-change');",
    "      if(transition.deferBrowse && !this.destroyed){this.renderBrowse();if(transition.restoreView && this.viewKey(this.snapshotView())===this.viewKey(transition.restoreView)){const scroll=this.activeScroll();if(scroll)scroll.scrollTop=transition.restoreView.scroll||0;}}\n      transition.incoming.remove();transition.outgoing.remove();transition.surface.style.removeProperty('visibility');transition.surface.style.removeProperty('will-change');");
  replace("    restoreScroll(view){requestAnimationFrame(()=>{if(this.viewKey(this.snapshotView())===this.viewKey(view)){const scroll=this.activeScroll();if(scroll)scroll.scrollTop=view.scroll || 0;}});}",
    "    restoreScroll(view){if(this.pageTransitionOverlays?.owned){this.pageTransitionOverlays.restoreView=view;return;}requestAnimationFrame(()=>{if(!this.destroyed && this.viewKey(this.snapshotView())===this.viewKey(view)){const scroll=this.activeScroll();if(scroll)scroll.scrollTop=view.scroll || 0;}});}");
  // Owned-to-owned swipes retain the existing outgoing DOM as the visible
  // layer. Avoid cloning/reparenting the whole scroll tree on touch release.
  // Native Spotify transitions keep the original clone path (host may unmount).
  replace("      const transition=this.pageTransitionOverlays;if(!transition)return;\n      this.pageTransitionOverlays=null;",
    `      const transition=this.pageTransitionOverlays;if(!transition)return;
      this.pageTransitionOverlays=null;
      if(transition.direct){
        const surface=transition.surface;this.motionAnimations.get(surface)?.cancel();this.motionAnimations.get(transition.incoming)?.cancel();
        surface.style.removeProperty('transform');surface.style.removeProperty('opacity');surface.style.removeProperty('will-change');surface.inert=transition.inert;
        if(!this.destroyed){
          const held=this.pointerHeld;this.pointerHeld=false;try{this.renderBrowse();}finally{this.pointerHeld=held;}
          if(transition.restoreView && this.viewKey(this.snapshotView())===this.viewKey(transition.restoreView)){const scroll=this.activeScroll();if(scroll)scroll.scrollTop=transition.restoreView.scroll||0;}
        }
        transition.incoming.remove();return;
      }`);
  replace("      const preview=this.pagePreview;if(!preview)return false;\n      cancelAnimationFrame(this.gestureFrame);",
    `      const preview=this.pagePreview;if(!preview)return false;
      const destination=preview.view;
      if(preview.surface===this.browse && (destination.library || destination.path==='/' || /^\\/search(?:\\/|$)/.test(destination.path) || this.detailInfo(destination.path)))return this.settleOwnedPageGesture(preview,intent,dx);
      cancelAnimationFrame(this.gestureFrame);`);
  replace("    clearSettingsBackPreview(){",
    `    settleOwnedPageGesture(preview,intent,dx){
      cancelAnimationFrame(this.gestureFrame);this.gestureConsumedUntil=Date.now()+700;this.pointerHeld=false;
      const surface=preview.surface,transition={direct:true,owned:true,incoming:preview.element,outgoing:surface,surface,inert:surface.inert};
      this.pagePreview=null;this.gestureTargets=[];surface.inert=true;
      this.pageTransitionOverlays=transition;this.pageTransitionCommitting=true;
      try{if(intent.kind==='back')this.goBack();else this.switchTab(intent.tab);}finally{this.pageTransitionCommitting=false;}
      const move=clamp(dx,-preview.width,preview.width),outStart=surface.style.transform || 'translateX('+move+'px)';
      const animations=[
        this.playMotion(surface,[{transform:outStart},{transform:'translateX('+(-preview.direction*preview.width)+'px)'}],{motion:'pageSpeed',duration:160}),
        this.playMotion(preview.element,[{transform:preview.element.style.transform},{transform:'translateX(0px)'}],{motion:'pageSpeed',duration:160})
      ].filter(Boolean);
      const finish=()=>{if(this.pageTransitionOverlays===transition)this.finishPageTransition();};
      if(animations.length)Promise.allSettled(animations.map(a=>a.finished)).then(finish);else finish();return true;
    }
    clearSettingsBackPreview(){`);
  // A local page switch does not invalidate the native catalog. Only the
  // actual Spotify route or a relevant observed mutation does.
  replace("    captureNativeCatalog(scope=3) {\n      let homeChanged=false",
    "    captureNativeCatalog(scope=3) {\n      if(scope&1)this.lastCatalogHostPath=this.history.location?.pathname || '/';\n      let homeChanged=false");
  replace("      this.queueCatalogRefresh(1);\n      this.renderBrowse();",
    "      if(this.lastCatalogHostPath!==(this.history.location?.pathname || '/'))this.queueCatalogRefresh(1);\n      this.renderBrowse();");
  replace("      this.queueCatalogRefresh(1);\n    }\n    showLibrary()",
    "      if(this.lastCatalogHostPath!==(this.history.location?.pathname || '/'))this.queueCatalogRefresh(1);\n    }\n    showLibrary()");
  replace("attributeFilter:['src','href','data-uri','data-track-uri','data-context-uri']});",
    "attributeFilter:['src','srcset','href','data-uri','data-track-uri','data-context-uri']});\n      this.listen(document,'load',event=>{const image=event.target;if(!this.enabled || document.hidden || this.nowPlaying.open || image?.tagName!=='IMG')return;const scope=(this.main?.contains(image)?1:0)|(this.library?.contains(image)?2:0);if(scope)this.queueCatalogRefresh(scope);},{capture:true});");
  replace("      if (this.main !== main) {\n        scope|=1;",
    "      const rootsChanged=this.main!==main || this.library!==library;\n      if (this.main !== main) {\n        scope|=1;");
  replace("      this.measureNativeLayout();\n      if (!main",
    "      const measure=!scan || rootsChanged || !this.nativeLayoutPath || !this.browse || this.browse.hidden;\n      if(measure)this.measureNativeLayout();\n      if (!main");
  replace("this.captureNativeCatalog(scope);}\n      this.updateLayoutMetrics();",
    "this.captureNativeCatalog(scope);}\n      if(measure)this.updateLayoutMetrics();");
  // Weak per-library card reuse avoids constructing an identical subtree
  // for each filter keystroke without retaining detached nodes past GC.
  replace("    appendGrid(parent, title, entries, shelfId) {",
    `    makeLibraryCard(entry){
      if(this.prefs.lowMemory || typeof WeakRef!=='function')return this.makeCard(entry);
      this.libraryCardCache ||= new Map();
      const signature=JSON.stringify([entry.type,entry.title,entry.subtitle,entry.image]);
      const cached=this.libraryCardCache.get(entry.uri),card=cached?.ref.deref();
      this.libraryCardCache.delete(entry.uri);
      if(card && cached.signature===signature && !card.querySelector('img[hidden]')){
        this.entities.set(entry.uri,entry);this.libraryCardCache.set(entry.uri,cached);return card;
      }
      const next=this.makeCard(entry);this.libraryCardCache.set(entry.uri,{signature,ref:new WeakRef(next)});
      while(this.libraryCardCache.size>256)this.libraryCardCache.delete(this.libraryCardCache.keys().next().value);
      return next;
    }
    appendGrid(parent, title, entries, shelfId) {`);
  replace("const grid=node('div','lt-card-grid');for(const entry of entries.slice(0,limit))grid.append(this.makeCard(entry));",
    "const grid=node('div','lt-card-grid');for(const entry of entries.slice(0,limit))grid.append(this.libraryOpen && !this.previewMode ? this.makeLibraryCard(entry) : this.makeCard(entry));");
  replace("this.browsePages.clear();this.warmedArtwork?.clear();", "this.browsePages.clear();this.libraryCardCache?.clear();this.warmedArtwork?.clear();");
  // Reuse the already-read Spotify state and queue per lyrics prefetch;
  // preserve the exact next-track, duplicate, revision and fallback behavior.
  replace("    adjacentTrack(method){\n      const state=this.getPlayerState(),queue=this.readQueue(),current=queueTrack(queue?.track)?.uri;",
    "    adjacentTrack(method,state=this.getPlayerState(),queue=this.readQueue()){\n      const current=queueTrack(queue?.track)?.uri;");
  replace("      for(const method of ['next','back']){const entry=this.adjacentTrack(method);",
    "      const state=this.getPlayerState(),queue=this.readQueue();\n      for(const method of ['next','back']){const entry=this.adjacentTrack(method,state,queue);");
  replace("    prefetchNextLyrics(uri=this.lastURI){",
    "    prefetchNextLyrics(uri=this.lastURI,state){");
  replace("      const next=this.adjacentTrack('next');\n      if(next){this.beginLyricPrefetch(next.lyricMeta);return;}\n      const queue=this.readQueue(),state=this.getPlayerState(),current=queueTrack(queue?.track)?.uri;",
    "      state ||= this.getPlayerState();const queue=this.readQueue(),next=this.adjacentTrack('next',state,queue);\n      if(next){this.beginLyricPrefetch(next.lyricMeta);return;}\n      const current=queueTrack(queue?.track)?.uri;");
  replace("      if(uri===this.lastURI)this.prefetchNextLyrics(uri);\n      if(signature===this.lastPlayerSignature){",
    "      if(signature===this.lastPlayerSignature){\n        if(uri===this.lastURI)this.prefetchNextLyrics(uri,data);");
  replace("      this.prefetchNextLyrics(uri);\n      if (\`", "      this.prefetchNextLyrics(uri,data);\n      if (\`");
  // Only the previous/new active lyric lines need a DOM mutation. Timing
  // reset sentinel -2 still clears any active line from the previous paint.
  replace(`      const index=lo-1;if(index===this.lyricIndex)return;this.lyricIndex=index;
      const children=this.$('lt-lyrics-lines').children;
      for(let i=0;i<children.length;i++){children[i].classList.toggle('lt-lyric-active',i===index);if(i===index)children[i].setAttribute('aria-current','true');else children[i].removeAttribute('aria-current');}
      const panel=this.$('lt-lyrics-lines'),active=children[index];`,
    `      const index=lo-1;if(index===this.lyricIndex)return;const previous=this.lyricIndex;this.lyricIndex=index;
      const panel=this.$('lt-lyrics-lines'),children=panel.children,active=children[index];
      const clear=line=>{if(line){line.classList.remove('lt-lyric-active');line.removeAttribute('aria-current');}};
      if(previous===-2)for(const line of panel.querySelectorAll('.lt-lyric-active,[aria-current]'))clear(line);else clear(children[previous]);
      if(active){active.classList.add('lt-lyric-active');active.setAttribute('aria-current','true');}`);
};
