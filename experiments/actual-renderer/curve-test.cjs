'use strict';
const fs=require('fs'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),path=require('path'),{chromium}=require('playwright'),{build,base}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const server=http.createServer((req,res)=>{const v=new URL(req.url,'http://localhost').searchParams.get('v'),b=build(v);res.end(prefix+'<style>'+base.css+b.css+'</style><script>'+b.js.replace('ltExperimentController=this;','ltExperimentController=this;window.__testController=this;')+'</script></body></html>')});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});try{
for(const [width,height] of [[1024,600],[600,1024],[1123,657]])for(const v of ['base','animation']){
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'}),p=await ctx.newPage();await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,reduceMotion:false,textScale:120,uiScale:100})));await p.goto(url+'/?v='+v);await p.waitForFunction(()=>window.__testController?.nowPlaying&&LiquidTouch?.diagnostics()?.phase==='mounted');
 await p.evaluate(()=>__testController.preparePlayer(0));await p.waitForTimeout(650);await p.evaluate(v=>{const c=__testController;if(v==='animation'){c.animatePlayerReveal(1,340);if(!c.rendererSettle)throw Error('WAAPI unavailable');for(const a of c.rendererSettle.animations)a.pause();}},v);
 for(const progress of [.25,.5,.75]){
  const data=await p.evaluate(({v,progress})=>{const c=__testController;if(v==='animation'){const m=c.rendererSettle,t=1-Math.cbrt(1-progress);for(const a of m.animations)a.currentTime=t*m.duration;}else c.setPlayerReveal(progress);const n=c.nowPlaying,el=n.querySelector('.lt-np-layout');return {clip:getComputedStyle(n).clipPath,transform:getComputedStyle(el).transform}}, {v,progress});
  console.log(width,height,v,progress,data);await p.waitForTimeout(100);await p.screenshot({path:path.join(__dirname,'results',`curve-${width}x${height}-${v}-${progress}.png`)});
 }
 await p.evaluate(()=>{const c=__testController;c.cancelPlayerPresentation();c.closeDialog(c.nowPlaying);});assert.equal(await p.locator('#lt-now-playing').evaluate(x=>x.open),false);await ctx.close();
}
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
