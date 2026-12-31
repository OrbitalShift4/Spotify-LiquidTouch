'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),stage=path.join(__dirname,'staging');
const html=cp.execFileSync('unzip',['-p',path.join(root,'release-packages/LiquidTouch-v1.9.6.zip'),'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>')),loader=fs.readFileSync(path.join(root,'beta/LiquidTouch-Preview-Loader-v1.9.13.js'),'utf8');
const r4=fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json'),'utf8'),manifest=fs.readFileSync(path.join(stage,'latest.json'),'utf8'),r5=fs.readFileSync(path.join(stage,'LiquidTouch-Update-v2.0.0-alpha.3-r5.json'),'utf8');
const base='https://raw.githubusercontent.com/OrbitalShift4/Spotify-LiquidTouch/',preview=base+'beta/beta/latest.json',bundleURL=new URL(JSON.parse(manifest).bundleURL,preview).href;
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(prefix+'<script>'+loader+'</script></body></html>');});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM,args:['--no-sandbox']});
 const results=[];
 try{
  const ctx=await browser.newContext({viewport:{width:1024,height:600}});const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
  const responses=new Map([[preview,manifest],[bundleURL,r5]]);
  await p.route('**/*',r=>responses.has(r.request().url())?r.fulfill({contentType:'application/json',body:responses.get(r.request().url()),headers:{'access-control-allow-origin':'*'}}):r.request().url().startsWith(url)?r.continue():r.abort());
  await p.addInitScript(()=>{if(!localStorage.getItem('seeded')){localStorage.setItem('seeded','yes');localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,updateFeed:'https://raw.githubusercontent.com/OrbitalShift4/Spotify-LiquidTouch/beta/beta/latest.json',textScale:130,uiScale:120,reduceMotion:false,glassOpacity:42,playerTextScale:110,historySongLimit:100}));}});
  await p.goto(url);await p.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted');
  await p.evaluate(async raw=>{const b=await LiquidTouchUpdater.importFile(new File([raw],'r4.json'));await LiquidTouchUpdater.apply(b);},r4);
  await p.waitForFunction(()=>LiquidTouch.diagnostics().build==='2026-12-04-alpha.3.r4'&&LiquidTouch.diagnostics().phase==='mounted');
  const initial=await p.evaluate(()=>LiquidTouch.diagnostics().preferences);
  const open=async()=>{await p.locator('#lt-shell [data-action=settings]').first().click({force:true});await p.locator('[data-settings-section=updates]').click();};
  await open();await p.locator('#lt-update-channel').click({force:true});await p.locator('#lt-choice-options [data-choice-value=preview]').click();await p.locator('[data-action=checkUpdates]').click();await p.locator('[data-action=confirmUpdate]').click();
  await p.waitForFunction(()=>LiquidTouch.diagnostics().build==='2026-12-31-alpha.3.r5'&&LiquidTouch.diagnostics().phase==='mounted');
  results.push('R4 → R5 via existing Preview check and confirmation');console.log('PASS',results.at(-1));
  const final=await p.evaluate(()=>LiquidTouch.diagnostics().preferences);for(const k of ['textScale','uiScale','glassOpacity','playerTextScale','historySongLimit'])assert.equal(final[k],initial[k],k);
  assert.equal(await p.locator('.lt-nav-group-pair').count(),3);results.push('Settings and all three navigation controls preserved');console.log('PASS',results.at(-1));
  await p.reload();await p.waitForFunction(()=>LiquidTouch.diagnostics().build==='2026-12-31-alpha.3.r5'&&LiquidTouch.diagnostics().phase==='mounted');results.push('R5 persisted after restart');console.log('PASS',results.at(-1));
  // Loader recovery path, intentionally tested rather than assuming backup semantics.
  await open();await p.locator('[data-action=restoreRuntime]').click();await p.locator('[data-action=confirmUpdate]').click();await p.waitForFunction(()=>LiquidTouch.diagnostics().build!=='2026-12-31-alpha.3.r5'&&LiquidTouch.diagnostics().phase==='mounted');
  results.push('Restore installed version mounted '+await p.evaluate(()=>LiquidTouch.diagnostics().build));console.log('PASS',results.at(-1));
  assert.deepEqual(errors,[]);await ctx.close();
 }finally{await browser.close();server.close();}
 fs.writeFileSync(path.join(__dirname,'results/update-test.json'),JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
