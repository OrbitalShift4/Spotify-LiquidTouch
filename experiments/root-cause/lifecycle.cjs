'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),{chromium}=require('playwright');
const here=__dirname,root=path.resolve(here,'../..'),bundle=JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json')));
const html=cp.execFileSync('unzip',['-p',path.join(root,'release-packages/LiquidTouch-v1.9.6.zip'),'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>'));
const {optimize}=require('./candidate.cjs');
function instrument(js){return js.replace('  let cancelled = false, booting = false, startupTimer, statusNode, controller;',`
const original=LiquidTouchController.prototype.render;
LiquidTouchController.prototype.render=function(...args){window.__controller=this;return original.apply(this,args);};
let cancelled = false, booting = false, startupTimer, statusNode, controller;`);}
const server=http.createServer((req,res)=>{const mode=new URL(req.url,'http://localhost').searchParams.get('mode');const {js,css}=optimize(bundle.javascript,bundle.css,mode);res.setHeader('Content-Type','text/html; charset=utf-8');res.end(prefix+'<style>'+css+'</style><script>'+instrument(js)+'</script></body></html>');});
const out=path.join(here,'results');fs.mkdirSync(out,{recursive:true});
async function probe(browser,url,mode,scale,run){
 const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
 await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,lyricsFallback:false,lyricsTextFallback:false,textScale:130,uiScale:120,lowMemory:false,reduceMotion:false,adaptive:true})));
 await p.goto(url+'?mode='+mode);await p.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted');
 await p.evaluate(()=>{if(Spicetify.Player.isPlaying())Spicetify.Player.togglePlay();});
 // Synthetic non-musical visual material, deliberately high contrast.
 await p.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=c.height=768;const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,768,768);grad.addColorStop(0,'#fcc213');grad.addColorStop(.35,'#0059dc');grad.addColorStop(.75,'#e02c7b');grad.addColorStop(1,'#132941');g.fillStyle=grad;g.fillRect(0,0,768,768);
  for(let i=0;i<18;i++){g.fillStyle=['#feffe0','#050815','#0ee2ba','#fa713c'][i%4];g.fillRect((i*97)%768,(i*173)%768,60+i*3,80+i*2);}
  const uri=c.toDataURL();const a=__controller.ambientArt,b=document.querySelector('#lt-player-background');for(const n of [a,b]){n.src=uri;n.hidden=false;await n.decode();}
 });
 // All diagnostic removals are page-local and never shipped.
 const ablations={
  'no-backdrop':'*,*::before,*::after,*::backdrop{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
  'no-art-filter':'.lt-atmosphere img,.lt-player-wallpaper img{filter:none!important}',
  'no-preview-paint':'.lt-page-preview{visibility:hidden!important}',
  'no-player-clip':'#lt-now-playing{clip-path:none!important}',
  'no-shadows':'*,*::before,*::after{box-shadow:none!important;text-shadow:none!important}'
 };
 if(ablations[mode])await p.addStyleTag({content:ablations[mode]});
 await p.evaluate(mode=>{
  const c=__controller;
  if(mode==='no-clock')clearInterval(c.interval);
  if(mode==='no-nav')c.placeNavigation=()=>{};
  window.__calls={};
  for(const name of ['drawPagePreview','previewView','placeNavigation','setPlayerReveal','renderBrowse','render','settlePageGesture','preparePlayer','paintPlaybackProgress']){
    const fn=c[name];c[name]=function(...args){const t=performance.now();try{return fn.apply(this,args)}finally{const a=__calls[name]||={calls:0,ms:0};a.calls++;a.ms+=performance.now()-t;}};
  }
 },mode);
 await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');
 if(mode==='candidate-cache-lifecycle')await p.waitForFunction(()=>__controller.playerArtworkCache?.canvas);
 const shot=async(n)=>{if(mode!=='base'&&!mode.startsWith('candidate'))return;await p.waitForTimeout(130);await p.screenshot({path:path.join(out,`${mode}-${scale}-${run}-${n}.png`),animations:'disabled'});};
 await shot('player');
 await p.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);
 await shot('home');await p.locator('.lt-nav [data-action=library]').click({force:true});await p.waitForFunction(()=>document.body.dataset.ltPage==='library');await shot('library');
 const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:2});await cdp.send('HeapProfiler.collectGarbage');
 const caps=await p.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2'),dbg=gl?.getExtension('WEBGL_debug_renderer_info');return dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null});
 const traces=[];if(process.env.LT_TRACE==='1'){cdp.on('Tracing.dataCollected',e=>traces.push(...e.value));await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline,cc,benchmark',options:'record-as-much-as-possible'});}
 const perf=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 const sample=()=>p.evaluate(()=>{window.__d=[];const token=window.__token=(window.__token||0)+1;window.__running=true;let last=performance.now();const tick=now=>{if(!window.__running||token!==window.__token)return;__d.push(now-last);last=now;requestAnimationFrame(tick);};requestAnimationFrame(tick);});
 const finish=async(before,started)=>{const after=await perf(),d=await p.evaluate(()=>{window.__running=false;return __d;});d.sort((a,b)=>a-b);return {elapsed:performance.now()-started,taskMs:1000*(after.TaskDuration-before.TaskDuration),scriptMs:1000*(after.ScriptDuration-before.ScriptDuration),styleMs:1000*(after.RecalcStyleDuration-before.RecalcStyleDuration),layoutMs:1000*(after.LayoutDuration-before.LayoutDuration),p95:d[Math.floor(d.length*.95)],max:d.at(-1),frames:d.length};};
 // Preserve original touch drag and live incoming preview for the whole gesture.
 await sample();const before=await perf(),start=performance.now();const send=(type,x,y=300)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1}]});
 await send('touchStart',240);for(let i=0;i<24;i++){await send('touchMove',320+210*(.5-.5*Math.cos(i/23*Math.PI*4)));await p.waitForTimeout(10);}
 const drag=await finish(before,start);const previews=await p.locator('.lt-page-preview').count();assert.equal(previews,1);await shot('held-swipe');await send('touchCancel',0);await p.waitForTimeout(380);
 // Swipe settlement, actual incoming/outgoing view also preserved.
 await sample();const s0=await perf(),s1=performance.now();
 for(const [from,to,dest] of [[240,790,'search'],[790,240,'library']]){
   await send('touchStart',from);for(let i=1;i<=8;i++){await send('touchMove',from+(to-from)*i/8);await p.waitForTimeout(11);}await send('touchEnd',to);await p.waitForFunction(n=>document.body.dataset.ltPage===n,dest);await p.waitForTimeout(190);
 }
 const swipes=await finish(s0,s1);
 await sample();const p0=await perf(),p1=performance.now();
 for(let i=0;i<2;i++){await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await p.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);await p.waitForTimeout(180);}
 const player=await finish(p0,p1);
 // Verify original vertical dynamic expansion at half reveal and cleanup.
 await sample();const v0=await perf(),v1=performance.now();const mini=await p.locator('#lt-mini-open').boundingBox(),x=mini.x+mini.width/2,y=mini.y+mini.height/2;
 await send('touchStart',x,y);for(let i=1;i<=16;i++){await send('touchMove',x,y-i*12.5);await p.waitForTimeout(10);}
 const reveal=await p.evaluate(()=>({open:__controller.nowPlaying.open,progress:__controller.playerReveal,clip:__controller.nowPlaying.style.clipPath}));assert.ok(reveal.open&&reveal.progress>0&&reveal.progress<1&&reveal.clip);const vertical=await finish(v0,v1);await shot('held-player');await send('touchCancel',0);await p.waitForTimeout(380);
 await cdp.send('HeapProfiler.collectGarbage');const calls=await p.evaluate(()=>__calls);const counts=await cdp.send('Memory.getDOMCounters'),memory=(await perf()).JSHeapUsedSize;
 let trace=null;if(process.env.LT_TRACE==='1'){const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));await cdp.send('Tracing.end');await done;trace={};for(const e of traces){if(e.ph!=='X'||!['Layout','UpdateLayoutTree','Paint','RasterTask','PrePaint','Layerize','Commit','DrawFrame','CompositeLayers','FunctionCall','EvaluateScript','EventDispatch','FireAnimationFrame'].includes(e.name))continue;const a=trace[e.name]||={calls:0,ms:0};a.calls++;a.ms+=(e.dur||0)/1000;}fs.writeFileSync(path.join(out,`trace-${mode}-${run}.json`),JSON.stringify(trace,null,2));}
 let lifecycle=null;
 if(mode==='candidate-cache-lifecycle'){
  // Reopen and verify exact deterministic mid-gesture geometry before exercising lifecycle.
  await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await p.waitForFunction(()=>__controller.playerArtworkCache?.canvas);
  lifecycle=await p.evaluate(async()=>{const c=__controller,cache=c.playerArtworkCache,old=cache.canvas,img=cache.img;
    const a=document.createElement('canvas');a.width=a.height=64;const g=a.getContext('2d');g.fillStyle='#ab4020';g.fillRect(0,0,64,64);img.src=a.toDataURL();await img.decode();
    await new Promise(r=>setTimeout(r,700));
    return {artChanged:cache.canvas!==old&&cache.key===img.currentSrc,originalReleased:old.width===0,oneCanvas:document.querySelectorAll('[data-lt-native-artwork-cache]').length===1,build:cache.lastBuild};
  });
  assert.ok(lifecycle.artChanged&&lifecycle.originalReleased&&lifecycle.oneCanvas);
  await p.setViewportSize({width:900,height:550});
  await p.waitForFunction(()=>__controller.playerArtworkCache?.canvas?.width===900);
  lifecycle.resize=await p.evaluate(()=>__controller.playerArtworkCache.lastBuild);
  await p.evaluate(()=>{document.body.dataset.ltLowMemory='true';});
  await p.waitForFunction(()=>!__controller.playerArtworkCache.canvas&&!document.querySelector('#lt-player-background').dataset.ltCachedArtwork);
  lifecycle.lowMemoryFallback=true;
  await p.evaluate(()=>{const c=__controller;c.playerArtworkCache.destroy();});
  lifecycle.destroyed=await p.evaluate(()=>!document.querySelector('[data-lt-native-artwork-cache]')&&!document.querySelector('#lt-player-background').dataset.ltCachedArtwork);
  assert.ok(lifecycle.destroyed);
 }
 assert.deepEqual(errors,[]);await ctx.close();
 return{mode,scale,run,caps,previews,reveal,drag,swipes,player,vertical,calls,trace,lifecycle,counts,jsHeap:memory};
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM || undefined,args:['--no-sandbox']});
 const plan=process.env.LT_PLAN?JSON.parse(process.env.LT_PLAN):['base','no-backdrop','no-art-filter','no-preview-paint','no-player-clip','no-nav','no-clock','no-shadows','base'].map((m,i)=>[m,1,i]);
 const results=[];
 try{for(const [mode,scale,n] of plan){const r=await probe(browser,url,mode,scale,n);results.push(r);console.log(JSON.stringify(r));fs.writeFileSync(path.join(out,process.env.LT_RESULT_NAME || 'lifecycle.json'),JSON.stringify(results,null,2));}}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
