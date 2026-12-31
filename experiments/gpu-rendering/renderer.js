/* Isolated experiment: cache the two artwork blur surfaces, not the DOM.
 * The source image remains present and the normal CSS path stays available.
 * No screenshot APIs, network requests, access tokens or cross-origin bypass.
 */
window.LTArtworkGPU=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  // Same object-fit:cover crop at a candidate working resolution.
  function source(image,w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d'),s=Math.max(w/image.naturalWidth,h/image.naturalHeight),iw=image.naturalWidth*s,ih=image.naturalHeight*s;
    ctx.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);return c;
  }
  const glVert=`#version 300 es
  out vec2 uv;
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const glFrag=`#version 300 es
  precision highp float;
  in vec2 uv;out vec4 col;uniform sampler2D tex;uniform vec2 stepUV;uniform float sigma;uniform float sat;uniform int radius;
  vec4 sampleAt(vec2 p){if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return vec4(0);return texture(tex,p);}
  void main(){vec4 acc=vec4(0);float total=0.;
    for(int i=-96;i<=96;i++){if(abs(i)>radius)continue;float f=float(i);float weight=exp(-.5*f*f/(sigma*sigma));acc+=weight*sampleAt(uv+stepUV*f);total+=weight;}
    vec4 c=acc/total;float l=dot(c.rgb,vec3(.213,.715,.072));c.rgb=mix(vec3(l),c.rgb,sat);col=clamp(c,0.,1.);
  }`;
  function makeGL(canvas){
    const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true,depth:false,stencil:false});
    if(!gl)throw Error('WebGL2 unavailable');
    function shader(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
    const vs=shader(gl.VERTEX_SHADER,glVert),fs=shader(gl.FRAGMENT_SHADER,glFrag),p=gl.createProgram();
    gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.deleteShader(vs);gl.deleteShader(fs);
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(p);
    const u=Object.fromEntries(['tex','stepUV','sigma','sat','radius'].map(k=>[k,gl.getUniformLocation(p,k)]));
    let textures=[],fb=null;
    function clear(){for(const t of textures)gl.deleteTexture(t);textures=[];if(fb)gl.deleteFramebuffer(fb);fb=null;}
    return {name:'webgl2',draw(src,sigma,sat){
      clear();const w=src.width,h=src.height;canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      const mk=()=>{const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t;};
      const a=mk();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,src);
      const b=mk();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,b,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('incomplete framebuffer');
      gl.uniform1i(u.tex,0);gl.uniform1i(u.radius,Math.min(96,Math.ceil(3*sigma)));gl.uniform1f(u.sigma,sigma);
      gl.bindTexture(gl.TEXTURE_2D,a);gl.uniform2f(u.stepUV,1/w,0);gl.uniform1f(u.sat,1);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,b);gl.uniform2f(u.stepUV,0,1/h);gl.uniform1f(u.sat,sat);gl.drawArrays(gl.TRIANGLES,0,3);gl.finish();
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL blur failed');clear();
    },destroy(){clear();gl.deleteVertexArray(vao);gl.deleteProgram(p);gl.getExtension('WEBGL_lose_context')?.loseContext();}};
  }
  const wgsl=`
  struct Params{stepUV:vec2f,sigma:f32,sat:f32,radius:i32,pad0:i32,pad1:i32,pad2:i32}
  @group(0) @binding(0) var tex:texture_2d<f32>;
  @group(0) @binding(1) var smp:sampler;
  @group(0) @binding(2) var<uniform> p:Params;
  struct V{@builtin(position) pos:vec4f,@location(0) uv:vec2f}
  @vertex fn vs(@builtin(vertex_index) i:u32)->V{var v:V;let xy=vec2f(f32((i<<1u)&2u),f32(i&2u));v.pos=vec4f(xy*2.-1.,0.,1.);v.uv=vec2f(xy.x,1.-xy.y);return v;}
  @fragment fn fs(v:V)->@location(0) vec4f{var acc=vec4f(0);var total=0.;
    for(var i:i32=-96;i<=96;i++){if(abs(i)>p.radius){continue;}let f=f32(i);let weight=exp(-.5*f*f/(p.sigma*p.sigma));let uv=v.uv+p.stepUV*f;
      let c=textureSampleLevel(tex,smp,uv,0.);if(all(uv>=vec2f(0))&&all(uv<=vec2f(1))){acc+=weight*c;}total+=weight;
    }var c=acc/total;let l=dot(c.rgb,vec3f(.213,.715,.072));c=vec4f(mix(vec3f(l),c.rgb,p.sat),c.a);return clamp(c,vec4f(0),vec4f(1));}`;
  async function makeGPU(canvas,allowSoftware=false){
    const a=await navigator.gpu?.requestAdapter();if(!a||(!allowSoftware&&a.info?.isFallbackAdapter))throw Error('WebGPU adapter unavailable or software');
    const d=await a.requestDevice();const ctx=canvas.getContext('webgpu');if(!ctx){d.destroy();throw Error('no WebGPU canvas');}
    const format=navigator.gpu.getPreferredCanvasFormat(),mod=d.createShaderModule({code:wgsl});
    const compilation=await mod.getCompilationInfo();const shaderErrors=compilation.messages.filter(m=>m.type==='error');if(shaderErrors.length){d.destroy();throw Error(shaderErrors.map(m=>m.message).join('; '));}
    const pipe=f=>d.createRenderPipelineAsync({layout:'auto',vertex:{module:mod,entryPoint:'vs'},fragment:{module:mod,entryPoint:'fs',targets:[{format:f}]},primitive:{topology:'triangle-list'}});
    const p1=await pipe('rgba8unorm'),p2=await pipe(format),smp=d.createSampler({magFilter:'linear',minFilter:'linear'});let lost=false,lossMessage='';d.lost.then(info=>{lost=true;lossMessage=info.message;});
    return {name:'webgpu',async draw(src,sigma,sat){
      if(lost)throw Error('device lost: '+lossMessage);const w=src.width,h=src.height;canvas.width=w;canvas.height=h;ctx.configure({device:d,format,alphaMode:'premultiplied'});
      const a=d.createTexture({size:[w,h],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
      const b=d.createTexture({size:[w,h],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
      const buffers=[];d.pushErrorScope('validation');
      try{
        d.queue.copyExternalImageToTexture({source:src},{texture:a},{width:w,height:h});
        const enc=d.createCommandEncoder();
        function pass(p,input,output,dx,dy,s){
          const ab=new ArrayBuffer(32),f=new Float32Array(ab),i=new Int32Array(ab);f.set([dx,dy,sigma,s]);i[4]=Math.min(96,Math.ceil(3*sigma));const u=d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});buffers.push(u);d.queue.writeBuffer(u,0,ab);
          const group=d.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:input.createView()},{binding:1,resource:smp},{binding:2,resource:{buffer:u}}]});
          const rp=enc.beginRenderPass({colorAttachments:[{view:output,loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:0}}]});rp.setPipeline(p);rp.setBindGroup(0,group);rp.draw(3);rp.end();
        }
        pass(p1,a,b.createView(),1/w,0,1);pass(p2,b,ctx.getCurrentTexture().createView(),0,1/h,sat);d.queue.submit([enc.finish()]);await d.queue.onSubmittedWorkDone();
      }finally{for(const u of buffers)u.destroy();a.destroy();b.destroy();const err=await d.popErrorScope().catch(e=>{throw Error(e.message+'; device loss: '+lossMessage)});if(err)throw Error(err.message);}
    },destroy(){ctx.unconfigure();d.destroy();}};
  }
  async function render(image,{backend='webgpu',scale=0.25,allowSoftware=false}={}){
    const style=getComputedStyle(image),rect={width:image.clientWidth,height:image.clientHeight},m=style.filter.match(/blur\(([\d.]+)px\) saturate\(([\d.]+)\)/);
    if(!m||style.display==='none'||image.hidden||!image.complete||!image.naturalWidth||!rect.width||!rect.height)return null;
    const canvas=document.createElement('canvas'),w=Math.round(rect.width*scale),h=Math.round(rect.height*scale);
    if(!w||!h||w*h>1024*576)return null;
    let engine;const started=performance.now();
    try{
      engine=backend==='webgpu'?await makeGPU(canvas,allowSoftware):makeGL(canvas);
      const src=source(image,w,h);await engine.draw(src,Math.max(.1,+m[1]*scale),+m[2]);
      // A cached 2D canvas uses the same stacking, opacity and transform as
      // the original CSS surface. Copy the GPU result once, then free GPU
      // resources. No per-frame re-upload, readback or shader invocation.
      const output=document.createElement('canvas');output.width=w;output.height=h;output.getContext('2d').drawImage(canvas,0,0);
      Object.assign(output.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',opacity:style.opacity,transform:style.transform,transformOrigin:style.transformOrigin});
      output.setAttribute('aria-hidden','true');output.dataset.ltGpuArtwork=engine.name;
      return {output,backend:engine.name,ms:performance.now()-started,bytes:w*h*4,restore(){output.remove();image.style.removeProperty('visibility');}};
    }catch(e){return {error:String(e?.message||e)};}finally{engine?.destroy();}
  }
  return {render};
})();
