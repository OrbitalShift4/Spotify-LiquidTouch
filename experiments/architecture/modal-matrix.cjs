'use strict';
// Local, synthetic model of the reported native tree sizes. No account/network.
const fs=require('fs'),http=require('http'),cp=require('child_process'),path=require('path');
const {chromium}=require('playwright'),{build,base}=require('../actual-renderer/candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const server=http.createServer((req,res)=>res.end(prefix+'<style>'+base.css+'</style><script>'+build('base').js+'</script></body></html>'));
const modes=process.env.LT_MODES?JSON.parse(process.env.LT_MODES):['player','player-preflush','player-focus','minimal-modal','player-nonmodal','player-preinert','contain-style','contain-layout-style','hidden-content','popover-inert'];
const median=a=>{a=a.slice().sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM||'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:1123,height:657},hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());await page.goto(url);await page.waitForFunction(()=>window.__ltRendererExperiment?.read().ready);
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await page.evaluate(()=>document.querySelector('.lt-nav [data-action=library]').click());await page.waitForTimeout(600);
 const output=[];
 for(const scale of JSON.parse(process.env.LT_SCALES||'[0,1,3]')){
  const nodes=await page.evaluate(scale=>{
   document.querySelectorAll('.lt-synthetic-native').forEach(x=>x.remove());
   for(const [selector,target] of [['.Root__main-view',5400],['.Root__nav-bar',1500]]){
    const n=document.querySelector(selector),wrapper=document.createElement('div');wrapper.className='lt-synthetic-native';const item=document.createElement('div');item.className='main-card-card fixture-card';item.innerHTML='<div class="main-cardHeader-root"><div><div><span class="main-cardHeader-text">Synthetic card</span></div></div></div><button class="main-card-button" aria-label="Open"><span>Open</span></button><div class="main-cardSubHeader-root"><span>Sample context</span></div>';
    const count=Math.max(0,Math.ceil((target*scale-n.querySelectorAll('*').length)/(item.querySelectorAll('*').length+1)));
    if(count){const fragment=document.createDocumentFragment();for(let i=0;i<count;i++)fragment.append(item.cloneNode(true));wrapper.append(fragment);n.append(wrapper);}
   }
   return __ltRendererExperiment.read().nodes;
  },scale);
  await page.waitForTimeout(500);
  const samples=[];
  for(let round=0;round<Number(process.env.LT_ROUNDS||8);round++){
   for(let i=0;i<modes.length;i++){
    const mode=modes[(round%2===0?i+round:modes.length-1-i+round)%modes.length];
    const result=await page.evaluate(mode=>{
     document.querySelector('#lt-mini-open').focus({preventScroll:true});
     if(!['contain-style','contain-layout-style','hidden-content','popover-inert','popover-partitioned','auto-content','fence-transient'].includes(mode))return __ltRendererExperiment.modalIsolation(mode);
     const player=document.querySelector('#lt-now-playing'),focus=document.activeElement,roots=[...document.querySelectorAll('[data-lt-native]')].filter(n=>getComputedStyle(n).visibility==='hidden');
     const old=roots.map(n=>[n,n.style.cssText,n.inert]),inerted=[],geometry=n=>({w:n.scrollWidth,h:n.scrollHeight,first:n.firstElementChild?.getBoundingClientRect().height??0});
     const geometryBefore=roots.map(geometry),host=document.querySelector('.Root'),originalHostInert=host.inert,preStart=performance.now();
     if(mode==='popover-partitioned'){host.inert=true;void document.body.offsetHeight;}
     const precondition_ms=performance.now()-preStart,t0=performance.now();
     let setup,open,close,cleanup,geometryAfter,between=0;
     try{
      if(mode.startsWith('popover-')){
       player.setAttribute('popover','manual');player.setAttribute('aria-modal','true');
       for(const n of Array.from(document.body.children))if(n!==player&&!n.inert&&!['SCRIPT','STYLE','LINK'].includes(n.tagName)){n.inert=true;inerted.push(n);}
      }else for(const n of roots)if(mode==='hidden-content'||mode==='fence-transient')n.style.contentVisibility='hidden';else if(mode==='auto-content')n.style.contentVisibility='auto';else n.style.contain=mode==='contain-style'?'style':'layout style';
      void document.body.offsetHeight;
      geometryAfter=roots.map(geometry);setup=performance.now()-t0;
      const t1=performance.now();
      if(mode.startsWith('popover-')){player.show();player.showPopover();}else player.showModal();
      open=performance.now()-t1;const mid=performance.now();if(mode==='fence-transient'){for(const [n,css] of old)n.style.cssText=css;void document.body.offsetHeight;}between=performance.now()-mid;const t2=performance.now();
      if(mode.startsWith('popover-'))player.hidePopover();player.close();close=performance.now()-t2;
     }finally{
      const t3=performance.now();if(player.matches(':popover-open'))player.hidePopover();if(player.open)player.close();player.removeAttribute('popover');player.removeAttribute('aria-modal');for(const n of inerted)n.inert=false;
      for(const [n,css,inert] of old){n.style.cssText=css;n.inert=inert;}
      if(focus?.isConnected&&document.activeElement!==focus)focus.focus({preventScroll:true});void document.body.offsetHeight;cleanup=performance.now()-t3;
     }
     if(mode==='popover-partitioned'){host.inert=originalHostInert;void document.body.offsetHeight;}
     return {mode,precondition_ms,setup_ms:setup,open_ms:open,close_ms:close,cleanup_ms:cleanup+between,geometryChanged:JSON.stringify(geometryBefore)!==JSON.stringify(geometryAfter),restored:!player.open};
    },mode);samples.push(result);await page.waitForTimeout(60);
   }
  }
  const summary=Object.fromEntries(modes.map(mode=>{const r=samples.filter(s=>s.mode===mode);return [mode,{open_ms:median(r.map(x=>x.open_ms)),close_ms:median(r.map(x=>x.close_ms)),total_ms:median(r.map(x=>x.setup_ms+x.open_ms+x.close_ms+x.cleanup_ms)),precondition_ms:median(r.map(x=>x.precondition_ms||0)),geometryChanged:r.some(x=>x.geometryChanged),restored:r.every(x=>x.restored)}]}));
  output.push({scale,nodes,summary,samples});console.log(JSON.stringify({scale,nodes,summary}));fs.writeFileSync(process.env.LT_OUTPUT||'/tmp/lt-modal-matrix.json',JSON.stringify({output,errors},null,2));
 }
 if(errors.length)throw Error(errors.join(';'));
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
