'use strict';
const fs=require('fs'),http=require('http'),{chromium}=require('playwright'),assert=require('assert/strict');
const source=fs.readFileSync(__dirname+'/renderer.js','utf8');
// Locally generated PNG (not user music or album art); cross-origin server
// intentionally lacks access-control headers to validate safe rejection.
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAM0lEQVR4nO3OQQEAMAjEsGNqJmdycD9k8EkNNHVf/yx2NucAAAAAAAAAAAAAAAAAAABJMj3DAi/LkwnYAAAAAElFTkSuQmCC','base64');
const secondary=http.createServer((q,r)=>{r.setHeader('Content-Type','image/png');r.end(pixel);});
const server=http.createServer((q,r)=>{r.setHeader('Content-Type','text/html');r.end('<!doctype html><style>img{width:640px;height:360px;object-fit:cover;filter:blur(30px) saturate(1.15)}</style><img id="art"><script>'+source+'</script>');});
(async()=>{
 await Promise.all([new Promise(r=>secondary.listen(0,'127.0.0.1',r)),new Promise(r=>server.listen(0,'127.0.0.1',r))]);
 const results=[];
 for(const mode of ['default','software-enabled']){
  const browser=await chromium.launch({executablePath:process.env.LT_CHROMIUM || undefined,args:['--no-sandbox',...(mode==='software-enabled'?['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
  try{
   const p=await browser.newPage();await p.goto('http://127.0.0.1:'+server.address().port);
   const result=await p.evaluate(async({mode,cross})=>{
     const img=document.querySelector('img'),c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#2277bb';g.fillRect(0,0,256,256);g.fillStyle='#ff2288';g.fillRect(0,0,128,128);
     img.src=c.toDataURL();await img.decode();
     const gl=document.createElement('canvas').getContext('webgl2'),dbg=gl?.getExtension('WEBGL_debug_renderer_info'),a=await navigator.gpu?.requestAdapter().catch(()=>null);
     const info={secure:isSecureContext,webgpu:!!navigator.gpu,adapter:a?.info?.architecture||null,fallback:a?.info?.isFallbackAdapter??null,webgl:!!gl,renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null};gl?.getExtension('WEBGL_lose_context')?.loseContext();
     const tests={};
     for(const backend of ['webgl2','webgpu']){
       const result=await LTArtworkGPU.render(img,{backend,allowSoftware:mode==='software-enabled'});
       tests[backend]=result?.output?{center:[...result.output.getContext('2d').getImageData(80,45,1,1).data],bytes:result.bytes,ms:result.ms}:result;
     }
     // The real image is not hidden by a failed GPU render.
     img.src=cross;await img.decode();const rejected=await LTArtworkGPU.render(img,{backend:'webgl2'});
     const crossOriginRejected=!!rejected?.error&&img.style.visibility!=='hidden';
     img.hidden=true;const hiddenSkipped=(await LTArtworkGPU.render(img,{backend:'webgl2'}))===null;
     return {mode,info,tests,crossOriginRejected,hiddenSkipped};
   },{mode,cross:'http://127.0.0.1:'+secondary.address().port+'/image.png'});
   results.push(result);console.log(JSON.stringify(result));assert.ok(result.crossOriginRejected);assert.ok(result.hiddenSkipped);assert.ok(result.tests.webgl2.center?.[3]>0||result.tests.webgl2.error);if(mode==='default')assert.ok(result.tests.webgl2.center?.[3]>0);
   assert.ok(result.tests.webgpu.error||result.tests.webgpu.center?.[3]>0);
  }finally{await browser.close();}
 }
 fs.writeFileSync(__dirname+'/results/compatibility.json',JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{server.close();secondary.close();});
