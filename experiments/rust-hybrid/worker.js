// Generated into the runtime as an inline worker, with module bytes embedded.
// No fetch, external binaries, account tokens, or new storage.
function hybridHistoryWorker(wasmBase64) {
  const MAX_ROWS=10000, MAX_UNITS=4000000, MAX_QUERY=600;
  let generation=-1, texts=[], kernel=null, load=null, backend='worker-js';
  const formatDate = new Intl.DateTimeFormat(undefined,{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
  const formatISO = new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'numeric',day:'numeric'});
  function label(row) {
    const date=new Date(row[3]);
    const local=Number.isNaN(date.valueOf())?'Invalid Date':formatDate.format(date);
    const iso=Number.isNaN(date.valueOf())?'Invalid Date':formatISO.format(date);
    return (row[0]+' '+row[1]+' '+row[2]+' '+local+' '+iso).toLocaleLowerCase();
  }
  async function getKernel() {
    if(!load)load=(async()=>{
      try {
        const bytes=Uint8Array.from(atob(wasmBase64),c=>c.charCodeAt(0));
        return (await WebAssembly.instantiate(bytes,{})).instance.exports;
      }catch{return null;}
    })();
    return load;
  }
  function pack(kernel, strings) {
    let units=0;
    for(const s of strings){units+=s.length;if(units>MAX_UNITS)return false;}
    if(!kernel || !kernel.prepare(units,strings.length))return false;
    const buffer=kernel.memory.buffer, text=new Uint16Array(buffer,kernel.text_ptr(),units), ends=new Uint32Array(buffer,kernel.ends_ptr(),strings.length);
    let at=0;for(let i=0;i<strings.length;i++){const s=strings[i];for(let j=0;j<s.length;j++)text[at++]=s.charCodeAt(j);ends[i]=at;}
    return true;
  }
  function lookup(query) {
    if(kernel && backend==='rust-wasm' && query.length<=MAX_QUERY){
      const dest=new Uint16Array(kernel.memory.buffer,kernel.query_ptr(),MAX_QUERY);
      for(let i=0;i<query.length;i++)dest[i]=query.charCodeAt(i);
      const count=kernel.search(query.length);
      if(count>=0 && count<=texts.length)return new Uint32Array(kernel.memory.buffer,kernel.matches_ptr(),count).slice();
      backend='worker-js';
    }
    const indices=[];for(let i=0;i<texts.length;i++)if(texts[i].includes(query))indices.push(i);
    return Uint32Array.from(indices);
  }
  // Worker messages are serialized, including the asynchronous WASM initialization.
  let chain=Promise.resolve();
  self.onmessage=({data})=>{
    chain=chain.then(async()=>{
      const {id,version,rows,query}=data;
      try {
        const start=performance.now();
        if(version!==generation) {
          if(!Array.isArray(rows)||rows.length>MAX_ROWS)throw Error('Missing/bounded index');
          texts=rows.map(label);
          kernel=await getKernel();
          backend=kernel && pack(kernel,texts)?'rust-wasm':'worker-js';
          generation=version;
        }
        const indices=lookup(query);
        self.postMessage({id,version,indices,backend,workerMs:performance.now()-start},[indices.buffer]);
      }catch{self.postMessage({id,version,error:true});}
    });
  };
}
