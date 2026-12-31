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
 const candidate=mode==='candidate-group-combined';
 const audit={presets:[],lifecycle:null};
 const snap=async(label,nav=false)=>{await p.waitForTimeout(90);const file=path.join(out,`audit-${mode}-${label}.png`);if(nav)await p.locator('.lt-nav').screenshot({path:file,animations:'disabled'});else await p.screenshot({path:file,animations:'disabled'});};
 const assignArt=async(color)=>{
  await p.evaluate(async color=>{const x=document.createElement('canvas');x.width=x.height=768;const g=x.getContext('2d');const grad=g.createLinearGradient(0,0,768,768);grad.addColorStop(0,color);grad.addColorStop(.5,'#0059dc');grad.addColorStop(1,'#132941');g.fillStyle=grad;g.fillRect(0,0,768,768);g.fillStyle='#ff4c88';g.fillRect(90,90,240,160);const uri=x.toDataURL();for(const img of [__controller.ambientArt,__controller.$('lt-player-background')]){img.src=uri;img.hidden=false;await img.decode();}},color);
 };
 const open=async()=>{await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');};
 const close=async()=>{await p.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);};
 for(const [w,h] of [[1024,600],[600,1024]]){
  await p.setViewportSize({width:w,height:h});
  for(const preset of ['glass','minimal','oled','immersion','performance']){
    await p.evaluate(name=>__controller.applyPreset(name),preset);await assignArt('#fcc213');await p.waitForTimeout(200);
    for(const index of [.25,.5,1,1.5,2]){
      await p.evaluate(n=>__controller.placeNavigation(n,false),index);await snap(w+'-'+preset+'-nav-'+index,true);
    }
    await p.evaluate(()=>__controller.placeNavigation(0,false));
    if(['glass','immersion'].includes(preset)){
      await open();
      if(candidate)await p.waitForFunction(()=>!!__controller.focusedArtCache?.canvas);
      await p.evaluate(()=>__controller.setPlayerReveal(.65));await snap(w+'-'+preset+'-art-partial');
      await p.evaluate(()=>__controller.setPlayerReveal(1));await snap(w+'-'+preset+'-art-full');
      await close();
    }
    const nav=await p.evaluate(()=>[...document.querySelectorAll('.lt-nav button')].map(b=>({label:b.getAttribute('aria-label'),page:b.getAttribute('aria-current'),buttons:b.querySelectorAll('button').length})));
    assert.deepEqual(nav.map(n=>n.label),['Home','Search','Your Library']);assert.equal(nav.filter(n=>n.page==='page').length,1);assert.ok(nav.every(n=>!n.buttons));
    audit.presets.push({w,h,preset,nav});
  }
 }
 await p.setViewportSize({width:1024,height:600});await p.evaluate(()=>__controller.applyPreset('glass'));await assignArt('#fcc213');await open();
 if(candidate){
  await p.waitForFunction(()=>__controller.focusedArtCache?.canvas);
  const old=await p.evaluateHandle(()=>__controller.focusedArtCache.canvas);
  await assignArt('#12aa66');await p.waitForFunction(()=>{const c=__controller.focusedArtCache;return c.canvas&&c.key===c.signature();});
  const released=await old.evaluate(e=>e.width===0);await old.dispose();assert.ok(released);
  await close();await assignArt('#eea733');await p.waitForFunction(()=>!__controller.focusedArtCache.canvas);
  await open();await p.waitForFunction(()=>__controller.focusedArtCache.canvas);
  const before=await p.evaluate(()=>__controller.focusedArtCache.builds);
  await close();await open();await p.waitForFunction(()=>__controller.focusedArtCache.canvas);assert.equal(await p.evaluate(()=>__controller.focusedArtCache.builds),before);
  await p.setViewportSize({width:900,height:550});await p.waitForFunction(()=>__controller.focusedArtCache?.canvas?.width===900);
  const resize=await p.evaluate(()=>__controller.focusedArtCache.lastBuild);
  await p.evaluate(()=>{const c=__controller;c.prefs.lowMemory=true;c.applyPreferences();c.placeNavigation(0,false);});
  await p.waitForFunction(()=>!__controller.focusedArtCache.canvas&&!document.querySelector('[data-lt-focused-cache]')&&!document.querySelector('.lt-nav-group-pair'));
  const fallback=await p.evaluate(()=>!document.querySelector('[data-lt-focused-artwork]'));
  assert.ok(fallback);
  await p.evaluate(()=>{const c=__controller;c.prefs.lowMemory=false;c.applyPreferences();});await assignArt('#aa22df');
  await p.waitForFunction(()=>__controller.focusedArtCache.canvas);
  await p.evaluate(()=>__controller.focusedArtCache.destroy());
  assert.ok(await p.evaluate(()=>!document.querySelector('[data-lt-focused-artwork]')&&!document.querySelector('[data-lt-focused-cache]')));
  audit.lifecycle={released,resize,retainedAcrossReopen:true,lowMemoryFallback:fallback,destroyed:true};
 }
 await close();await p.locator('.lt-nav [data-action=search]').click({force:true});await p.waitForFunction(()=>document.body.dataset.ltPage==='search');await p.locator('.lt-nav [data-action=library]').click({force:true});await p.waitForFunction(()=>document.body.dataset.ltPage==='library');await p.locator('.lt-nav [data-action=home]').click({force:true});await p.waitForFunction(()=>document.body.dataset.ltPage==='home');
 audit.navigation=true;
 assert.deepEqual(errors,[]);await ctx.close();
 return{mode,run,audit};
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM || undefined,args:['--no-sandbox']});
 const plan=process.env.LT_PLAN?JSON.parse(process.env.LT_PLAN):['base','no-backdrop','no-art-filter','no-preview-paint','no-player-clip','no-nav','no-clock','no-shadows','base'].map((m,i)=>[m,1,i]);
 const results=[];
 try{for(const [mode,scale,n] of plan){const r=await probe(browser,url,mode,scale,n);results.push(r);console.log(JSON.stringify(r));fs.writeFileSync(path.join(out,process.env.LT_RESULT_NAME || 'audit.json'),JSON.stringify(results,null,2));}}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
