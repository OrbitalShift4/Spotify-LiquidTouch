'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),{chromium}=require('playwright'),{optimize}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),bundle=JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json')));
const h=cp.execFileSync('unzip',['-p',path.join(root,'release-packages/LiquidTouch-v1.9.6.zip'),'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=h.slice(0,h.lastIndexOf('<script>'));
const o=optimize(bundle.javascript,bundle.css,'candidate-group-combined'),js=o.js.replace('  let cancelled = false, booting = false, startupTimer, statusNode, controller;',`const original=LiquidTouchController.prototype.render;LiquidTouchController.prototype.render=function(...args){window.__controller=this;return original.apply(this,args);};let cancelled = false, booting = false, startupTimer, statusNode, controller;`);
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(prefix+'<style>'+o.css+'</style><script>'+js+'</script></body></html>');});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,cross='http://localhost:'+server.address().port+'/synthetic-cross-origin.png';
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM,args:['--no-sandbox']});const results=[];
 try{for(const mode of ['cross-origin','unsupported','compact','hi-dpi','extreme-scale']){
  const ctx=await browser.newContext({viewport:mode==='compact'?{width:360,height:640}:{width:1024,height:600},deviceScaleFactor:mode==='hi-dpi'?2:1,hasTouch:true});const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));let png;
  await p.route('**/*',r=>r.request().url()===cross?r.fulfill({contentType:'image/png',body:png}):r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
  await p.addInitScript(mode=>{localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,textScale:mode==='extreme-scale'?180:130,uiScale:120,lowMemory:false,adaptive:true}));if(mode==='unsupported'){const supports=CSS.supports.bind(CSS);CSS.supports=(...a)=>a[0]==='mix-blend-mode'&&a[1]==='plus-lighter'?false:supports(...a);const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='bitmaprenderer'?null:get.call(this,type,...args);};}},mode);
  await p.goto(url);await p.waitForFunction(()=>LiquidTouch.diagnostics().phase==='mounted');
  const data=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#55a4d7';g.fillRect(0,0,64,64);return c.toDataURL();});png=Buffer.from(data.split(',')[1],'base64');
  await p.evaluate(async src=>{const i=__controller.$('lt-player-background');i.src=src;i.hidden=false;await i.decode();},mode==='cross-origin'?cross:data);
  await p.evaluate(()=>__controller.placeNavigation(.5,false));
  const nav=await p.evaluate(()=>({group:!!document.querySelector('.lt-nav-group-pair'),weight:document.querySelector('.lt-nav button').style.getPropertyValue('--lt-nav-weight'),scale:__controller.prefs.textScale}));
  if(['unsupported','compact','extreme-scale'].includes(mode)){assert.equal(nav.group,false);assert.equal(nav.weight,'0.5');}
  await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');await p.waitForTimeout(900);
  const art=await p.evaluate(()=>{const c=__controller.focusedArtCache,i=c.img;return {cache:!!c.canvas,visible:getComputedStyle(i).visibility,builds:c.builds,error:c.error,dpr:devicePixelRatio};});
  if(['unsupported','hi-dpi'].includes(mode)){assert.equal(art.cache,false);assert.equal(art.visible,'visible');}
  if(art.cache)assert.equal(art.visible,'hidden');else assert.equal(art.visible,'visible');
  assert.deepEqual(errors,[]);results.push({mode,nav,art,ok:true});console.log(JSON.stringify(results.at(-1)));await ctx.close();
 }}finally{await browser.close();server.close();}
 fs.writeFileSync(path.join(__dirname,'results/fallback.json'),JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
