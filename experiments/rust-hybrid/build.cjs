'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), vm=require('node:vm');
const here=__dirname, root=path.resolve(here,'../..');
const basePath=path.join(root,'beta/LiquidTouch-Update-v2.0.0-alpha.3-r4.json');
const base=JSON.parse(fs.readFileSync(basePath,'utf8'));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
if(hash(base.javascript+'\0'+base.css)!==base.integrity || base.integrity!=='f8b0c128842ea4725e4ed1770badf5de711fe8db3811c28bec68dba119e9e708')throw Error('Baseline mismatch');
const wasm=fs.readFileSync(path.join(here,'target/wasm32-unknown-unknown/release/liquidtouch_hybrid.wasm'));
new WebAssembly.Module(wasm);
let js=base.javascript;
function replace(from,to) { if(js.split(from).length!==2)throw Error('Expected exactly one patch target: '+from.slice(0,120));js=js.replace(from,()=>to); }
const version='2.0.0-alpha.4', build='2026-12-31-alpha.4.r2-renderer';
replace('const VERSION = "2.0.0-alpha.3";','const VERSION = "'+version+'";');
replace('const BUILD = "2026-12-04-alpha.3.r4";','const BUILD = "'+build+'";');
replace('  const LIVE_REPLACEMENT=', '  const HYBRID_WASM='+JSON.stringify(wasm.toString('base64'))+';\n'+fs.readFileSync(path.join(here,'worker.js'),'utf8')+'\n'+fs.readFileSync(path.join(here,'bridge.js'),'utf8')+'\n  const LIVE_REPLACEMENT=');
for(const line of [
  'this.playHistory=uniqueBy([...plan.history.rows,...pending],row=>row.id).sort((a,b)=>b.at-a.at);',
  'this.playHistory=[...merged.values()].sort((a,b)=>b.at-a.at);',
  'const removed=this.playHistory.splice(limit),ids=new Set(removed.map(row=>row.id));',
  'this.playHistory=this.playHistory.filter(row=>!ids.has(row.id));',
  'Object.assign(latest,entry);',
  'this.playHistory.unshift(row);'
])replace(line,line+'this.hybridHistory?.invalidate();');
replace(`      const rows=this.playHistory.filter(row=>\`\${row.title} \${row.artist} \${row.album} \${new Date(row.at).toLocaleString()} \${new Date(row.at).toLocaleDateString('sv-SE')}\`.toLocaleLowerCase().includes(query));`,`
      const serial=this.historyRenderSerial=(this.historyRenderSerial||0)+1;
      if(!query){this.hybridHistory?.stop();this.paintHistory(this.playHistory,query);return;}
      this.hybridHistory ||= new HybridHistorySearch();
      const result=this.hybridHistory.find(this.playHistory,query);
      if(!result){this.hybridHistory.stop();this.paintHistory(this.filterHistoryFallback(query),query);return;}
      const list=this.$('lt-history-list');list.setAttribute('aria-busy','true');list.inert=true;
      this.$('lt-history-count').textContent='Searching listening history…';
      void result.then(rows=>{
        if(this.destroyed || serial!==this.historyRenderSerial)return;
        this.paintHistory(rows ?? this.filterHistoryFallback(query),query);
      });
    }
    filterHistoryFallback(query) {
      // Cached Intl formatter instances give exactly the original local date labels.
      // They avoid constructing an Intl object for every row on every query.
      this.hybridLocalDate ||= new Intl.DateTimeFormat(undefined,{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
      this.hybridISODate ||= new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'numeric',day:'numeric'});
      return this.playHistory.filter(row=>{
        const date=new Date(row.at), valid=!Number.isNaN(date.valueOf());
        const local=valid?this.hybridLocalDate.format(date):'Invalid Date';
        const iso=valid?this.hybridISODate.format(date):'Invalid Date';
        return \`\${row.title} \${row.artist} \${row.album} \${local} \${iso}\`.toLocaleLowerCase().includes(query);
      });
    }
    paintHistory(rows,query) {
      const target=this.$('lt-history-list');target.inert=false;target.removeAttribute('aria-busy');`);
replace("const all=[liked,...this.libraryEntities.values()].filter((item,i,rows)=>rows.findIndex(r=>r.uri===item.uri)===i);",
"const seen=new Set();const all=[liked,...this.libraryEntities.values()].filter(item=>{if(seen.has(item.uri))return false;seen.add(item.uri);return true;});");
replace("const visible=all.filter(entry=>(this.libraryFilter==='all' || entry.type===this.libraryFilter || this.libraryFilter==='playlist' && entry.type==='collection') && \`\${entry.title} \${entry.subtitle}\`.toLocaleLowerCase().includes(this.libraryQuery.toLocaleLowerCase()));",
"const query=this.libraryQuery.toLocaleLowerCase();const visible=all.filter(entry=>(this.libraryFilter==='all' || entry.type===this.libraryFilter || this.libraryFilter==='playlist' && entry.type==='collection') && (!query || \`\${entry.title} \${entry.subtitle}\`.toLocaleLowerCase().includes(query)));");
replace('      if(dialog===this.utility){this.utilityToken++;','      if(dialog===this.historyPage){this.historyRenderSerial=(this.historyRenderSerial||0)+1;this.hybridHistory?.stop();}\n      if(dialog===this.utility){this.utilityToken++;');
replace('      this.destroyed = true;','      this.hybridHistory?.stop();\n      this.destroyed = true;');
replace('historyItems:this.playHistory.length,','historyItems:this.playHistory.length,hybridHistoryBackend:this.hybridHistory?.backend || "not used",hybridHistoryWorkerActive:Boolean(this.hybridHistory?.worker),hybridHistoryWorkerMs:this.hybridHistory?.workerMs ?? null,');
require('./optimize.cjs')(replace);
require('./optimize-r2.cjs')(replace);
new vm.Script(js);
const css=base.css+fs.readFileSync(path.join(here,'motion-r2.css'),'utf8');
const bundle={...base,version,revision:2,build,released:'2026-12-31',summary:['Single-page swipes and lighter glass during transitions; full glass restored immediately afterward.','Bounded detached pages, smaller initial card batches and artwork caches; all content remains accessible.','Original Spotify/Spicetify integration, settings and update channel retained.'],notes:'Alpha 4 Revision 2 – renderer and memory optimization Preview. Based on owner mini-PC feedback. Lightweight page transitions are enabled by default and can be disabled in Settings → Appearance & glass. Settled layout and glass styling preserved; Show more expands large collections. See beta/LiquidTouch-Alpha4-r2-validation.md for controlled measurements and limitations.',javascript:js,css,integrity:hash(js+'\0'+css)};
const out=path.join(here,'dist');fs.mkdirSync(out,{recursive:true});
const json=JSON.stringify(bundle)+'\n';if(Buffer.byteLength(json)>1200000 || js.length>800000)throw Error('Loader size limit exceeded');
fs.writeFileSync(path.join(out,'LiquidTouch-Hybrid-Experimental.json'),json);
console.log({version,build,wasmBytes:wasm.length,packageBytes:Buffer.byteLength(json),sha256:hash(json),cssUnchanged:bundle.css===base.css});
