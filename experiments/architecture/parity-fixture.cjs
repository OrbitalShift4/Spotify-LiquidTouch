'use strict';
const fs=require('fs'),cp=require('child_process'),http=require('http'),assert=require('node:assert/strict'),path=require('path'),{chromium}=require('playwright'),{build}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const out=process.env.LT_PARITY_OUT||'/tmp/lt-architecture-parity';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const v=new URL(req.url,'http://localhost').searchParams.get('v')||'base',b=build(v);res.end(prefix+'<style>'+b.css+'</style><script>'+b.js.replace('ltExperimentController=this;','ltExperimentController=this;window.__testController=this;')+'</script></body></html>');});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM||'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});const report=[];
try{
for(const [width,height] of JSON.parse(process.env.LT_SIZES||'[[1024,600],[600,1024],[1123,657]]'))for(const v of JSON.parse(process.env.LT_VARIANTS||'["base","partition-index","fence-combined","route-combined"]')){
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
 await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,reduceMotion:false,textScale:120,uiScale:100})));
 await p.goto(url+'/?v='+v);await p.waitForFunction(()=>window.__testController?.nowPlaying&&LiquidTouch?.diagnostics()?.phase==='mounted');await p.evaluate(()=>{Spicetify.Player.pause();__ltMock.setPosition(30000);});await p.waitForTimeout(700);
 const captures=[];const shot=async name=>{await p.waitForTimeout(400);await p.screenshot({path:path.join(out,`${width}x${height}-${v}-${name}.png`)});captures.push(name);};
 await shot('home');await p.evaluate(()=>__testController.switchTab('library'));await p.waitForFunction(()=>document.body.dataset.ltPage==='library');await shot('library');
 await p.evaluate(()=>__testController.switchTab('search'));await p.waitForFunction(()=>document.body.dataset.ltPage==='search');await shot('search');
 await p.evaluate(()=>__testController.switchTab('library'));await p.waitForFunction(()=>document.body.dataset.ltPage==='library');
 const before=await p.evaluate(()=>{const c=__testController;return [c.main,c.library].map(n=>({inline:n.style.cssText,w:n.scrollWidth,h:n.scrollHeight}));});
 await p.evaluate(()=>__testController.preparePlayer(0));await p.waitForTimeout(650);
 for(const progress of [.25,.5,.75,1]){
  await p.evaluate(progress=>__testController.setPlayerReveal(progress),progress);assert.equal(await p.locator('#lt-now-playing').evaluate((x,isolated)=>isolated?x.matches(':popover-open')&&x.getAttribute('aria-modal')==='true':x.matches(':modal'),v.startsWith('isolated')),true);await shot('player-'+progress);
 }
 await p.evaluate(()=>__testController.openDialog(__testController.settings));await shot('settings');await p.evaluate(()=>__testController.closeDialog(__testController.settings));
 await p.evaluate(()=>{const c=__testController;c.closeDialog(c.nowPlaying);});
 const after=await p.evaluate(()=>{const c=__testController;return [c.main,c.library].map(n=>({inline:n.style.cssText,w:n.scrollWidth,h:n.scrollHeight}));});assert.deepEqual(after,before,'native geometry/styles restored');
 await p.evaluate(()=>__testController.navigate('/queue'));await p.waitForFunction(()=>document.body.dataset.ltCustomPage==='');await shot('native-fallback');
 assert.equal(await p.evaluate(()=>getComputedStyle(__testController.main).visibility),'visible');
 await p.evaluate(()=>__testController.navigate('/'));await p.waitForFunction(()=>document.body.dataset.ltCustomPage==='home');
 if(['partition-index','fence-combined','route-combined','isolated-combined'].includes(v)){
  const catalog=await p.evaluate(()=>{
   const c=__testController,root=c.main;const baseline=()=>JSON.stringify([...c.collectNativeEntities(root,{omitHomeRecents:true})]);const get=()=>{c.captureNativeCatalog();return c.nativeHomeSignature;};
   const initial=get(),rawBefore=baseline();get();const hitsBefore=c.archCatalogHits||0;
   const n=root.querySelector('.main-card-card .main-cardHeader-text,[data-testid=card] strong');if(!n)return {tested:false};const value=n.textContent;n.textContent=value+' change';const altered=get(),rawAfter=baseline();n.textContent=value;const restored=get();
   return {tested:true,hitsBefore,hitsAfter:c.archCatalogHits||0,builds:c.archCatalogBuilds||0,rawChanged:rawBefore!==rawAfter,indexChanged:initial!==altered,restored:restored===initial};
  });
  assert.equal(catalog.tested,true);assert.equal(catalog.rawChanged,true);assert.equal(catalog.indexChanged,true);assert.equal(catalog.restored,true);report.push({v,width,height,catalog});
 }
 if(v.startsWith('isolated')){
  // A native role dialog must regain its own focus and release custom modal state.
  await p.evaluate(()=>__testController.preparePlayer(1));
  await p.evaluate(()=>{const d=document.createElement('div');d.id='test-native-modal';d.setAttribute('role','dialog');d.style.cssText='position:fixed;inset:100px;background:#222;visibility:visible;z-index:999999';d.innerHTML='<button autofocus>Native action</button>';document.querySelector('.Root').append(d);});
  await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open&&!document.body.classList.contains('lt-active'));
  assert.equal(await p.evaluate(()=>document.activeElement===document.querySelector('#test-native-modal button')),true);
  assert.equal(await p.evaluate(()=>document.querySelector('.Root').inert||getComputedStyle(document.querySelector('.Root')).interactivity==='inert'),false);
  await p.evaluate(()=>document.querySelector('#test-native-modal').remove());await p.waitForFunction(()=>document.body.classList.contains('lt-active'));
  await p.evaluate(()=>__testController.navigate('/queue'));await p.waitForFunction(()=>document.body.dataset.ltCustomPage==='');
  await p.evaluate(()=>__testController.preparePlayer(1));assert.equal(await p.locator('#lt-now-playing').evaluate(x=>x.matches(':modal')),true);
  await p.evaluate(()=>{const c=__testController;c.closeDialog(c.nowPlaying);c.navigate('/');c.preparePlayer(1);});
 }
 await p.evaluate(()=>window.LiquidTouch.destroy());assert.equal(await p.evaluate(()=>document.querySelector('.Root').inert||getComputedStyle(document.querySelector('.Root')).interactivity==='inert'),false);assert.equal(await p.locator('#lt-shell').count(),0);assert.deepEqual(errors,[]);report.push({v,width,height,captures,errors});console.log(v,width,height,captures.length,'captures');
 await ctx.close();
}
}finally{await browser.close();server.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
