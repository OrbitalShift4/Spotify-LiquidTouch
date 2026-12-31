'use strict';
const fs=require('fs'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),path=require('path'),{chromium}=require('playwright'),{build,base}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const server=http.createServer((req,res)=>{const v=new URL(req.url,'http://localhost').searchParams.get('v')||'base',b=build(v);res.end(prefix+'<style>'+base.css+b.css+'</style><script>'+b.js+'</script></body></html>')});
const out=path.join(__dirname,'results');fs.mkdirSync(out,{recursive:true});
const run=async(browser,url,v,i)=>{
 const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
  await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,textScale:120,uiScale:100,lowMemory:false,reduceMotion:false})));
  await p.goto(url+'/?v='+v);await p.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted'&&window.__ltRendererExperiment?.read().ready);
  const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:2});
  const send=(type,x=0,y=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:['touchStart','touchMove'].includes(type)?[{x,y,id:1}]:[]});
  const tap=async s=>{const pt=await p.evaluate(s=>{const n=document.querySelector(s);const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return n.contains(document.elementFromPoint(x,y))?{x,y}:null},s);assert.ok(pt,s);await send('touchStart',pt.x,pt.y);await send('touchEnd');};
  const shot=async name=>{if(i===0&&['base','combined','hidden-native'].includes(v)){await p.screenshot({path:path.join(out,v+'-'+name+'.png')});}};
  const perf=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const measure=async (fn)=>{const beforeNodes=await p.evaluate(()=>{__ltRendererExperiment.reset();return __ltRendererExperiment.read().nodes;});const a=await perf();await p.evaluate(()=>{window.__f={on:true,intervals:[],last:0};const tick=t=>{if(!__f.on)return;if(__f.last)__f.intervals.push(t-__f.last);__f.last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick);});const t=Date.now();await fn();const elapsed=Date.now()-t;const b=await perf();const frame=await p.evaluate(()=>{__f.on=false;let a=__f.intervals.sort((a,b)=>a-b);return {count:a.length,p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)]}});return {elapsed,task_ms:(b.TaskDuration-a.TaskDuration)*1000,style_ms:(b.RecalcStyleDuration-a.RecalcStyleDuration)*1000,layout_ms:(b.LayoutDuration-a.LayoutDuration)*1000,frame,beforeNodes,probe:await p.evaluate(()=>__ltRendererExperiment.read())};};
  await tap('.lt-nav [data-action=library]');await p.waitForFunction(()=>document.body.dataset.ltPage==='library');await p.waitForTimeout(600);
  await shot('library');
  const held=await measure(async()=>{await send('touchStart',245,300);for(let j=1;j<=18;j++){await send('touchMove',245+240*j/18,300);await p.waitForTimeout(10);}assert.ok(await p.locator('.lt-page-preview').count());await shot('held');await send('touchCancel');await p.waitForTimeout(450);});
  const committed=await measure(async()=>{for(const [a,b,dest] of [[.24,.78,'search'],[.78,.24,'library']]){await send('touchStart',1024*a,300);for(let j=1;j<=10;j++){await send('touchMove',1024*(a+(b-a)*j/10),300);await p.waitForTimeout(12);}await send('touchEnd');await p.waitForFunction(d=>document.body.dataset.ltPage===d,dest);await p.waitForTimeout(700);}});
  const player=await measure(async()=>{await tap('#lt-mini-open');await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await shot('player');await tap('#lt-now-playing [data-action=closePlayer]');await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);await p.waitForTimeout(600);});
  const vertical=await measure(async()=>{const box=await p.locator('#lt-mini-open').boundingBox();await send('touchStart',box.x+box.width/2,box.y+box.height/2);for(let j=1;j<=16;j++){await send('touchMove',box.x+box.width/2,box.y+box.height/2-600*.34*j/16);await p.waitForTimeout(10);}const st=await p.evaluate(()=>LiquidTouch.diagnostics());assert.ok(st.playerOpen&&st.playerReveal>0&&st.playerReveal<1);await shot('vertical');await send('touchCancel');await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);await p.waitForTimeout(400);});
  // Interrupted timed opening must survive new pointer interaction/close.
  await tap('#lt-mini-open');await p.waitForTimeout(75);await p.evaluate(()=>document.querySelector('#lt-now-playing [data-action=closePlayer]').click());await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);await tap('#lt-mini-open');await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');
  await p.evaluate(()=>window.LiquidTouch.destroy());assert.equal(await p.locator('#lt-shell').count(),0);assert.equal(await p.evaluate(()=>document.body.classList.contains('lt-active')),false);
  assert.deepEqual(errors,[]);return {v,i,held,committed,player,vertical};
 }finally{await ctx.close()}
};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM||'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});const results=[];
 try{for(const [v,i] of JSON.parse(process.env.LT_PLAN||'[["base",0],["combined",0],["hidden-native",0],["state",1],["catalog",1],["local-colors",1],["animation",1],["base",1],["combined",1]]')){let r=await run(browser,url,v,i);results.push(r);fs.writeFileSync(path.join(out,'fixture.json'),JSON.stringify(results,null,2));console.log(v,i,Object.fromEntries(['held','committed','player','vertical'].map(k=>[k,Math.round(r[k].task_ms)])));}}
 finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
