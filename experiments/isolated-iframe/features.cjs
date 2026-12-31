'use strict';
const fs=require('fs'),cp=require('child_process'),http=require('http'),assert=require('assert/strict'),path=require('path'),{chromium}=require('playwright'),{build}=require('./candidate.cjs');
const root=path.resolve(__dirname,'../..'),html=cp.execFileSync('unzip',['-p',root+'/release-packages/LiquidTouch-v1.9.6.zip','LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6}),prefix=html.slice(0,html.lastIndexOf('<script>'));
const server=http.createServer((req,res)=>{const v=new URL(req.url,'http://localhost').searchParams.get('v')||'base',b=build(v,{probe:false});res.end(prefix+'<style>'+b.css+'</style><script>'+b.js.replace('controller.mount();','controller.mount();window.__testController=controller;')+'</script></body></html>');});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM||'/tmp/lt-chromium/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});const report=[];
try{for(const v of ['base','iframe']){
 const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'}),p=await ctx.newPage(),errors=[],checks=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
 await p.addInitScript(()=>{if(!localStorage.getItem('liquid-touch.preferences.v1'))localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,textScale:120,uiScale:100,lowMemory:false,reduceMotion:false}))});
 await p.goto(url+'/?v='+v);await p.waitForFunction(()=>LiquidTouch?.diagnostics()?.phase==='mounted');await p.waitForTimeout(600);
 const ui=()=>v==='iframe'?p.frameLocator('#lt-render-surface'):p;
 const tap=async selector=>ui().locator(selector).first().tap();const passed=n=>{checks.push(n);console.log(v,n)};
 if(v==='iframe')assert.equal(await p.evaluate(()=>LiquidTouch.diagnostics().isolatedDocument),true);
 // Same actual touch event bindings, not invoking action methods for playback.
 const before=await p.evaluate(()=>Spicetify.Player.isPlaying());await tap('#lt-shell .lt-mini [data-action="playPause"],#lt-shell .lt-mini [data-action="togglePlay"]');
 await p.waitForFunction(b=>Spicetify.Player.isPlaying()!==b,before);passed('play/pause via original API');
 await tap('.lt-nav [data-action="search"]');await p.waitForFunction(()=>__testController.shell.ownerDocument.body.dataset.ltPage==='search');
 const search=ui().locator('#lt-search-input');await search.fill('Afterhours');await search.press('Enter');
 await p.waitForFunction(()=>__testController.getRoutePath().startsWith('/search/')&&!__testController.searchResultBusy&&__testController.searchResults.length>0);passed('real search input and catalog results');
 await tap('.lt-nav [data-action="library"]');await p.waitForFunction(()=>__testController.libraryOpen&&__testController.libraryEntities.size>0);
 const lib=ui().locator('#lt-library-search');await lib.fill('Afterhours');await p.waitForFunction(()=>__testController.libraryQuery==='Afterhours');await lib.fill('');passed('library filter');
 await p.evaluate(()=>__testController.loadLibrary());await p.waitForFunction(()=>!__testController.libraryBusy);assert.ok(await p.evaluate(()=>__testController.libraryEntities.size>=100));passed('library pagination');
 await tap('#lt-mini-open');await p.waitForFunction(()=>LiquidTouch.diagnostics().playerPhase==='open');
 if(!(await p.evaluate(()=>__testController.lyricsVisible())))await tap('#lt-now-playing [data-action="toggleLyrics"]');
 await p.waitForFunction(()=>__testController.lyricLines.length>0&&__testController.lyricsVisible());passed('synchronized lyric data and show toggle');
 // Give the offline host an explicitly revisioned native queue API. The
 // same contract is installed for baseline and iframe; R4 queue code is unchanged.
 await p.evaluate(()=>{const api=Spicetify.Player.origin;let revision=1;const current=()=>Spicetify.Queue.track;
 const q=Spicetify.Queue,clone=n=>({...n,metadata:{...n.metadata,is_queued:'true'}});
 let rows=[clone(q.nextTracks[0]),clone(q.prevTracks[0]),{...clone(q.nextTracks[0]),uid:'duplicate-occurrence'}];
 api._queue={getInternalQueue:()=>({track:current(),nextTracks:rows,prevTracks:[],queueRevision:String(revision)})};
 api.reorderQueue=async([source],position)=>{const target=position.before||position.after;const from=rows.findIndex(x=>x.uid===source.uid),[moved]=rows.splice(from,1),to=rows.findIndex(x=>x.uid===target.uid);rows.splice(to+(position.after?1:0),0,moved);revision++;__ltMock.log.push(['reorderQueue',source.uid,target.uid]);};
 window.__fixtureQueueOrder=()=>rows.map(x=>x.uid);});
 await tap('#lt-now-playing [data-action="queue"]');await p.waitForFunction(()=>__testController.utility.open&&__testController.utilityState?.kind==='queue'&&__testController.utility.querySelector('.lt-queue-row'));passed('queue rows');
 const order=await p.evaluate(()=>__fixtureQueueOrder());
 await tap('.lt-queue-row [data-utility-command="queueMove"][data-direction="down"]:not([disabled])');await p.waitForFunction(o=>__fixtureQueueOrder()[1]===o[0],order);await p.waitForFunction(()=>__testController.$('lt-utility-status').textContent==='Queue order confirmed.');passed('revisioned queue move preserves occurrence');
 const first=await ui().locator('.lt-queue-row').nth(0).locator('[data-queue-grip]').boundingBox(),second=await ui().locator('.lt-queue-row').nth(1).boundingBox();assert.ok(first&&second);
 const cdp=await ctx.newCDPSession(p),send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:['touchStart','touchMove'].includes(type)?[{x,y,id:1}]:[]});
 await send('touchStart',first.x+first.width/2,first.y+first.height/2);
 for(let j=1;j<=10;j++){await send('touchMove',first.x+first.width/2,first.y+first.height/2+(second.y+second.height/2-first.y-first.height/2)*j/10);await p.waitForTimeout(15);}
 await send('touchEnd');await p.waitForFunction(o=>__fixtureQueueOrder().join('|')===o.join('|'),order);passed('real touch queue drag preserves duplicate occurrence');
 await p.keyboard.press('Escape');await p.waitForFunction(()=>!__testController.utility.open);
 await tap('#lt-now-playing [data-action="devices"]');await p.waitForFunction(()=>__testController.utility.querySelector('[data-device-id="speaker"]'));
 await tap('[data-device-id="speaker"]');await p.waitForFunction(()=>__ltMock.log.some(x=>x[0]==='apiPut'&&x[2]?.device_ids?.[0]==='speaker'));passed('device transfer API');
 await p.keyboard.press('Escape');await p.waitForFunction(()=>!__testController.utility.open);
 await p.keyboard.press('Escape');await p.waitForFunction(()=>!__testController.nowPlaying.open);
 await tap('#lt-shell [data-action="settings"]');await p.waitForFunction(()=>__testController.settings.open);
 await p.evaluate(async()=>{const c=__testController;c.prefs.welcome='Fixture welcome';c.save();await c.preferenceWrite;c.applyPreferences();});passed('settings and existing profile save');
 await p.keyboard.press('Escape');await p.waitForFunction(()=>!__testController.settings.open);
 await p.reload();await p.waitForFunction(()=>LiquidTouch?.diagnostics()?.phase==='mounted');assert.equal(await p.evaluate(()=>__testController.prefs.welcome),'Fixture welcome');passed('settings persist after restart');
 // Native mode and back via actual keyboard shortcut.
 await p.evaluate(()=>__testController.shell.querySelector('[data-action="settings"]').focus());await p.keyboard.press('Control+Alt+t');await p.waitForFunction(()=>!LiquidTouch.diagnostics().enabled);assert.equal(await p.evaluate(()=>document.querySelector('.Root').inert),false);
 await p.keyboard.press('Control+Alt+t');await p.waitForFunction(()=>LiquidTouch.diagnostics().enabled);passed('keyboard rescue and native restore');
 if(v==='iframe'){await p.waitForFunction(()=>LiquidTouch.diagnostics().isolatedDocument);await p.evaluate(()=>__testController.preparePlayer(1));await p.waitForFunction(()=>__testController.nowPlaying.open);await p.evaluate(()=>document.querySelector('#lt-render-surface').remove());await p.waitForFunction(()=>!LiquidTouch.diagnostics().isolatedDocument&&!document.querySelector('.Root').inert);assert.equal(await p.locator('#lt-shell').count(),1);passed('unexpected frame removal restores native document');}
 await p.evaluate(()=>LiquidTouch.destroy());assert.equal(await p.locator('#lt-shell,#lt-render-surface').count(),0);assert.deepEqual(errors,[]);passed('teardown and no uncaught errors');report.push({v,checks,errors});await ctx.close();
}
 const ctx=await browser.newContext({viewport:{width:1024,height:600}}),p=await ctx.newPage();
 await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('data:')?r.continue():r.abort());
 await p.addInitScript(()=>{const create=document.createElement.bind(document);document.createElement=(tag,...rest)=>{if(tag==='iframe')throw Error('Simulated unavailable frame');return create(tag,...rest)};localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false}));});
 await p.goto(url+'/?v=iframe');await p.waitForFunction(()=>LiquidTouch?.diagnostics()?.phase==='mounted');assert.equal(await p.evaluate(()=>LiquidTouch.diagnostics().isolatedDocument),false);assert.equal(await p.evaluate(()=>document.querySelector('.Root').inert),false);assert.equal(await p.locator('#lt-shell').count(),1);await p.evaluate(()=>LiquidTouch.destroy());report.push({v:'frame-unavailable',checks:['original R4 mounted without iframe support','native document restored'],errors:[]});await ctx.close();
 }finally{await browser.close();server.close();fs.writeFileSync('/tmp/lt-iframe/features.json',JSON.stringify(report,null,2))}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
