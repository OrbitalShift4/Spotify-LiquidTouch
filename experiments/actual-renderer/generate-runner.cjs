'use strict';
const {build}=require('./candidate.cjs'),fs=require('fs'),crypto=require('crypto'),zlib=require('zlib'),path=require('path');
const variants=['base','local-colors','player-prep','player-paint','player-focused','refined','modal-focus'];
let payload='@{\n';
for(const name of variants){
 const {js,css}=build(name),mark='// LiquidTouch 2.0.0-alpha.3 — MIT. Application source for the bundled runtime.';
 const start=js.indexOf(mark);if(start<0)throw Error('runtime entry marker missing');
 const raw=Buffer.from(js.slice(start),'utf8');new Function(raw.toString());
 const gzip=zlib.gzipSync(raw,{level:9}),hash=crypto.createHash('sha256').update(raw).digest('hex');
 if(!zlib.gunzipSync(gzip).equals(raw))throw Error('gzip roundtrip mismatch');
 payload+="    '"+name+"' = @{gzip='"+gzip.toString('base64')+"';sha256='"+hash+"';css='"+css.replaceAll("'","''")+"'}\n";
}
payload+='}';
const template=fs.readFileSync(path.join(__dirname,'runner.template.ps1'),'utf8');if(template.split('__PAYLOADS__').length!==2)throw Error('payload marker mismatch');
const result='\uFEFF'+template.replace('__PAYLOADS__',payload).replace(/\r?\n/g,'\r\n');
const dest=process.argv[2]||path.join(__dirname,'LiquidTouch-Renderer-Experiment.ps1');
fs.writeFileSync(dest,result);console.log(dest,Buffer.byteLength(result));
