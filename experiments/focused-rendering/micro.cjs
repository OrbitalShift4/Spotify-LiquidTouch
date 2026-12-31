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
 // Direct controlled microbench: equal frame count, identical geometry, no
 // new artwork/catalog work, no CDP touch roundtrip inside the sample.
 const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:2});
 const traces=[];cdp.on('Tracing.dataCollected',e=>traces.push(...e.value));
 const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 const shots=async(name)=>{await p.waitForTimeout(70);await p.screenshot({path:path.join(out,`${mode}-${run}-${name}.png`),animations:'disabled'});};
 const steps=72;
 const sample=async(kind)=>{
  const before=await metrics(),start=performance.now();
  const frames=await p.evaluate(async({kind,steps})=>{
   const c=__controller,nav=c.shell.querySelector('.lt-nav'),buttons=[...nav.querySelectorAll('button')];
   const m={left:buttons[0].offsetLeft,width:buttons[0].offsetWidth,step:buttons[1].offsetLeft-buttons[0].offsetLeft};
   const ds=[];let last=performance.now();performance.mark('lt-start-'+kind);
   for(let i=0;i<steps;i++){await new Promise(r=>requestAnimationFrame(t=>{ds.push(t-last);last=t;const v=(1-Math.cos(i/(steps-1)*Math.PI*4))/2;if(kind==='nav')c.placeNavigation(v,false,m);else c.setPlayerReveal(.2+.8*v);r();}));}
   await new Promise(r=>requestAnimationFrame(r));performance.mark('lt-end-'+kind);return ds;
  },{kind,steps});
  const after=await metrics();frames.sort((a,b)=>a-b);
  return {taskMs:(after.TaskDuration-before.TaskDuration)*1000,styleMs:(after.RecalcStyleDuration-before.RecalcStyleDuration)*1000,layoutMs:(after.LayoutDuration-before.LayoutDuration)*1000,elapsed:performance.now()-start,p95:frames[Math.floor(frames.length*.95)],max:frames.at(-1),frames:frames.length};
 };
 // Static fractional color parity (same precise index rather than last touch).
 for(const index of [0,.25,.5,.75,1,1.25,1.5,1.75,2]){
  await p.evaluate(n=>__controller.placeNavigation(n,false),index);await shots('nav-'+index);
 }
 await p.evaluate(()=>__controller.placeNavigation(0,false));await p.waitForTimeout(150);
 await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline,cc,benchmark,blink.user_timing',options:'record-as-much-as-possible'});
 const nav=await sample('nav');
 await p.evaluate(()=>__controller.placeNavigation(0,false));
 await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');
 if(await p.evaluate(()=>!!__controller.focusedArtCache))await p.waitForFunction(()=>__controller.focusedArtCache?.canvas);
 await p.waitForTimeout(150);
 const art=await sample('art');
 await p.evaluate(()=>__controller.cancelPlayerPresentation());await p.evaluate(()=>__controller.setPlayerReveal(.65));await shots('art-.65');await p.evaluate(()=>__controller.setPlayerReveal(1));await shots('art-full');
 const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));await cdp.send('Tracing.end');await done;
 const trace={};for(const phase of ['nav','art']){const begin=traces.find(e=>e.name==='lt-start-'+phase)?.ts,end=traces.find(e=>e.name==='lt-end-'+phase)?.ts;if(!begin||!end)continue;const events=trace[phase]={};for(const e of traces){if(e.ts<begin||e.ts>end||e.ph!=='X'||!['Layout','UpdateLayoutTree','Paint','RasterTask','PrePaint','Layerize','Commit','DrawFrame','CompositeLayers'].includes(e.name))continue;const a=events[e.name]||={calls:0,ms:0,threadMs:0,threadSamples:0};a.calls++;a.ms+=(e.dur||0)/1000;if(e.tdur!==undefined){a.threadMs+=e.tdur/1000;a.threadSamples++;}}}
 const cache=await p.evaluate(()=>{const c=__controller.focusedArtCache;return c?{builds:c.builds,hits:c.hits,invalidations:c.invalidations,active:!!c.canvas,lastBuild:c.lastBuild,error:c.error}:null;});
 assert.deepEqual(errors,[]);await ctx.close();
 return{mode,run,nav,art,trace,cache};
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM || undefined,args:['--no-sandbox']});
 const plan=process.env.LT_PLAN?JSON.parse(process.env.LT_PLAN):['base','no-backdrop','no-art-filter','no-preview-paint','no-player-clip','no-nav','no-clock','no-shadows','base'].map((m,i)=>[m,1,i]);
 const results=[];
 try{for(const [mode,scale,n] of plan){const r=await probe(browser,url,mode,scale,n);results.push(r);console.log(JSON.stringify(r));fs.writeFileSync(path.join(out,process.env.LT_RESULT_NAME || 'micro.json'),JSON.stringify(results,null,2));}}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
