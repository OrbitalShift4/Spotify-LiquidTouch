'use strict';
// Isolate the structural cost of native modal activation across DOM boundaries.
// A tiny dialog is deliberately NOT an implementation of the player.
const fs=require('fs'),http=require('http'),cp=require('child_process'),path=require('path'),{chromium}=require('playwright'),{build}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>')),b=build('base');
const server=http.createServer((req,res)=>res.end(prefix+'<style>'+b.css+'</style><script>'+b.js+'</script></body></html>'));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM||'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});try{
 const p=await browser.newPage({viewport:{width:1123,height:657}});await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());await p.goto(url);await p.waitForFunction(()=>window.__ltRendererExperiment?.read().ready);const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await p.evaluate(async()=>{
  for(const [selector,target] of [['.Root__main-view',5400],['.Root__nav-bar',1500]]){
   const node=document.querySelector(selector),wrap=document.createElement('div'),n=document.createElement('div');n.innerHTML='<div class="main-cardHeader-root"><div><span>Synthetic</span></div></div><button>Open</button><span>Sample</span>';for(let i=0;i<Math.ceil(target/7);i++)wrap.append(n.cloneNode(true));node.append(wrap);
  }
  const container=document.createElement('div');container.id='boundary-test';container.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0;z-index:-1';document.body.append(container);
  const parent=document.createElement('dialog');parent.innerHTML='<button autofocus>Local</button>';container.append(parent);
  const shadowHost=document.createElement('div');container.append(shadowHost);const shadow=shadowHost.attachShadow({mode:'open'});shadow.innerHTML='<dialog><button autofocus>Local</button></dialog>';
  const frame=document.createElement('iframe');frame.style.cssText='width:300px;height:300px';frame.srcdoc='<dialog><button autofocus>Local</button></dialog>';const ready=new Promise(r=>frame.addEventListener('load',r,{once:true}));container.append(frame);await ready;window.__boundaries={container,parent,shadow:shadow.querySelector('dialog'),frame:frame.contentDocument.querySelector('dialog')};
 });
 await p.waitForTimeout(600);const modes=['document','shadow','iframe','iframe-inert'];const rows=[];
 for(let round=0;round<6;round++)for(let i=0;i<modes.length;i++){
  const mode=modes[(i+round)%modes.length];
  rows.push(await p.evaluate(mode=>{const x=__boundaries,d=mode==='document'?x.parent:mode==='shadow'?x.shadow:x.frame,previous=document.querySelector('#lt-mini-open'),edits=[];previous.focus({preventScroll:true});const t=performance.now();let opened,closed,setup;try{
   if(mode==='iframe-inert')for(const n of document.body.children)if(n!==x.container&&!n.inert&&!['SCRIPT','STYLE','LINK'].includes(n.tagName)){n.inert=true;edits.push(n);}
   setup=performance.now()-t;let s=performance.now();d.showModal();opened=performance.now()-s;s=performance.now();d.close();closed=performance.now()-s;
  }finally{if(d.open)d.close();for(const n of edits)n.inert=false;previous.focus({preventScroll:true});void document.body.offsetHeight;}
  return {mode,setup_ms:setup,open_ms:opened,close_ms:closed,total_ms:performance.now()-t,restored:document.activeElement===previous};
  },mode));await p.waitForTimeout(60);
 }
 const median=v=>{v=v.slice().sort((a,b)=>a-b);return (v[2]+v[3])/2;};const summary=Object.fromEntries(modes.map(m=>{const a=rows.filter(x=>x.mode===m);return [m,{open_ms:median(a.map(x=>x.open_ms)),total_ms:median(a.map(x=>x.total_ms)),restored:a.every(x=>x.restored)}]}));console.log(JSON.stringify(summary));fs.writeFileSync(process.env.LT_OUTPUT||'/tmp/lt-boundaries.json',JSON.stringify({summary,rows},null,2));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
