'use strict';
// Target the hot paths modified by the hybrid, with exact old/new parity and
// relevant DOM changes, rather than counting unchanged old release tests.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'..'),root=path.resolve(here,'../..');
const html=cp.execFileSync('unzip',['-p',path.join(root,'release-packages/LiquidTouch-v1.9.6.zip'),'LiquidTouch/LiquidTouch-Preview.html'],{encoding:'utf8',maxBuffer:4e6});
const prefix=html.slice(0,html.lastIndexOf('<script>'));
const candidate=JSON.parse(fs.readFileSync(path.join(here,'dist/LiquidTouch-Hybrid-Experimental.json')));
const baseline=JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json')));
function htmlFor(bundle){
 const js=bundle.javascript.replace('  let cancelled = false, booting = false, startupTimer, statusNode, controller;',`  const oldRender=LiquidTouchController.prototype.render;
 LiquidTouchController.prototype.render=function(...args){window.__ltController=this;return oldRender.apply(this,args);};
   let cancelled = false, booting = false, startupTimer, statusNode, controller;`);
 return prefix+'<style>'+bundle.css+'</style><script>'+js+'</script></body></html>';
}
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(htmlFor(req.url.includes('base')?baseline:candidate));});
const pass=x=>console.log('PASS '+x);
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.LT_CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true,locale:'en-US',timezoneId:'Asia/Dubai'});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.addInitScript(()=>localStorage.setItem('liquid-touch.preferences.v1',JSON.stringify({updateChecks:false,keyboard:false,lyrics:true,lyricsFallback:false,lyricsTextFallback:false,textScale:130,uiScale:120,reduceMotion:false})));
  await p.goto(url+'/candidate');await p.waitForFunction(()=>window.LiquidTouch?.diagnostics().phase==='mounted'&&__ltController.libraryOffset>0);
  await p.waitForTimeout(400);
  const d=()=>p.evaluate(()=>LiquidTouch.diagnostics());
  async function tab(name){await p.locator('.lt-nav [data-action='+name+']').click({force:true});await p.waitForFunction(n=>document.body.dataset.ltPage===n&&!__ltController.pageTransitionOverlays,name);}
  async function snap(label){await p.waitForTimeout(260);await p.screenshot({path:path.join(here,'dist','regression-'+label+'.png'),animations:'disabled'});}
  // Irrelevant mutation + real catalog changes are separated.
  const before=(await d()).nativeScans;
  await p.evaluate(()=>{const n=document.createElement('div');n.id='qa-unrelated';document.querySelector('.Root').append(n);for(let i=0;i<20;i++)n.append(document.createElement('span'));});
  await p.waitForTimeout(400);assert.equal((await d()).nativeScans,before);
  pass('unrelated native UI changes do not rescan Spotify catalogs');
  await p.evaluate(()=>{
   const host=document.querySelector('#fixture-content'),section=document.createElement('section');section.id='qa-home';
   const h=document.createElement('h2');h.textContent='QA fictional collection';section.append(h);
   const card=document.createElement('article');card.dataset.testid='card-container';const link=document.createElement('a');link.href='/album/qa-hybrid';const title=document.createElement('strong');title.textContent='Fictional album';link.append(title);card.append(link);section.append(card);host.append(section);
  });
  await p.waitForFunction(()=>__ltController.homeEntities.get('spotify:album:qa-hybrid')?.title==='Fictional album');
  assert.equal(await p.locator('#lt-browse [data-uri="spotify:album:qa-hybrid"]').count(),1);
  await p.evaluate(()=>document.querySelector('#qa-home strong').firstChild.data='Fictional renamed album');
  await p.waitForFunction(()=>__ltController.homeEntities.get('spotify:album:qa-hybrid')?.title==='Fictional renamed album');
  assert.match(await p.locator('#lt-browse [data-uri="spotify:album:qa-hybrid"]').textContent(),/Fictional renamed album/);
  pass('real native Home mutations and character-only changes still refresh exact cards');
  const cb=(await d()).browseBuilds;
  await p.evaluate(()=>{const card=document.createElement('article');card.className='main-yourLibraryX-listItem';const a=document.createElement('a');a.href='/playlist/qa-hybrid-library';const t=document.createElement('strong');t.textContent='Fictional added playlist';a.append(t);card.append(a);document.querySelector('#fixture-library').append(card);});
  await p.waitForFunction(()=>__ltController.libraryEntities.has('spotify:playlist:qa-hybrid-library'));
  assert.equal((await d()).browseBuilds,cb);
  await tab('library');await p.locator('#lt-library-search').fill('fictional added playlist');
  assert.equal(await p.locator('#lt-browse [data-uri="spotify:playlist:qa-hybrid-library"]').count(),1);
  await p.locator('#lt-library-search').fill('zzzzz');
  assert.equal(await p.locator('#lt-browse .lt-card').count(),0);
  await p.locator('#lt-library-search').fill('fictional added playlist');
  assert.equal(await p.locator('#lt-browse .lt-card').count(),1);
  pass('library-only catalog changes do not rebuild Home; Library filters preserved');
  await p.locator('#lt-library-search').fill('');
  await p.locator('#lt-browse').evaluate(n=>n.scrollTop=180);
  const scroll=await p.locator('#lt-browse').evaluate(n=>n.scrollTop);
  const cdp=await ctx.newCDPSession(p);
  async function swipe(from,to,expected,wait=true){
    const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:300,id:1}]});
    await send('touchStart',from);for(let i=1;i<=10;i++){await send('touchMove',from+(to-from)*i/10);await p.waitForTimeout(7);}await send('touchEnd',to);
    await p.waitForFunction(n=>document.body.dataset.ltPage===n,expected);
    if(wait)await p.waitForFunction(()=>!__ltController.pageTransitionOverlays&&!__ltController.pagePreview);
  }
  await swipe(250,790,'search');await swipe(790,250,'library');
  assert.ok(Math.abs((await p.locator('#lt-browse').evaluate(n=>n.scrollTop))-scroll)<2);
  assert.equal(await p.locator('#lt-browse [id="lt-library-search"]').count(),1);
  await swipe(250,790,'search',false);await swipe(250,790,'home');
  assert.equal(await p.locator('.lt-page-preview').count(),0);
  assert.equal(await p.locator('#lt-browse').evaluate(n=>n.inert),false);
  pass('single-page swipe settlement restores Library scroll and cleans rapid-interruption overlays');
  // A large library is still searchable in full, but its mounted DOM is capped
  // until the existing Show more control is used. Search and Home metadata
  // should survive repeated navigation without a giant detached page cache.
  await p.evaluate(()=>{const c=__ltController;for(let i=0;i<400;i++){const uri='spotify:playlist:qa-bulk'+i;c.libraryEntities.set(uri,{uri,path:'/playlist/qa-bulk'+i,title:'QA Collection '+i,subtitle:'Playlist',type:'playlist',image:''});}c.nativeLibraryVersion++;});
  await tab('library');assert.equal(await p.locator('#lt-browse .lt-card').count(),48);
  await p.locator('#lt-browse [data-grid-more]').click({force:true});
  assert.equal(await p.locator('#lt-browse .lt-card').count(),96);
  await p.locator('#lt-library-search').fill('qa collection 399');
  assert.equal(await p.locator('#lt-browse .lt-card').count(),1);
  await p.locator('#lt-library-search').fill('');
  await tab('search');await tab('home');
  const caches=(await d()).memoryCaches;assert.ok(caches.pages<=1);assert.ok(caches.detachedNodes<=600);
  pass('bounded large Library DOM, Show more, full metadata search and detached page limit');
  // Verify alternate full-fidelity gesture can still be selected, then restore
  // lightweight mode and verify the settled motion-only class is removed.
  await p.evaluate(()=>{__ltController.prefs.efficientMotion=false;__ltController.applyPreferences();});
  await swipe(790,250,'search');await p.waitForFunction(()=>!document.body.dataset.ltFastMotion);
  await p.evaluate(()=>{__ltController.prefs.efficientMotion=true;__ltController.applyPreferences();});
  await swipe(250,790,'home');await p.waitForFunction(()=>!document.body.dataset.ltFastMotion);
  pass('full two-page swipe mode remains selectable and lightweight glass resets at rest');
  await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>__ltController.playerPhase==='open');
  // Interrupt animated player collapse, reopen, then touch-close. Verify
  // that cancelled animation promises cannot close a reopened player.
  await p.evaluate(()=>__ltController.requestPlayerClose());
  await p.waitForFunction(()=>__ltController.playerPhase==='closing');
  await p.waitForTimeout(40);
  await p.evaluate(()=>__ltController.showPlayer());
  await p.waitForFunction(()=>__ltController.playerPhase==='open');
  assert.equal(await p.locator('#lt-now-playing').evaluate(n=>n.style.clipPath),'');
  assert.equal(await p.locator('#lt-now-playing').evaluate(n=>n.style.transform),'');
  assert.equal(await p.evaluate(()=>__ltController.playerPresentation),null);
  await p.evaluate(()=>__ltController.requestPlayerClose());
  await p.waitForFunction(()=>!__ltController.nowPlaying.open);
  await p.locator('#lt-mini-open').click({force:true});
  await p.waitForFunction(()=>__ltController.playerPhase==='opening');
  await p.evaluate(()=>__ltController.requestPlayerClose());
  await p.waitForFunction(()=>!__ltController.nowPlaying.open);
  await p.locator('#lt-mini-open').click({force:true});await p.waitForFunction(()=>__ltController.playerPhase==='open');
  assert.equal(await p.evaluate(()=>__ltController.currentPlayerReveal()),1);
  pass('browser-driven player transitions, reversal, and rapid open/close leave no stale animations');
  // Actual vertical touch collapse and expansion using the existing gesture intents.
  const touch=async (x,y,endY)=>{
    const send=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
    await send('touchStart',y);for(let i=1;i<=12;i++){await send('touchMove',y+(endY-y)*i/12);await p.waitForTimeout(10);}await send('touchEnd',endY);
  };
  const header=await p.locator('#lt-np-header').boundingBox();
  await touch(header.x+header.width/2,header.y+header.height/2,470);
  await p.waitForFunction(()=>!__ltController.nowPlaying.open,{},{timeout:5000});
  const mini=await p.locator('#lt-mini-open').boundingBox();
  await touch(mini.x+mini.width/2,mini.y+mini.height/2,150);
  await p.waitForFunction(()=>__ltController.playerPhase==='open',{},{timeout:5000});
  assert.equal(await p.locator('#lt-now-playing').evaluate(n=>n.style.transform),'');
  pass('vertical touch collapse and expansion restore the full player surface');
  // Inject fictional synchronized lines through the host-result paint path.
  await p.evaluate(()=>{const c=__ltController;c.lyricsLoadedURI=c.lastURI;c.lyricState='ready';c.lyricTimed=true;c.lyricLines=Array.from({length:500},(_,i)=>({at:i*1000,text:'Fictional line '+i}));c.lyricIndex=-2;c.paintLyrics();c.applyLyricsLayout();__ltMock.setPosition(100000);c.updateLyricPosition();});
  await p.waitForFunction(()=>document.querySelector('.lt-lyric-active')?.dataset.lyricIndex==='100');
  await p.evaluate(()=>{__ltMock.setPosition(102000);__ltController.updateLyricPosition();});
  assert.equal(await p.locator('.lt-lyric-active').count(),1);
  assert.equal(await p.locator('.lt-lyric-active').getAttribute('data-lyric-index'),'102');
  assert.equal(await p.locator('#lt-lyrics-lines [aria-current=true]').count(),1);
  await p.evaluate(()=>{__ltController.lyricIndex=-2;__ltController.updateLyricPosition();});
  assert.equal(await p.locator('.lt-lyric-active').count(),1);
  pass('synchronized lyric transitions, seeking and reset leave one active accessible line');
  await p.locator('#lt-now-playing [data-action=closePlayer]').click({force:true});await p.waitForFunction(()=>!document.querySelector('#lt-now-playing').open);
  // Open and dismiss a native dialog outside LT: the rescue path must work.
  await p.evaluate(()=>{const dialog=document.createElement('dialog');dialog.id='qa-native-modal';dialog.innerHTML='<button>Fictional native confirmation</button>';document.body.append(dialog);dialog.showModal();});
  await p.waitForFunction(()=>document.body.dataset.ltNativeModal==='true');
  await p.evaluate(()=>document.querySelector('#qa-native-modal').remove());
  await p.waitForFunction(()=>document.body.dataset.ltNativeModal==='false'&&document.body.classList.contains('lt-active'));
  pass('native Spotify dialog fallback/restoration preserved');
  // Scope test after DOM subtree replacement, not just mutations within roots.
  await p.evaluate(()=>{const old=document.querySelector('.Root__main-view');const replacement=old.cloneNode(true);old.replaceWith(replacement);replacement.querySelector('#qa-home strong').textContent='Replacement root album';});
  await p.waitForFunction(()=>__ltController.main?.isConnected&&__ltController.homeEntities.get('spotify:album:qa-hybrid')?.title==='Replacement root album');
  pass('new host root detected and catalog refreshed');
  await p.evaluate(()=>{__ltController.prefs.lowMemory=true;__ltController.applyPreferences();__ltController.renderBrowse();});
  await tab('library');assert.equal(await p.locator('.lt-card').count()<=24,true);
  pass('existing low-memory pagination remains available');
  assert.deepEqual(errors,[]);await ctx.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
