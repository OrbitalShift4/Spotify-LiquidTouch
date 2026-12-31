'use strict';
// Compare exact R1 and candidate in identical offline Spotify host fixtures.
// Simulated Chromium only, not a measurement of Spotify's native/audio processes.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'..'),root=path.resolve(here,'../..');
const zip=path.join(root,'release-packages/LiquidTouch-v1.9.6.zip');
const html=cp.execFileSync('unzip',['-p',zip,'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>'));
const base=JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.4-r1.json')));
const candidate=JSON.parse(fs.readFileSync(path.join(here,'dist/LiquidTouch-Hybrid-Experimental.json')));
const metrics=['renderBrowse','drawPagePreview','previewView','settlePageGesture','render','refreshNative','captureNativeCatalog','collectNativeEntities','updateLayoutMetrics','placeNavigation','makeCard','applyEntityArtwork','setPlayerReveal','updateLyricPosition','paintHistory','renderHistory'];
function documentFor(bundle) {
 let js=bundle.javascript;
 const inject=`const proto=LiquidTouchController.prototype;
 window.__ltPerf={};window.__ltController=null;
 for(const name of ${JSON.stringify(metrics)}){
   const fn=proto[name];if(typeof fn!=='function')continue;
   proto[name]=function(...args){window.__ltController=this;const start=performance.now();try{return fn.apply(this,args);}finally{const t=performance.now()-start;const r=window.__ltPerf[name]||={count:0,total:0,max:0};r.count++;r.total+=t;r.max=Math.max(r.max,t);}}
 }
 `;
 js=js.replace('  let cancelled = false, booting = false, startupTimer, statusNode, controller;',inject+'\n  let cancelled = false, booting = false, startupTimer, statusNode, controller;');
 // CSS + standalone runtime: avoid timing unrelated loader work.
 return prefix+'<style id="lt-runtime-style">'+bundle.css+'</style><script>'+js+'</script></body></html>';
}
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(documentFor(req.url.includes('candidate')?candidate:base));});
const q=(a,p)=>{const sorted=a.slice().sort((x,y)=>x-y);return sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]||0;};
async function scenario(browser,url,which,{slow=4,noise=true}={}){
 const ctx=await browser.newContext({viewport:{width:1024,height:600},deviceScaleFactor:1,locale:'en-US',timezoneId:'Asia/Dubai',hasTouch:true});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,lyricsFallback:false,lyricsTextFallback:false,textScale:130,uiScale:120,lowMemory:false,reduceMotion:false})));
 await page.goto(url+'/'+which);await page.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted');
 const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:slow});
 await page.waitForTimeout(400);
 const state=()=>page.evaluate(()=>LiquidTouch.diagnostics());
 const tab=async(name)=>{
   // Dispatch trusted pointer through mouse click, wait for root route and animation.
   await page.locator('.lt-nav [data-action='+name+']').click({force:true});
   await page.waitForFunction(n=>document.body.dataset.ltPage===n,name);
   await page.waitForTimeout(190);
 };
 // initial stable visual snapshots. Pause fixture track to make comparisons deterministic.
 await page.evaluate(()=>{if(Spicetify.Player.isPlaying())Spicetify.Player.togglePlay();});
 const display=async label=>{await page.waitForTimeout(340);await page.waitForFunction(()=>!document.body.dataset.ltFastMotion);await page.screenshot({path:path.join(here,'dist',which+'-'+label+'.png'),animations:'disabled'});};
 await display('home');await tab('library');await display('library');await tab('search');await display('search');await tab('home');
 // Warm caches, then simulate native catalog activity; the noise nodes do not
 // represent catalog changes, and are outside the known catalog roots.
 await page.evaluate(()=>{
   const root=document.querySelector('.Root'),noise=document.createElement('div');noise.id='lt-perf-host-noise';noise.hidden=true;root.append(noise);
   window.__ltPerf={};window.__frameDeltas=[];let prev=performance.now();window.__perfRecording=true;
   const tick=now=>{if(!window.__perfRecording)return;__frameDeltas.push(now-prev);prev=now;requestAnimationFrame(tick);};requestAnimationFrame(tick);
 });
 if(noise)await page.evaluate(()=>window.__noise=setInterval(()=>{const n=document.querySelector('#lt-perf-host-noise');if(n)n.replaceChildren(document.createElement('span'));},40));
 const perf=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 await cdp.send('HeapProfiler.collectGarbage');const memoryBefore=await cdp.send('Memory.getDOMCounters');const before=await perf();
 const start=Date.now();await page.waitForTimeout(1800);
 const idle=await page.evaluate(()=>({methods:__ltPerf,frames:__frameDeltas.slice(),diagnostics:LiquidTouch.diagnostics()}));
 const idleEnd=await perf();await page.evaluate(()=>{clearInterval(window.__noise);window.__ltPerf={};window.__frameDeltas.length=0;});
 // Direct touchscreen drags: Home -> Search -> Library -> Search -> Home.
 async function swipe(from,to,expected){
   const y=305,send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
   await send('touchStart',from);
   for(let i=1;i<=12;i++){await send('touchMove',from+(to-from)*i/12);await page.waitForTimeout(11);}
   await send('touchEnd',to);await page.waitForFunction(n=>document.body.dataset.ltPage===n,expected);
   await page.waitForTimeout(190);
 }
 for(let loop=0;loop<2;loop++){
   await swipe(790,250,'search');await swipe(790,250,'library');await swipe(250,790,'search');await swipe(250,790,'home');
 }
 const swipeEnd=await perf();
 const result=await page.evaluate(()=>{const result={methods:__ltPerf,frames:__frameDeltas.slice(),diagnostics:LiquidTouch.diagnostics()};window.__ltPerf={};window.__frameDeltas.length=0;return result;});
 // Isolate repeated Now Playing transitions separately from page swiping,
 // with screenshot readback outside the timed window.
 for(let i=0;i<3;i++){
   await page.locator('#lt-mini-open').click({force:true});await page.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');
   await page.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await page.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);
   await page.waitForTimeout(190);
 }
 const playerEnd=await perf();
 const player=await page.evaluate(()=>{window.__perfRecording=false;return {methods:__ltPerf,frames:__frameDeltas.slice(),diagnostics:LiquidTouch.diagnostics()};});
 await page.locator('#lt-mini-open').click({force:true});await page.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await display('player');
 await cdp.send('HeapProfiler.collectGarbage');const memoryAfter=await cdp.send('Memory.getDOMCounters'),heapAfter=await perf();
 const diff=(a,b)=>Object.fromEntries(['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount','JSHeapUsedSize','Nodes'].filter(k=>k in a&&k in b).map(k=>[k,b[k]-a[k]]));
 assert.deepEqual(errors,[]);const memoryDiagnostics=await page.evaluate(()=>LiquidTouch.diagnostics().memoryCaches);await ctx.close();
 const summarize=frames=>({count:frames.length,p50:q(frames,.5),p95:q(frames,.95),max:q(frames,1),over33:frames.filter(v=>v>33.5).length});
 return {which,slow,idle:{...idle,frames:summarize(idle.frames),cdp:diff(before,idleEnd)},swipes:{...result,frames:summarize(result.frames),cdp:diff(idleEnd,swipeEnd)},player:{...player,frames:summarize(player.frames),cdp:diff(swipeEnd,playerEnd)},memory:{before:memoryBefore,after:memoryAfter,heapAfter:heapAfter.JSHeapUsedSize,diagnostics:memoryDiagnostics},wallMs:Date.now()-start};
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const results=[];
  for(const which of (process.env.LT_BASE_ONLY?['base']:['base','candidate'])){
   const result=await scenario(browser,url,which);results.push(result);
   console.log(which,JSON.stringify({idle:result.idle.cdp,idleMethods:result.idle.methods,swipe:result.swipes.cdp,frames:result.swipes.frames,swipeMethods:result.swipes.methods,player:result.player.cdp,playerFrames:result.player.frames,playerMethods:result.player.methods}));
  }
  fs.writeFileSync(path.join(here,process.env.LT_BASE_ONLY?'performance-baseline.json':'performance-r2-comparison.json'),JSON.stringify(results,null,2)+'\n');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
