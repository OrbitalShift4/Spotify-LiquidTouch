'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),{chromium}=require('playwright');
const here=__dirname,root=path.resolve(here,'../..'),bundle=JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json')));
const html=cp.execFileSync('unzip',['-p',path.join(root,'release-packages/LiquidTouch-v1.9.6.zip'),'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>')),gpu=fs.readFileSync(path.join(here,'renderer.js'),'utf8');
const instrument=bundle.javascript.replace('  let cancelled = false, booting = false, startupTimer, statusNode, controller;',`
const original=LiquidTouchController.prototype.render;
LiquidTouchController.prototype.render=function(...args){window.__controller=this;return original.apply(this,args);};
let cancelled = false, booting = false, startupTimer, statusNode, controller;`);
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(prefix+'<style>'+bundle.css+'</style><script>'+gpu+'</script><script>'+instrument+'</script></body></html>');});
const out=path.join(here,'results');fs.mkdirSync(out,{recursive:true});
async function probe(browser,url,mode,scale,run){
 const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
 await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,lyricsFallback:false,lyricsTextFallback:false,textScale:130,uiScale:120,lowMemory:false,reduceMotion:false,adaptive:true})));
 await p.goto(url);await p.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted');
 await p.evaluate(()=>{if(Spicetify.Player.isPlaying())Spicetify.Player.togglePlay();});
 // Synthetic non-musical visual material, deliberately high contrast.
 await p.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=c.height=768;const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,768,768);grad.addColorStop(0,'#fcc213');grad.addColorStop(.35,'#0059dc');grad.addColorStop(.75,'#e02c7b');grad.addColorStop(1,'#132941');g.fillStyle=grad;g.fillRect(0,0,768,768);
  for(let i=0;i<18;i++){g.fillStyle=['#feffe0','#050815','#0ee2ba','#fa713c'][i%4];g.fillRect((i*97)%768,(i*173)%768,60+i*3,80+i*2);}
  const uri=c.toDataURL();const a=__controller.ambientArt,b=document.querySelector('#lt-player-background');for(const n of [a,b]){n.src=uri;n.hidden=false;await n.decode();}
 });
 const caps=await p.evaluate(async()=>{const gl=document.createElement('canvas').getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');const a=await navigator.gpu?.requestAdapter().catch(()=>null);const r={secure:isSecureContext,webgpu:!!navigator.gpu,adapter:a?.info?.architecture||null,fallback:a?.info?.isFallbackAdapter??null,webgl:!!gl,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};gl?.getExtension('WEBGL_lose_context')?.loseContext();return r;});
 async function apply(which){if(mode==='base')return null;return p.evaluate(async({which,mode,scale})=>{const img=which==='ambient'?__controller.ambientArt:document.querySelector('#lt-player-background');const result=await LTArtworkGPU.render(img,{backend:mode,scale,allowSoftware:true});if(!result||result.error)return {error:result?.error||'no eligible surface'};img.parentElement.append(result.output);img.style.visibility='hidden';return {ms:result.ms,bytes:result.bytes,backend:result.backend};},{which,mode,scale});}
 const a=await apply('ambient');await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');const b=await apply('player');
 if(mode!=='base'&&(a?.error||b?.error)){await ctx.close();return{mode,scale,run,caps,a,b,failed:true};}
 const shot=async(n)=>{await p.waitForTimeout(260);await p.screenshot({path:path.join(out,`${mode}-${scale}-${run}-${n}.png`),animations:'disabled'});};
 await shot('player');
 await p.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);
 await shot('home');await p.locator('.lt-nav [data-action=library]').click({force:true});await p.waitForFunction(()=>document.body.dataset.ltPage==='library');await shot('library');
 const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('HeapProfiler.collectGarbage');
 const perf=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 const sample=()=>p.evaluate(()=>{window.__d=[];window.__running=true;let last=performance.now();const tick=now=>{if(!window.__running)return;__d.push(now-last);last=now;requestAnimationFrame(tick);};requestAnimationFrame(tick);});
 const finish=async(before,started)=>{const after=await perf(),d=await p.evaluate(()=>{window.__running=false;return __d;});d.sort((a,b)=>a-b);return {elapsed:performance.now()-started,taskMs:1000*(after.TaskDuration-before.TaskDuration),scriptMs:1000*(after.ScriptDuration-before.ScriptDuration),styleMs:1000*(after.RecalcStyleDuration-before.RecalcStyleDuration),layoutMs:1000*(after.LayoutDuration-before.LayoutDuration),p95:d[Math.floor(d.length*.95)],max:d.at(-1),frames:d.length};};
 // Preserve original touch drag and live incoming preview for the whole gesture.
 await sample();const before=await perf(),start=performance.now();const send=(type,x,y=300)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1}]});
 await send('touchStart',240);for(let i=0;i<45;i++){await send('touchMove',320+210*(.5-.5*Math.cos(i/44*Math.PI*4)));await p.waitForTimeout(15);}
 const drag=await finish(before,start);const previews=await p.locator('.lt-page-preview').count();assert.equal(previews,1);await shot('held-swipe');await send('touchCancel',0);await p.waitForTimeout(380);
 // Swipe settlement, actual incoming/outgoing view also preserved.
 await sample();const s0=await perf(),s1=performance.now();
 for(const [from,to,dest] of [[240,790,'search'],[240,790,'home'],[790,240,'search'],[790,240,'library']]){
   await send('touchStart',from);for(let i=1;i<=12;i++){await send('touchMove',from+(to-from)*i/12);await p.waitForTimeout(11);}await send('touchEnd',to);await p.waitForFunction(n=>document.body.dataset.ltPage===n,dest);await p.waitForTimeout(190);
 }
 const swipes=await finish(s0,s1);
 await sample();const p0=await perf(),p1=performance.now();
 for(let i=0;i<3;i++){await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await p.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);await p.waitForTimeout(180);}
 const player=await finish(p0,p1);
 // Verify original vertical dynamic expansion at half reveal and cleanup.
 const mini=await p.locator('#lt-mini-open').boundingBox(),x=mini.x+mini.width/2,y=mini.y+mini.height/2;
 await send('touchStart',x,y);for(let i=1;i<=8;i++){await send('touchMove',x,y-i*25);await p.waitForTimeout(10);}
 const reveal=await p.evaluate(()=>({open:__controller.nowPlaying.open,progress:__controller.playerReveal,clip:__controller.nowPlaying.style.clipPath}));assert.ok(reveal.open&&reveal.progress>0&&reveal.progress<1&&reveal.clip);await shot('held-player');await send('touchCancel',0);await p.waitForTimeout(380);
 await cdp.send('HeapProfiler.collectGarbage');const counts=await cdp.send('Memory.getDOMCounters'),memory=(await perf()).JSHeapUsedSize;
 assert.deepEqual(errors,[]);await ctx.close();
 return{mode,scale,run,caps,a,b,previews,reveal,drag,swipes,player,counts,jsHeap:memory,cachedBytes:(a?.bytes||0)+(b?.bytes||0)};
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM || undefined,args:['--no-sandbox','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const plan=process.env.LT_PLAN?JSON.parse(process.env.LT_PLAN):[['base',.25,0],['webgl2',.25,0],['webgpu',.25,0],['webgl2',.25,1],['base',.25,1]];
 const results=[];
 try{for(const [mode,scale,n] of plan){const r=await probe(browser,url,mode,scale,n);results.push(r);console.log(JSON.stringify(r));fs.writeFileSync(path.join(out,process.env.LT_RESULT_NAME || 'comparison.json'),JSON.stringify(results,null,2));}}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
