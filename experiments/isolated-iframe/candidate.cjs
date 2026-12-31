'use strict';
const fs=require('fs'),path=require('path'),{build:instrument,base}=require('../actual-renderer/candidate.cjs');
const surface=fs.readFileSync(path.join(__dirname,'surface.js'),'utf8');
function once(s,a,b){if(s.split(a).length!==2)throw Error('R4 source anchor: '+a.slice(0,130));return s.replace(a,b);}
function build(v='iframe',{probe=true}={}){
 let js=probe?instrument(v==='iframe-refined'?'refined':'base').js:base.javascript,css=base.css;
 if(v==='base')return {js,css};
 if(!['iframe','iframe-refined'].includes(v)||v==='iframe-refined'&&!probe)throw Error('unknown or research-only variant');
 if(v==='iframe-refined')css+=instrument('refined').css;
 const patch=(a,b)=>{js=once(js,a,b)};
 patch('  const VERSION = "2.0.0-alpha.3";','  '+surface.replace('__LT_FRAME_CSS__',JSON.stringify(css))+'\n  const VERSION = "2.0.0-alpha.3";');
 // Explicit host-side operations; all remaining DOM operations are owned UI.
 for(const str of [
  'observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:',
  "const root=document.querySelector('.Root__main-view, .main-view-container, [data-testid=\"main-view\"], #main-view')",
  'modals = [...document.querySelectorAll(NATIVE_MODAL)]',
  'this.nativeModalObserver.observe(document.body,',
  'const main = document.querySelector(".Root__main-view")',
  'const library = document.querySelector(".Root__nav-bar")',
  'this.observer.observe(document.querySelector(".Root") || document.body,',
  "const known = document.querySelector('.Titlebar,",
  "const region = document.querySelector('.Root__now-playing-bar,",
  'nativeMain: Boolean(document.querySelector(".Root__main-view,',
  'const main = document.querySelector(".Root__main-view,'
 ])patch(str,str.replaceAll('document.','ltHostDocument.'));
 // Parent window remains the owner of profile, updater, Spotify API and IPC.
 // Only event listening is document-aware; node listeners are never duplicated.
 patch('      node.addEventListener(type, fn, { ...options, signal: this.abort.signal });','      ltListen(this,node,type,fn,options);');
 patch('    mount() {\n      this.shell','    mount() {\n      ltFrameInit(this);\n      this.shell');
 // Start on native document; move complete existing nodes at a real owned-page
 // boundary. Skip speculative renders (they temporarily change body state).
 if(v==='iframe-refined')patch('      if(!this.previewMode && document.body.dataset.ltCustomPage!==kind)document.body.dataset.ltCustomPage=kind;','      if(!this.previewMode)ltSyncSurface(this,kind);\n      if(!this.previewMode && document.body.dataset.ltCustomPage!==kind)document.body.dataset.ltCustomPage=kind;');
 else patch('      document.body.dataset.ltCustomPage=kind;\n      this.browse.hidden=!kind;','      if(!this.previewMode)ltSyncSurface(this,kind);\n      document.body.dataset.ltCustomPage=kind;\n      this.browse.hidden=!kind;');
 patch("transition.surface.style.removeProperty('will-change');","transition.surface.style.removeProperty('will-change');if(this.ltPendingSurface===true&&!this.pageTransitionCommitting)ltSyncSurface(this);");
 patch("      this.choiceDialog.close();\n      trigger?.setAttribute","      this.choiceDialog.close();\n      if(this.ltPendingSurface!==null&&this.ltPendingSurface!==undefined)ltSyncSurface(this);\n      trigger?.setAttribute");
 // R4 takes the native modal down the same original path: close owned sheets,
 // restore the parent surface before focusing the native dialog.
 patch('          if (!candidate.contains(document.activeElement)) {','          ltSwitchSurface(this,false);\n          if (!candidate.contains(ltHostDocument.activeElement)) {');
 patch('          const previous = this.focusBeforeNativeModal;\n          this.focusBeforeNativeModal = null;','          const previous = this.focusBeforeNativeModal;\n          this.focusBeforeNativeModal = null;ltSyncSurface(this);');
 patch('      this.rescue.hidden = enabled;\n      if (enabled)','      this.rescue.hidden = enabled;\n      if(!enabled)ltSwitchSurface(this,false);\n      if (enabled)');
 patch('        this.chromeMode = "custom";\n      } catch','        this.chromeMode = "custom";ltSyncSurface(this);\n      } catch');
 patch('        this.chromeMode = "native";\n        document.body.dataset.ltWindow','        this.chromeMode = "native";ltSyncSurface(this);\n        document.body.dataset.ltWindow');
 // Native fallback requested while a custom modal is open is deferred until
 // the last original native dialog closes, preserving its focus stack.
 patch('      const before = this.focusBeforeModal.get(dialog);','      if(this.ltPendingSurface!==null&&this.ltPendingSurface!==undefined)ltSyncSurface(this);\n      const before = this.focusBeforeModal.get(dialog);');
 js=js.replaceAll('document.fullscreenElement','ltHostDocument.fullscreenElement');
 patch('      document.body.classList.remove("lt-active");\n      for (const key of Object.keys(document.body.dataset))','      ltDisposeSurface(this);\n      document.body.classList.remove("lt-active");\n      for (const key of Object.keys(document.body.dataset))');
 // Include a non-sensitive mode flag for internal verification.
 patch('return { version: VERSION, diagnosticCapture:','return { version: VERSION, isolatedDocument:document===this.ltFrameDoc, surfaceSwitches:this.ltSurfaceSwitches||0, diagnosticCapture:');
 return {js,css};
}
module.exports={build,base};
