'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {build}=require('./candidate.cjs');
const source=fs.readFileSync(__dirname+'/probe.js','utf8');
const original=build('base'),candidate=build('modal-focus');
const animation=s=>s.slice(s.indexOf('    animatePlayerReveal(target,duration=300,close=false,'),s.indexOf('    preparePlayer(start=0)'));
assert.equal(animation(original.js),animation(candidate.js));assert.equal(original.css,candidate.css);
new Function(candidate.js);
let t=0,fail=false,controller,previous,doc;
function element(){
 const attrs=new Set();
 return {isConnected:true,inert:false,open:false,modal:false,removed:false,
 hasAttribute:a=>attrs.has(a),setAttribute:a=>attrs.add(a),removeAttribute:a=>attrs.delete(a),
 focus(){doc.activeElement=this},contains(){return false},matches(){return this.modal},
 showModal(){if(fail)throw Error('native failure');this.open=true;this.modal=true;this.saved=doc.activeElement;(this.hasAttribute('autofocus')?this:this.button||this).focus()},
 show(){this.showModal();this.modal=false},close(){this.open=false;this.modal=false;this.saved?.focus()},
 remove(){this.removed=true},querySelector(){return this.button||null}};
}
previous=element();doc={activeElement:previous,body:{offsetHeight:600,append(){}},querySelector:()=>controller?.nowPlaying.modal?controller.nowPlaying:null,createElement:element};
const player=element();player.button=element();player.button.setAttribute('autofocus','');
const a=element(),b=element();b.inert=true;
controller={enabled:true,nowPlaying:player,main:a,library:b};
const context=vm.createContext({document:doc,performance:{now:()=>++t},getComputedStyle:()=>({visibility:'hidden'}),LiquidTouchController:function(){},window:{}});
vm.runInContext(source+'\nltExperimentController=globalController;',Object.assign(context,{globalController:controller}));
const probe=context.window.__ltRendererExperiment;
for(const mode of ['player','player-preflush','player-focus','minimal-modal','player-nonmodal','player-preinert']){
 const result=probe.modalIsolation(mode);
 assert.equal(result.restored,true,mode);assert.equal(result.native_modal,mode!=='player-nonmodal');assert.equal(result.expected_focus,true);
 assert.equal(player.open,false);assert.equal(a.inert,false);assert.equal(b.inert,true);assert.equal(player.hasAttribute('autofocus'),false);assert.equal(player.button.hasAttribute('autofocus'),true);
 if(mode==='player-preinert')assert.equal(result.hidden_roots,2);
}
fail=true;
for(const mode of ['player-focus','player-preinert']){
 assert.throws(()=>probe.modalIsolation(mode),/native failure/);
 assert.equal(a.inert,false);assert.equal(b.inert,true);assert.equal(player.hasAttribute('autofocus'),false);assert.equal(player.button.hasAttribute('autofocus'),true);
}
fail=false;player.open=true;assert.throws(()=>probe.modalIsolation('player'),/MODAL_PROBE_NOT_READY/);player.open=false;
console.log('PASS: modal variants retain original animation/CSS, focus and original inert values restored on success and native opening failure. Mock DOM only.');
