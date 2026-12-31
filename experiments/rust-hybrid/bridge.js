// Only instantiated on a large, nonempty, visible history search. No idle worker.
class HybridHistorySearch {
  constructor() {
    this.generation=0; this.sent=-1; this.id=0; this.backend='not used';
  }
  invalidate(){this.generation++;}
  stop() {
    this.worker?.terminate();this.worker=null;this.sent=-1;
    clearTimeout(this.timer);this.pending?.resolve(null);this.pending=null;
  }
  find(rows,query) {
    if(rows.length<1024 || rows.length>10000 || !query || this.disabled)return null;
    const version=this.generation;
    try {
      if(!this.worker){
        const source='('+hybridHistoryWorker.toString()+')('+JSON.stringify(HYBRID_WASM)+');';
        const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        try{this.worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
        this.worker.onerror=()=>{this.disabled=true;this.backend='main-js fallback';this.stop();};

      }
      // Keep only the newest query; a queued result cannot repaint another query.
      this.pending?.resolve(null);clearTimeout(this.timer);
      const id=++this.id;
      const snapshot=this.sent===version?undefined:rows.map(r=>[String(r.title),String(r.artist),String(r.album),r.at]);
      this.sent=version;
      return new Promise(resolve=>{
        this.pending={id,resolve,rows};
        // The current request owns its row mapping.
        this.worker.onmessage=({data})=>{
          const p=this.pending;if(data.id!==p?.id)return;
          clearTimeout(this.timer);this.pending=null;
          if(data.error || data.version!==this.generation || !(data.indices instanceof Uint32Array)){this.sent=-1;p.resolve(null);return;}
          if(data.indices.some(i=>i>=p.rows.length)){this.sent=-1;p.resolve(null);return;}
          this.backend=data.backend;this.workerMs=data.workerMs;
          p.resolve(Array.from(data.indices,i=>p.rows[i]));
        };
        this.timer=setTimeout(()=>{this.disabled=true;this.backend='main-js fallback';this.stop();},5000);
        try{this.worker.postMessage({id,version,rows:snapshot,query});}catch{this.disabled=true;this.backend='main-js fallback';this.stop();}
      });
    }catch{this.disabled=true;this.backend='main-js fallback';this.stop();return null;}
  }
}
