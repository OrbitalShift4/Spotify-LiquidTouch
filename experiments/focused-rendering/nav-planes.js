/* Two fixed-color layers, composed with complementary opacity in an isolated
   group. plus-lighter adds premultiplied glyph alpha instead of drawing the
   same antialiased edge twice with standard source-over. Original button and
   icon wrapper remain live (including existing icon motion and hit targets). */
class LTNavPlanes {
 constructor(){this.entries=new Map();this.supported=CSS.supports('mix-blend-mode','plus-lighter');}
 init(button){
  const icon=button.querySelector('.lt-icon'),svg=icon?.querySelector('svg'),label=button.querySelector(':scope > span:not(.lt-icon)');
  if(!svg||!label||label.children.length)return null;
  const iconActive=svg.cloneNode(true),labelBase=document.createElement('span'),labelActive=document.createElement('span');
  labelBase.textContent=label.textContent;labelActive.textContent=label.textContent;
  iconActive.setAttribute('aria-hidden','true');labelActive.setAttribute('aria-hidden','true');
  svg.classList.add('lt-nav-plane','lt-nav-plane-base');iconActive.classList.add('lt-nav-plane','lt-nav-plane-active');
  labelBase.className='lt-nav-plane lt-nav-plane-base';labelActive.className='lt-nav-plane lt-nav-plane-active';
  icon.classList.add('lt-nav-plane-pair');label.classList.add('lt-nav-plane-pair','lt-nav-label-pair');
  label.replaceChildren(labelBase,labelActive);icon.append(iconActive);
  return {icon,label,svg,iconActive,labelBase,labelActive,last:null};
 }
 restore(button,e){
  e.iconActive.remove();e.svg.classList.remove('lt-nav-plane','lt-nav-plane-base');e.svg.style.removeProperty('opacity');
  e.icon.classList.remove('lt-nav-plane-pair');e.label.classList.remove('lt-nav-plane-pair','lt-nav-label-pair');e.label.textContent=e.labelBase.textContent;
  this.entries.delete(button);
 }
 update(buttons,index,lowMemory){
  for(let i=0;i<buttons.length;i++){
   const b=buttons[i],weight=Math.max(0,1-Math.abs(index-i));
   let e=this.entries.get(b);
   if(!this.supported||lowMemory){
    if(e)this.restore(b,e);
    b.style.setProperty('--lt-nav-weight',String(weight));continue;
   }
   if(!e){e=this.init(b);if(e)this.entries.set(b,e);}
   if(!e){b.style.setProperty('--lt-nav-weight',String(weight));continue;}
   const current=b.getAttribute("aria-current")==="page";if(e.last===weight&&e.current===current)continue;
   e.last=weight;e.current=current;
   e.svg.style.opacity=String(1-weight);e.iconActive.style.opacity=String(weight);
   e.labelBase.style.opacity=String(current?1:1-weight);e.labelActive.style.opacity=String(current?0:weight);
  }
 }
}
