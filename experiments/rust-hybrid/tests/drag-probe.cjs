'use strict';
// Isolate continuous touch-drag from route change, screenshot readback and
// player opening. No real Spotify session, GPU or Windows CPU claims.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'..'),root=path.resolve(here,'../..');
const zip=path.join(root,'release-packages/LiquidTouch-v1.9.6.zip');
const html=cp.execFileSync('unzip',['-p',zip,'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>'));
const bundles={base:JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.4-r1.json'))),candidate:JSON.parse(fs.readFileSync(path.join(here,'dist/LiquidTouch-Hybrid-Experimental.json')))};
const server=http.createServer((req,res)=>{const b=bundles[req.url.slice(1)];if(!b){res.end('');return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(prefix+'<style>'+b.css+'</style><script>'+b.javascript+'</script></body></html>');});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 const results=[];
 try{
  for(const which of ['base','candidate','candidate','base']){
   const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,timezoneId:'Asia/Dubai',locale:'en-US'});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await page.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:false,reduceMotion:false,textScale:130,uiScale:120})));
   await page.goto(url+'/'+which);await page.waitForFunction(()=>window.LiquidTouch?.diagnostics().phase==='mounted');
   await page.evaluate(()=>{if(Spicetify.Player.isPlaying())Spicetify.Player.togglePlay();});
   await page.locator('.lt-nav [data-action=library]').click({force:true});await page.waitForFunction(()=>document.body.dataset.ltPage==='library');await page.waitForTimeout(400);
   const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   const perf=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
   const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchCancel'?[]:[{x,y:300,id:1}]});
   const before=await perf(),start=performance.now();
   await send('touchStart',240);
   // Real sustained drag toward Search while Library is visible. Stay
   // in the same gesture, avoid page commit until after measured window.
   for(let i=0;i<45;i++){await send('touchMove',240+80+210*(.5-.5*Math.cos(i/44*Math.PI*4)));await page.waitForTimeout(15);}
   const elapsed=(performance.now()-start)/1000,after=await perf(),dom=await page.evaluate(()=>({active:LiquidTouch.diagnostics().gestureActive,previews:document.querySelectorAll('.lt-page-preview').length,cards:document.querySelectorAll('#lt-browse .lt-card').length}));
   assert.equal(dom.active,true);
   const delta=Object.fromEntries(['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount'].map(k=>[k,after[k]-before[k]]));
   await send('touchCancel',0);await page.waitForTimeout(350);assert.equal(await page.locator('.lt-page-preview').count(),0);assert.deepEqual(errors,[]);
   const result={which,elapsed,dom,delta,rendererTaskFraction:delta.TaskDuration/elapsed};results.push(result);console.log(JSON.stringify(result));await ctx.close();
  }
  fs.writeFileSync(path.join(here,'drag-r2-comparison.json'),JSON.stringify(results,null,2)+'\n');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
