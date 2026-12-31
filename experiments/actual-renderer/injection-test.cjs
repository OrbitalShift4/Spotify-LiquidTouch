'use strict';
const {build,base}=require('./candidate.cjs'),fs=require('fs'),cp=require('child_process'),http=require('http'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const server=http.createServer((req,res)=>res.end(prefix+'<style>'+base.css+'</style><script>'+base.javascript+'</script></body></html>'));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:1123,height:657},deviceScaleFactor:.91287,hasTouch:true}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,textScale:120,uiScale:100,lyrics:true,reduceMotion:false})));await p.goto(url);
 const cdp=await ctx.newCDPSession(p);
 const variants=['base','hidden-native','lifecycle','local-colors','animation','combined','base','combined'];
 for(const variant of variants){
  await p.reload();await p.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted'&&!window.__ltRendererExperiment);
  assert.equal(await p.locator('#lt-shell').count(),1);
  const b=build(variant);if(b.css)await p.addStyleTag({content:b.css});
  const js=b.js.slice(b.js.indexOf('// LiquidTouch 2.0.0-alpha.3 — MIT. Application source for the bundled runtime.'));
  const result=await cdp.send('Runtime.evaluate',{expression:js,returnByValue:true,awaitPromise:false,allowUnsafeEvalBlockedByCSP:true});
  assert.ok(!result.exceptionDetails,variant);
  await p.waitForFunction(()=>window.__ltRendererExperiment?.read().ready&&window.LiquidTouch?.diagnostics()?.phase==='mounted');
  assert.equal(await p.locator('#lt-shell').count(),1);assert.equal(await p.locator('#lt-now-playing').count(),1);
  await p.locator('.lt-nav [data-action=library]').click();await p.waitForFunction(()=>document.body.dataset.ltPage==='library');
  const send=(type,x=0,y=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'||type==='touchMove'?[{x,y,id:1}]:[]});
  for(const [a,b,dest] of [[.24,.78,'search'],[.78,.24,'library']]){await send('touchStart',1123*a,328);for(let j=1;j<=12;j++){await send('touchMove',1123*(a+(b-a)*j/12),328);await p.waitForTimeout(16);}await send('touchEnd');await p.waitForFunction(d=>document.body.dataset.ltPage===d,dest);await p.waitForTimeout(650);}
  await p.locator('#lt-mini-open').click({timeout:5000});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await p.locator('#lt-now-playing [data-action=closePlayer]').click();await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);
  const sample=await p.evaluate(()=>__ltRendererExperiment.read());assert.ok(sample.calls.renderBrowse.calls>0&&sample.calls.setPlayerReveal.calls>0);
  assert.equal(await p.evaluate(()=>LiquidTouch.diagnostics().build),'2026-12-04-alpha.3.r4');
  console.log('PASS live replacement/route/player/probe',variant);
 }
 await p.reload();await p.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted'&&!window.__ltRendererExperiment);
 assert.equal(await p.locator('#lt-shell').count(),1);assert.equal(await p.evaluate(()=>LiquidTouch.diagnostics().build),'2026-12-04-alpha.3.r4');assert.deepEqual(errors,[]);console.log('PASS original reload and all variants without page errors');
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()})
