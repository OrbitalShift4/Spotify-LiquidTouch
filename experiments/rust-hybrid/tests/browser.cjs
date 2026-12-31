'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), http=require('node:http'), cp=require('node:child_process');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'..'), root=path.resolve(here,'../..');
const zip=path.join(root,'release-packages/LiquidTouch-v1.9.6.zip');
const html=cp.execFileSync('unzip',['-p',zip,'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>'));
const loader=fs.readFileSync(path.join(root,'beta/LiquidTouch-Preview-Loader-v1.9.13.js'),'utf8');
const base=fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.4-r1.json'),'utf8');
const update=fs.readFileSync(path.join(here,'dist/LiquidTouch-Hybrid-Experimental.json'),'utf8');
const manifest=fs.readFileSync(path.join(here,'dist/latest.json'),'utf8');
const feed='https://raw.githubusercontent.com/OrbitalShift4/Spotify-LiquidTouch/beta/beta/latest.json';
const wasm=fs.readFileSync(path.join(here,'target/wasm32-unknown-unknown/release/liquidtouch_hybrid.wasm')).toString('base64');
const worker=fs.readFileSync(path.join(here,'worker.js'),'utf8');
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url==='/worker'?'<!doctype html><meta charset=utf-8>':prefix+'<script>'+loader+'</script></body></html>');});
const fixtureRows=Array.from({length:2000},(_,i)=>({uri:'spotify:track:test'+i,title:i%5===0?'HyBrid Needle '+i:'Fictional '+i,artist:i%4===0?'Örbit':'Artist',album:'Example',at:Date.UTC(2026,11,1)-i*60000}));
const pass=(label)=>console.log('PASS '+label);
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const summaries=[];
  for(const locale of ['en-US','ar-AE','tr-TR','sv-SE']){
   const context=await browser.newContext({locale,timezoneId:'Asia/Dubai'});const page=await context.newPage();await page.goto(url+'/worker');
   const result=await page.evaluate(async ({worker,wasm})=>{
    const entries=Array.from({length:10000},(_,i)=>['Fictional '+i+(i%5===0?' 🔍 Needle':''),['İzmir','Örbit','أغنية','東京','\ud800 lone'][i%5],'Album '+i%412,Date.UTC(2026,11,1)-i*60000]);
    const oldLabel=r=>(r[0]+' '+r[1]+' '+r[2]+' '+new Date(r[3]).toLocaleString()+' '+new Date(r[3]).toLocaleDateString('sv-SE')).toLocaleLowerCase();
    const queries=['needle','örbit','2026-12-01','أغنية','東京','\ud800','missing','i','', 'album 42'].map(q=>q.toLocaleLowerCase());
    const before=performance.now();const labels=entries.map(oldLabel);const originalIndexMs=performance.now()-before;
    let backend;let i=0;const blob=URL.createObjectURL(new Blob([worker+'\nhybridHistoryWorker('+JSON.stringify(wasm)+');'],{type:'text/javascript'}));const w=new Worker(blob);URL.revokeObjectURL(blob);
    const query=async(q,rows)=>new Promise((resolve,reject)=>{w.onmessage=({data})=>resolve(data);w.onerror=reject;w.postMessage({id:++i,version:0,query:q,rows});});
    const checks=[],times=[],jsTimes=[],first=performance.now();
    for(const q of queries){
      const start=performance.now();const data=await query(q,i===0?entries:undefined);times.push(performance.now()-start);
      backend=data.backend;const jsStart=performance.now();const expected=[];for(let n=0;n<labels.length;n++)if(labels[n].includes(q))expected.push(n);jsTimes.push(performance.now()-jsStart);
      checks.push(JSON.stringify([...data.indices])===JSON.stringify(expected));
    }
    const hot=times.slice(1);w.terminate();
    return {checks,backend,originalIndexMs,firstRoundTripMs:times[0],warmRoundTripMean:hot.reduce((a,b)=>a+b,0)/hot.length,cachedJsMean:jsTimes.reduce((a,b)=>a+b,0)/jsTimes.length};
   },{worker,wasm});
   assert.ok(result.checks.every(Boolean),locale+JSON.stringify(result));assert.equal(result.backend,'rust-wasm');
   summaries.push({locale,...result});await context.close();
  }
  pass('Rust worker exact ordered results in four locales including Unicode, dates, empty queries and lone surrogates');
  const context=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,timezoneId:'Asia/Dubai',locale:'en-US',reducedMotion:'reduce'});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const previewRequests=[];
  await page.route('**/*',route=>{
    const address=route.request().url();
    if(address===feed){previewRequests.push(address);return route.fulfill({contentType:'application/json',body:manifest,headers:{'access-control-allow-origin':'*'}});}
    if(address===new URL(JSON.parse(manifest).bundleURL,feed).href){previewRequests.push(address);return route.fulfill({contentType:'application/json',body:update,headers:{'access-control-allow-origin':'*'}});}
    return address.startsWith(url)?route.continue():route.abort();
  });
  await page.addInitScript(rows=>{
    if(!localStorage.getItem('seeded')){
      localStorage.setItem('seeded','yes');
      localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,updateFeed:'https://raw.githubusercontent.com/OrbitalShift4/Spotify-LiquidTouch/beta/beta/latest.json',keyboard:false,lyrics:false,historySongLimit:0,textScale:130,uiScale:120}));
      localStorage.setItem('liquid-touch.play-history.v1:demo',JSON.stringify(rows));
    }
  },fixtureRows);
  await page.goto(url);await page.waitForFunction(()=>window.LiquidTouch?.diagnostics()?.phase==='mounted');
  async function apply(json,version){
    await page.evaluate(async json=>{const b=await LiquidTouchUpdater.importFile(new File([json],'update.json'));await LiquidTouchUpdater.apply(b);},json);
    await page.waitForFunction(v=>LiquidTouch.diagnostics().phase==='mounted' && LiquidTouch.version===v,version);
  }
  await apply(base,'2.0.0-alpha.4');await page.waitForFunction(()=>LiquidTouch.diagnostics().build==='2026-12-31-alpha.4.r1-hybrid');await page.waitForFunction(()=>LiquidTouch.diagnostics().historyStorage==='saved');
  const initial=await page.evaluate(()=>({size:LiquidTouch.diagnostics().historyItems,scale:LiquidTouch.diagnostics().preferences.textScale}));
  assert.ok(initial.size>=2000);
  await page.locator('#lt-shell [data-action=settings]').first().click({force:true});
  await page.locator('[data-settings-section=updates]').click();
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().preferences.updateChannel),'preview');
  await page.locator('[data-action=checkUpdates]').click();
  await page.locator('[data-action=confirmUpdate]').click();
  assert.ok(previewRequests.includes(feed));
  await page.waitForFunction(()=>LiquidTouch.diagnostics().build==='2026-12-31-alpha.4.r2-renderer');
  assert.ok(previewRequests.includes(new URL(JSON.parse(manifest).bundleURL,feed).href));
  await page.waitForFunction(()=>LiquidTouch.version==='2.0.0-alpha.4'&&LiquidTouch.diagnostics().phase==='mounted'&&LiquidTouch.diagnostics().historyStorage==='saved');
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().preferences.textScale),initial.scale);
  assert.ok(await page.evaluate(()=>LiquidTouch.diagnostics().historyItems)>=initial.size);
  pass('existing v1.9.13 loader updates R1 via Settings > Updates > Preview > Check now and preserves history/preferences');
  async function openHistory(){
    await page.locator('#lt-browse [data-action=playHistory]').click({force:true});await page.waitForFunction(()=>document.querySelector('#lt-history-list')?.getClientRects().length);
  }
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().hybridHistoryWorkerActive),false);
  await page.locator('.lt-nav [data-action=library]').click({force:true});
  await page.waitForFunction(()=>document.querySelector('#lt-library-search')&&document.querySelectorAll('#lt-browse .lt-card').length>0);
  await page.locator('#lt-library-search').fill('NO-FICTIONAL-MATCH-XYZ');
  await page.waitForFunction(()=>document.querySelector('#lt-browse .lt-empty')?.textContent.includes('No matches'));
  await page.locator('#lt-library-search').fill('');
  await page.waitForFunction(()=>document.querySelectorAll('#lt-browse .lt-card').length>0);
  await page.locator('.lt-nav [data-action=home]').click({force:true});
  await page.waitForFunction(()=>document.querySelector('#lt-browse [data-action=playHistory]'));
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().hybridHistoryWorkerActive),false);
  pass('Library search and Home navigation retain original behavior without starting a worker');
  await openHistory();
  await page.locator('#lt-history-search').fill('hybrid needle');await page.waitForFunction(()=>!document.querySelector('#lt-history-list').hasAttribute('aria-busy')&&LiquidTouch.diagnostics().hybridHistoryBackend==='rust-wasm');
  assert.match(await page.locator('#lt-history-count').textContent(),/400 plays found/);
  await page.locator('#lt-history-search').fill('hybrid needle 5');
  await page.locator('#lt-history-search').fill('made up no result');
  await page.waitForFunction(()=>!document.querySelector('#lt-history-list').hasAttribute('aria-busy'));
  assert.match(await page.locator('#lt-history-count').textContent(),/0 plays found/);
  await page.locator('#lt-history-search').fill('');assert.ok((await page.locator('#lt-history-count').textContent()).includes('saved locally'));
  pass('live R2 history dialog: async search, exact counts, rapid query cancellation and empty search');
  await page.locator('[data-action=closeHistory]').click({force:true});
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().hybridHistoryWorkerActive),false);
  await page.evaluate(()=>{window.Worker=class{constructor(){throw Error('simulated CSP restriction');}};});
  await openHistory();await page.locator('#lt-history-search').fill('hybrid needle');
  await page.waitForFunction(()=>!document.querySelector('#lt-history-list').hasAttribute('aria-busy'));
  assert.match(await page.locator('#lt-history-count').textContent(),/400 plays found/);
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().hybridHistoryBackend),'main-js fallback');
  pass('blocked worker automatically falls back to JS without losing history');
  await page.reload();await page.waitForFunction(()=>LiquidTouch.version==='2.0.0-alpha.4'&&LiquidTouch.diagnostics().phase==='mounted');
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().hybridHistoryWorkerActive),false);
  pass('Hybrid activation persists across Spotify fixture reload; worker stays idle');
  await page.locator('#lt-shell [data-action=settings]').first().click({force:true});
  await page.locator('[data-settings-section=updates]').click();
  await page.locator('[data-action=restoreRuntime]').click();
  await page.locator('[data-action=confirmUpdate]').click();
  await page.waitForFunction(()=>LiquidTouch.diagnostics().build==='2026-12-31-alpha.4.r1-hybrid'&&LiquidTouch.diagnostics().phase==='mounted'&&LiquidTouch.diagnostics().historyStorage==='saved');
  assert.equal(await page.evaluate(()=>LiquidTouch.diagnostics().preferences.textScale),initial.scale);
  assert.ok(await page.evaluate(()=>LiquidTouch.diagnostics().historyItems)>=initial.size);
  assert.deepEqual(errors,[]);
  pass('previous-runtime rollback and preference retention');
  await context.close();
  fs.writeFileSync(path.join(here,'benchmark.json'),JSON.stringify(summaries,null,2)+'\n');
  console.log(JSON.stringify(summaries,null,2));
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
