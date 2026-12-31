'use strict';
const fs=require('fs'),cp=require('child_process'),http=require('http'),path=require('path'),{chromium}=require('playwright'),{build}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const server=http.createServer((req,res)=>{const v=new URL(req.url,'http://localhost').searchParams.get('v')||'base',b=build(v,{probe:false});res.end(prefix+'<style>'+b.css+'</style><script>'+b.js.replace('controller.mount();','controller.mount();window.__testController=controller;')+'</script></body></html>');});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function sample(session){
 const {processInfo}=await session.send('SystemInfo.getProcessInfo');
 let pss=0,rss=0,privateKB=0,failed=0;const types={};
 for(const p of processInfo){
  try{const data=fs.readFileSync('/proc/'+p.id+'/smaps_rollup','utf8'),val=k=>Number(data.match(new RegExp('^'+k+':\\s+(\\d+)','m'))?.[1]||0);
   const p0=val('Pss'),r=val('Rss'),pr=val('Private_Clean')+val('Private_Dirty');pss+=p0;rss+=r;privateKB+=pr;types[p.type]||={count:0,pss_kb:0,private_kb:0};types[p.type].count++;types[p.type].pss_kb+=p0;types[p.type].private_kb+=pr;
  }catch{failed++;}
 }
 return {pss_kb:pss,rss_kb:rss,private_kb:privateKB,processes:processInfo.length,failed,types};
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const [v,i] of [['base',1],['iframe',1],['iframe',2],['base',2]]){
 const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM||'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
 try{const ctx=await browser.newContext({viewport:{width:1024,height:600},locale:'en-US',timezoneId:'Asia/Dubai'}),p=await ctx.newPage();await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,lowMemory:false,reduceMotion:false})));
 await p.goto(url+'/?v='+v);await p.waitForFunction(()=>LiquidTouch?.diagnostics()?.phase==='mounted');
 await p.evaluate(()=>{Spicetify.Player.pause();for(const [selector,target] of [['.Root__main-view',5400],['.Root__nav-bar',1500]]){const root=document.querySelector(selector),n=document.createElement('div');n.innerHTML='<div><div><span>Synthetic card</span></div></div><button>Open</button><span>Sample context</span>';const wrapper=document.createElement('div');for(let i=0;i<Math.ceil(target/7);i++)wrapper.append(n.cloneNode(true));root.append(wrapper);}});
 const s=await browser.newBrowserCDPSession(),cdp=await ctx.newCDPSession(p);
 const collect=async(name)=>{await p.waitForTimeout(1200);await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(600);let samples=[];for(let j=0;j<3;j++){samples.push(await sample(s));await sleep(150);}return {name,samples};};
 const home=await collect('home');await p.evaluate(()=>__testController.switchTab('library'));const library=await collect('library');
 await p.evaluate(()=>__testController.preparePlayer(1));const player=await collect('player');await p.evaluate(()=>__testController.closeDialog(__testController.nowPlaying));const closed=await collect('closed');
 const r={v,i,phases:[home,library,player,closed]};rows.push(r);fs.writeFileSync(process.env.LT_MEM_OUT||'/tmp/lt-iframe/memory.json',JSON.stringify(rows,null,2));console.log(v,i,r.phases.map(p=>[p.name,Math.round(p.samples[1].pss_kb/1024),Math.round(p.samples[1].private_kb/1024),p.samples[1].failed]));
 }finally{await browser.close()}
}}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
