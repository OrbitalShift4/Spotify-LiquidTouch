/* Alternate: one isolated endpoint pair for an entire button, rather than
   separate icon and label pairs. Both copies preserve layout and icon pulse. */
class LTNavGroup {
 constructor(){this.entries=new Map();this.supported=CSS.supports('mix-blend-mode','plus-lighter');}
 init(button){
  const icon=button.querySelector('.lt-icon'),label=button.querySelector(':scope > span:not(.lt-icon)');
  if(!icon||!label||!icon.querySelector('svg'))return null;
  const pair=document.createElement('span'),base=document.createElement('span'),active=document.createElement('span');
  pair.className='lt-nav-group-pair';base.className='lt-nav-group-plane lt-nav-group-base';active.className='lt-nav-group-plane lt-nav-group-active';
  active.setAttribute('aria-hidden','true');active.append(icon.cloneNode(true),label.cloneNode(true));base.append(icon,label);pair.append(base,active);button.append(pair);
  return {pair,base,active,icon,label,last:null};
 }
 restore(b,e){b.append(e.icon,e.label);e.pair.remove();this.entries.delete(b);}
 update(buttons,index,lowMemory){
  for(let i=0;i<buttons.length;i++){
   const b=buttons[i],weight=Math.max(0,1-Math.abs(index-i));let e=this.entries.get(b);
   if(!this.supported||lowMemory){if(e)this.restore(b,e);b.style.setProperty('--lt-nav-weight',String(weight));continue;}
   if(!e){e=this.init(b);if(e)this.entries.set(b,e);}
   if(!e){b.style.setProperty('--lt-nav-weight',String(weight));continue;}
   if(e.last===weight)continue;e.last=weight;e.base.style.opacity=String(1-weight);e.active.style.opacity=String(weight);
  }
 }
}
