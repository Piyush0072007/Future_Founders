import {event} from '../config/event';
import {createBriefDraw} from './briefs';
import {requestPhysicsShake} from './bowl-bridge';

export const BOWL_DRAW_MS = 1650;
export function initFishbowl(){
  const bowl = document.querySelector<HTMLButtonElement>('#fishbowl');
  const brief = document.querySelector<HTMLElement>('#brief-text');
  const action = document.querySelector<HTMLElement>('#bowl-action');
  const paper = document.querySelector<HTMLElement>('#brief-slip-text');
  if(!bowl || !brief || !action || !paper) return;
  const next = createBriefDraw(event.briefs.length);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  let timer = 0;
  let finishDraw: (()=>void) | null = null;
  let raf = 0;
  let pending: {x:number;y:number} | null = null;
  const resetPointer = () => {
    pending = null;
    if(raf) cancelAnimationFrame(raf);
    raf = 0;
    delete bowl.dataset.exploring;
    ['--bowl-x','--bowl-y','--bowl-tilt','--pick-x','--pick-y'].forEach(key=>bowl.style.removeProperty(key));
  };
  const applyPointer = () => {
    raf = 0;
    if(!pending || motion.matches || bowl.classList.contains('drawing')) return;
    const {x,y} = pending;
    bowl.dataset.exploring = '';
    bowl.style.setProperty('--bowl-x', (x*100).toFixed(1)+'%');
    bowl.style.setProperty('--bowl-y', (y*100).toFixed(1)+'%');
    bowl.style.setProperty('--bowl-tilt', ((x-.5)*9).toFixed(2)+'deg');
    // Keep the highlight inside the bowl's approximate ball-filled area.
    bowl.style.setProperty('--pick-x', (30+x*40).toFixed(1)+'%');
    bowl.style.setProperty('--pick-y', (44+y*25).toFixed(1)+'%');
  };
  bowl.addEventListener('pointermove', e=>{
    if(e.pointerType !== 'mouse' || !pointer.matches || motion.matches || bowl.classList.contains('drawing')) return;
    const r = bowl.getBoundingClientRect();
    if(!r.width || !r.height) return;
    pending = {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};
    if(!raf) raf = requestAnimationFrame(applyPointer);
  });
  bowl.addEventListener('pointerleave',()=>{if(!bowl.classList.contains('drawing')) resetPointer()});
  motion.addEventListener?.('change',()=>{if(motion.matches){finishDraw?.();resetPointer()}});
  bowl.style.setProperty('--bowl-draw-duration', BOWL_DRAW_MS+'ms');
  bowl.addEventListener('click',()=>{
    if(bowl.classList.contains('drawing')) return;
    const index = next();
    const selected = event.briefs[index];
    // The paper and the accessible text below must share the same selected brief.
    // Update the paper before the unfolding animation starts.
    delete bowl.dataset.drawn;
    paper.textContent = selected;
    const update = () => {
      clearTimeout(timer);
      finishDraw=null;
      brief.textContent = '“'+selected+'”';
      bowl.dataset.drawn = '';
      action.textContent = 'Draw another brief';
      bowl.classList.remove('drawing');
      delete bowl.dataset.physicsDraw;
      bowl.removeAttribute('aria-busy');
      // Re-trigger the short text reveal even if the same animation ran before.
      if(!motion.matches && typeof brief.animate==='function'){
        brief.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:500,easing:'cubic-bezier(.16,1,.3,1)'});
      }
      resetPointer();
    };
    if(motion.matches) {update();return;}
    if(raf){cancelAnimationFrame(raf);raf=0;applyPointer();}
    bowl.classList.add('drawing');
    bowl.setAttribute('aria-busy','true');
    // A listener acknowledges only when a visible physics scene is ready.
    // A missing, loading, or failed scene leaves the original CSS draw intact.
    if(requestPhysicsShake(bowl)) bowl.dataset.physicsDraw = '';
    action.textContent = 'Drawing your brief…';
    finishDraw=update;
    timer = window.setTimeout(update,BOWL_DRAW_MS);
  });
}
