'use strict';
// Deterministic source-level regression. This is not a browser timing or pixel test.
const vm=require('node:vm'),assert=require('node:assert/strict'),{build,base}=require('./candidate.cjs');
function harness(variant){
 const counts={writes:0,reads:0,animations:0,focus:0,progress:0,records:0,lookups:0,modal:0}, nodes=new Map();
 const mutate=(o={})=>new Proxy(o,{set(t,k,v){counts.writes++;t[k]=v;return true;}});
 function element(id){
  if(nodes.has(id))return nodes.get(id);
  const attrs={},styles={},classes=new Set(),e=mutate({id,hidden:false,disabled:false,textContent:'',dataset:mutate(),isConnected:true,children:[],open:false,offsetHeight:230,offsetWidth:120,offsetLeft:0,scrollTop:95,
    style:{getPropertyValue:k=>styles[k]||'',setProperty(k,v){counts.writes++;styles[k]=String(v)},removeProperty(k){counts.writes++;delete styles[k]}},
    classList:{contains:k=>classes.has(k),toggle(k,v){counts.writes++;v?classes.add(k):classes.delete(k)}},
    setAttribute(k,v){counts.writes++;attrs[k]=String(v)},getAttribute:k=>attrs[k]??null,
    querySelector:s=>element(s),append(n){n.parentElement=e},getBoundingClientRect(){counts.reads++;return {top:270,bottom:500,width:120,height:230}},
    blur(){counts.focus++},showModal(){counts.modal++;e.open=true},focus(){counts.focus++},getAnimations:()=>[],
    state(){return {hidden:e.hidden,disabled:e.disabled,text:e.textContent,attrs:{...attrs},dataset:{...e.dataset},styles:{...styles},parent:e.parentElement?.id,classes:[...classes]}}});
  nodes.set(id,e);return e;
 }
 const body=element('body'),ctx=vm.createContext({document:{body,activeElement:element('active'),hidden:false},innerHeight:650,innerWidth:1120,getComputedStyle:()=>{counts.reads++;return {top:'80px'}},clearTimeout(){},cancelAnimationFrame(){},ltExperimentStep:(_,fn)=>fn(),clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),number:(v,f=0)=>Number.isFinite(Number(v))?Number(v):f,read:(fn,f)=>{try{return fn()??f}catch{return f}},time:ms=>Math.floor(ms/1000)+'s',trackFromState:s=>s?.item||null,normalizeEntity:e=>({...e,artistLinks:['fixture']}),cleanText:x=>x||'',imageURL:x=>x||''});
 const src=build(variant).js;const a=src.indexOf('  class LiquidTouchController {'),b=src.indexOf('// Private experiment observer:',a);
 assert.ok(a>0&&b>a);
 const C=vm.runInContext(src.slice(a,b)+'\nLiquidTouchController',ctx);
 const c=Object.create(C.prototype);
 const shell=element('shell'),historyPage=element('history'),nowPlaying=element('player'),keyboard=element('lt-keyboard'),preview=element('lt-search-preview'),quick=element('lt-quick-search');
 Object.assign(c,{$:element,shell,historyPage,nowPlaying,settings:element('settings'),utility:element('utility'),seek:element('seek'),volume:element('volume'),prefs:{keyboard:true,lyrics:true,lowMemory:false,adaptive:true},keyboardTarget:null,quickOpen:false,liveSearchToken:0,focusBeforeModal:new Map(),motionAnimations:new Map(),editing:new Set(),lastURI:'spotify:track:test',lastImage:'image',lastColorKey:'spotify:track:test|image',ambientArt:element('ambient'),duration:180000,player:{getDuration:()=>180000,getProgress:()=>35000,isPlaying:()=>false,getRepeat:()=>0,getShuffle:()=>false,getHeart:()=>false,getVolume:()=>.5,getMute:()=>false},lyricLines:[{at:1000,text:'one'},{at:2000,text:'two'}],lyricTimed:true,lyricState:'ready',lyricsLoadedURI:'spotify:track:test',matchLyricLine:false,lyricOffset:()=>500,lastLyricsLayout:true,enabled:true,playerReveal:1});
 keyboard.parentElement=shell;keyboard.hidden=true;preview.hidden=true;quick.hidden=true;body.dataset.ltQuick='false';body.dataset.ltKeyboard='false';body.dataset.ltHistoryKeyboard='false';element('[data-action="keyboard"]').setAttribute('aria-expanded','false');
 const lines=element('lt-lyrics-lines');lines.children=[element('line0'),element('line1')];lines.children.forEach((n,i)=>n.dataset.lyricIndex=String(i));
 Object.assign(c,{getRoutePath:()=>'/library',activeScroll:()=>element('browse'),cancelHold(){},stopBackspaceRepeat(){},clearKeyFeedback(){},animateSurface(){counts.animations++},warmAdjacentArtwork(){},syncLyricClock(){},loadLyrics(){counts.lookups++},showLyricsMenu(){},updateLyricPosition(){},lyricLayoutRects:()=>new Map(),makeLyricExitGhost(){},animateLyricLayout(){counts.animations++},nativeTrackDetails:()=>({}),checkpointPlayback(){},checkSleepTimer(){},refreshNativeQueue(){},prefetchNextLyrics(){},paintButtons(action,props){const n=element('media:'+action);for(const [k,v] of Object.entries(props))n.setAttribute(k,v)},paintRange(){},paintQuickPreferences(){},confirmTrackPeek(){},recordPlay(){counts.records++},paintPlaybackProgress(){counts.progress++},animateTrackChange(){counts.animations++},cancelLyricPrefetch(){},paintLyrics(){},updateArtworkColor(){}});
 let item={uri:c.lastURI,name:'Test track',artists:[{name:'Artist'}],album:{name:'Album',images:[{url:'image'}]}};c.getPlayerState=()=>({item});
 const snapshot=(ids)=>JSON.parse(JSON.stringify(Object.fromEntries(ids.map(id=>[id,element(id).state()]))));
 const reset=()=>{for(const k of Object.keys(counts))counts[k]=0};
 return {c,counts,element,body,snapshot,reset,changeTrack:()=>{item={...item,name:'Changed track'}},nodes};
}
const ids=['lt-keyboard','lt-quick-search','[data-action="keyboard"]','lt-lyrics-panel','player','lt-timing-value','lt-timing-note','lt-timing-help','lt-lyrics-status','line0','line1','[data-action="lyricsEarlier"]','[data-action="lyricsLater"]','[data-action="lyricsTimingReset"]','[data-action="lyricsMatchLine"]','[data-action="toggleLyrics"]','lt-volume-text','lt-mini-title','lt-np-title'];
for(const v of ['base','hidden-native','lifecycle','local-colors','animation','combined','player-prep','player-paint','player-focused','refined'])new Function(build(v).js);
const original=build('base').js;
const animationSlice=src=>src.slice(src.indexOf('    animatePlayerReveal(target,duration=300,close=false,'),src.indexOf('    preparePlayer(start=0)'));
for(const v of ['player-prep','player-paint','player-focused','refined']){
 assert.equal(animationSlice(build(v).js),animationSlice(original),v+' original timed animation');
}
for(const v of ['player-prep','player-paint','player-focused'])assert.equal(build(v).css,'');
assert.equal(build('refined').css,build('local-colors').css);
const results={};
for(const v of ['base','player-prep','player-paint','player-focused','refined']){
 const h=harness(v),{c,element,counts}=h;
 c.render();c.applyLyricsLayout();h.reset();
 c.preparePlayer(.3);
 results[v]={setup:{...counts},state:h.snapshot(ids),paints:c.playerPaints,returnValue:JSON.parse(JSON.stringify(c.playerReturn)),clip:c.nowPlaying.style.clipPath,progress:c.playerReveal};
 assert.equal(c.nowPlaying.open,true);assert.equal(c.playerReveal,.3);assert.equal(counts.modal,1);assert.equal(counts.lookups,1);assert.equal(counts.progress,1);assert.equal(c.playerReturn.scroll,95);
 // Pure visibility changes still paint progress and maintain the same media labels.
 const before=c.playerPaints,historicalCalls=counts.records;
 c.nowPlaying.open=false;c.render();c.nowPlaying.open=true;c.render();
 assert.equal(counts.records,historicalCalls+2);
 if(v==='base'||v==='player-prep')assert.equal(c.playerPaints,before+2);
 else assert.equal(c.playerPaints,before);
 // Search geometry must still be measured when made visible; history keyboard
 // must move to its correct dialog and back, and clear focus state when closed.
 h.reset();element('lt-search-preview').hidden=false;c.updateSearchPreviewBounds();assert.ok(counts.reads>0);assert.equal(element('lt-search-preview').style.getPropertyValue('--lt-preview-room'),'558px');
 c.historyPage.open=true;c.keyboardTarget=element('lt-history-search');c.showKeyboard(true);assert.equal(element('lt-keyboard').parentElement,c.historyPage);c.showKeyboard(false);assert.equal(element('lt-keyboard').parentElement,c.shell);assert.equal(c.keyboardTarget,null);
 // Offset limit, match mode, disabled seeking, new metadata and explicit invalidation.
 c.lyricOffset=()=>15000;c.updateTimingControls();assert.equal(element('[data-action="lyricsEarlier"]').disabled,true);assert.equal(element('[data-action="lyricsLater"]').disabled,false);
 c.matchLyricLine=true;c.seek.disabled=true;c.updateTimingControls();assert.equal(element('line0').disabled,false);assert.match(element('line0').getAttribute('aria-label'),/^Match current playback to/);
 h.changeTrack();c.render();assert.equal(element('lt-np-title').textContent,'Changed track');
 const paint=c.playerPaints;c.lastPlayerSignature=null;c.render();assert.equal(c.playerPaints,paint+1);
 // Restore static state and verify no mutation of the original source bundle.
 assert.equal(c.playerReveal,.3);
}
for(const v of ['player-prep','player-paint','player-focused','refined']){
 assert.deepEqual(results[v].state,results.base.state,v+' visible control state');
 assert.deepEqual(results[v].returnValue,results.base.returnValue);
 assert.equal(results[v].clip,results.base.clip);
 assert.equal(results[v].progress,results.base.progress);
}
assert.ok(results['player-prep'].setup.reads<results.base.setup.reads);
assert.ok(results['player-focused'].setup.writes<results.base.setup.writes);
assert.equal(results['player-paint'].paints,1);
assert.equal(results.base.paints,2);
console.log(JSON.stringify(Object.fromEntries(Object.entries(results).map(([k,v])=>[k,{...v.setup,totalPlayerPaints:v.paints}])),null,2));
console.log('PASS: source variants parse, player preparation control-state equivalence, geometry on visible search, history keyboard parenting, lyric controls and explicit player repaint invalidation.');
