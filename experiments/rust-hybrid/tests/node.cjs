'use strict';
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict'), {Worker}=require('node:worker_threads'),crypto=require('node:crypto'),vm=require('node:vm');
const here=path.resolve(__dirname,'..'),root=path.resolve(here,'../..');
const source=fs.readFileSync(path.join(here,'worker.js'),'utf8');
const b64=fs.readFileSync(path.join(here,'target/wasm32-unknown-unknown/release/liquidtouch_hybrid.wasm')).toString('base64');
const bundle=JSON.parse(fs.readFileSync(path.join(here,'dist/LiquidTouch-Hybrid-Experimental.json')));
const baseline=JSON.parse(fs.readFileSync(path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json')));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
assert.equal(hash(bundle.javascript+'\0'+bundle.css),bundle.integrity);assert.equal(bundle.css,baseline.css+fs.readFileSync(path.join(here,'motion-r2.css'),'utf8'));
new vm.Script(bundle.javascript);
const protocol=baseline.javascript.slice(baseline.javascript.indexOf('// Release ordering'),baseline.javascript.indexOf('// LiquidTouch 2.0.0-alpha.3'));
const box={module:{exports:{}}};vm.runInNewContext(protocol,box);
assert.equal(box.module.exports.compareReleases(bundle,baseline),1);
assert.ok(Buffer.byteLength(JSON.stringify(bundle))<1200000);
console.log('PASS original CSS plus motion-only rules, bundle integrity, parse and original loader release ordering');
const rows=Array.from({length:10000},(_,i)=>['Fictional '+i+(i%5===0?' 🔍 Needle':''),['İzmir','Örbit','أغنية','東京','\ud800 lone'][i%5],'Album '+i%412,Date.UTC(2026,11,1)-i*60000]);
const oldLabel=r=>(r[0]+' '+r[1]+' '+r[2]+' '+new Date(r[3]).toLocaleString()+' '+new Date(r[3]).toLocaleDateString('sv-SE')).toLocaleLowerCase();
const queries=['needle','örbit','2026-12-01','أغنية','東京','\ud800','missing','i','', 'album 42'].map(q=>q.toLocaleLowerCase());
const t=performance.now(), labels=rows.map(oldLabel), originalIndexMs=performance.now()-t;
const originalScan=queries.map(q=>{const t=performance.now();const expected=[];for(let n=0;n<labels.length;n++)if(labels[n].includes(q))expected.push(n);return {expected,ms:performance.now()-t};});
async function run(wasm){
 const w=new Worker("const {parentPort}=require('node:worker_threads');global.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};"+source+'\nhybridHistoryWorker('+JSON.stringify(wasm)+');parentPort.on("message",data=>self.onmessage({data}));',{eval:true});
 try{
  const times=[], workers=[];let backend;
  for(let i=0;i<queries.length;i++){
   const t=performance.now();const data=await new Promise((resolve,reject)=>{w.once('message',resolve);w.once('error',reject);w.postMessage({id:i,version:0,query:queries[i],rows:i===0?rows:undefined});});
   times.push(performance.now()-t);workers.push(data.workerMs);
   assert.deepEqual([...data.indices],originalScan[i].expected);
   backend=data.backend;
  }
  // New generation must replace the entire index; a missing generation is rejected.
  const data=await new Promise(resolve=>{w.once('message',resolve);w.postMessage({id:12,version:1,query:'needle',rows:[['needle','test','test',0]]});});
  assert.deepEqual([...data.indices],[0]);
  const invalid=await new Promise(resolve=>{w.once('message',resolve);w.postMessage({id:13,version:2,query:'needle'});});
  assert.equal(invalid.error,true);
  return {backend,firstRoundTripMs:times[0],warmRoundTripMean:times.slice(1).reduce((a,b)=>a+b,0)/(times.length-1),warmWorkerMean:workers.slice(1).reduce((a,b)=>a+b,0)/(workers.length-1)};
 }finally{await w.terminate();}
}
(async()=>{
 const rust=await run(b64), fallback=await run('not a wasm module');
 assert.equal(rust.backend,'rust-wasm');assert.equal(fallback.backend,'worker-js');
 console.log('PASS Rust and JavaScript worker ordered search parity, Unicode/date cases, generation replacement and malformed request');
 const result={locale:Intl.DateTimeFormat().resolvedOptions().locale,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,rows:rows.length,originalIndexMs,cachedJsMean:originalScan.reduce((a,b)=>a+b.ms,0)/queries.length,rust,fallback};
 console.log(JSON.stringify(result));fs.writeFileSync(path.join(here,'benchmark-'+result.locale+'.json'),JSON.stringify(result,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
