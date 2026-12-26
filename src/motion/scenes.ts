import {event,inr} from '../config/event';
import {stageAtMarker} from './stage-state';
import {visibleStageFraction,curtainProgress,FOUNDER_REVEAL_DELAY_MS,FOUNDER_REVEAL_MS} from './founder-reveal';
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The first hero animation must follow the preloader/native transition, even on a cached visit.
export function entryReady():Promise<void> {
  return new Promise(resolve => {
    const root=document.documentElement;
    const preloader=document.querySelector<HTMLElement>('.preloader');
    let observer:MutationObserver|undefined;
    let timeout=0;
    const finish=()=>{observer?.disconnect();window.clearTimeout(timeout);resolve()};
    const check=()=>{if(!root.dataset.transitioning&&(!preloader||preloader.hidden))finish()};
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      observer=new MutationObserver(check);
      observer.observe(root,{attributes:true,attributeFilter:['data-transitioning']});
      if(preloader)observer.observe(preloader,{attributes:true,attributeFilter:['hidden']});
      timeout=window.setTimeout(finish,3200);
      check();
    }));
  });
}

export function animateHeadings(){
  if(reduceMotion())return;
  document.querySelectorAll('h1').forEach(h=>{
    if(h.querySelector('.heading-word'))return;
    let i=0;
    function split(node:Node){
      for(const child of Array.from(node.childNodes)){
        if(child.nodeType===3){
          const words=child.textContent!.split(/(\s+)/);
          child.replaceWith(...words.map(word=>{
            if(!word.trim())return word;
            const span=document.createElement('span');
            span.className='heading-word';
            span.style.setProperty('--delay',i++*.055+'s');
            span.textContent=word;
            return span;
          }));
        }else split(child);
      }
    }
    split(h);
  });
}

// The dial follows the journey. On small screens the three buttons provide a
// usable, in-place preview without pinning the dial on top of reading content.
export function initPitchJourney(){
  const scene=document.querySelector<HTMLElement>('[data-pitch-scene]');
  if(!scene)return;
  const stages=Array.from(scene.querySelectorAll<HTMLElement>('.pitch-stage'));
  const controls=Array.from(scene.querySelectorAll<HTMLButtonElement>('[data-stage-select]'));
  const controlGroup=scene.querySelector<HTMLElement>('.stage-controls');
  const desktop=matchMedia('(min-width:801px) and (min-height:641px)');
  let selected=-1,raf=0,manualUntil=0;
  const update=(i:number)=>{
    const stage=event.stages[i];
    if(!stage||i===selected)return;
    selected=i;
    const set=(sel:string,value:string)=>{const node=scene.querySelector(sel);if(node)node.textContent=value};
    set('[data-stage-index]',`STAGE 0${i+1} / 03`);
    set('[data-stage-time]',String(stage.minutes).padStart(2,'0')+':00');
    set('[data-stage-title]',stage.title);
    scene.querySelector<SVGCircleElement>('.timer-ring')?.style.setProperty('stroke-dashoffset',String(1-stage.minutes/event.stages[0].minutes));
    stages.forEach((stage,n)=>stage.classList.toggle('active',n===i));
    controls.forEach((btn,n)=>btn.setAttribute('aria-pressed',String(n===i)));
  };
  controls.forEach((button,i)=>button.addEventListener('click',()=>{
    update(i);
    if(desktop.matches){
      manualUntil=Date.now()+900;
      stages[i]?.scrollIntoView({block:'center',behavior:reduceMotion()?'auto':'smooth'});
    }
  }));
  if(controlGroup)controlGroup.hidden=false;
  function scroll(){
    raf=0;
    if(!desktop.matches||Date.now()<manualUntil)return;
    const marker=innerHeight*.52;
    update(stageAtMarker(stages.map(stage=>stage.getBoundingClientRect().top),marker));
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(scroll)};
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  update(0);schedule();
}

// A viewport-triggered reveal: scrolling starts the show, not finishes it.
// Once mostly visible, the curtains take their own time to open. Pause if
// the user scrolls away or hides the tab. Replay returns to a centred stage.
export function initFounderReveal(ready:Promise<void>){
  const stageElement=document.querySelector<HTMLElement>('[data-founder-stage]');
  if(!stageElement)return;
  const stage=stageElement;
  // Reserve the actual stacked sticky headers, not a desktop-only pixel guess.
  // Sizing runs even in reduced motion and before the reveal is initialized.
  const chrome=Array.from(document.querySelectorAll<HTMLElement>('.nav,.bar'));
  const caption=stage.querySelector<HTMLElement>('.stage-label');
  function fitStage(){
    const sticky=Math.ceil(chrome.reduce((height,node)=>height+node.getBoundingClientRect().height,0));
    const viewport=window.visualViewport;
    const height=viewport&&Math.abs(viewport.scale-1)<.01?viewport.height:innerHeight;
    stage.style.setProperty('--founder-sticky',sticky+'px');
    document.documentElement.style.setProperty('--founder-page-sticky',sticky+'px');
    stage.style.setProperty('--founder-available',Math.max(0,Math.floor(height-sticky-16))+'px');
    const measured=Math.ceil(caption?.getBoundingClientRect().height||72);
    stage.style.setProperty('--stage-caption-height',measured+'px');
  }
  fitStage();
  addEventListener('resize',fitStage,{passive:true});
  window.visualViewport?.addEventListener('resize',fitStage,{passive:true});
  if('ResizeObserver' in window){
    const sizing=new ResizeObserver(fitStage);
    chrome.forEach(node=>sizing.observe(node));
    if(caption)sizing.observe(caption);
  }
  const replay=document.querySelector<HTMLButtonElement>('#replay-stage');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false, started=false, finished=false, elapsed=0, last=0, raf=0;
  const total=FOUNDER_REVEAL_DELAY_MS+FOUNDER_REVEAL_MS;
  const setProgress=(progress:number)=>{
    stage.style.setProperty('--curtain-progress',progress.toFixed(3));
    stage.dataset.curtainState=finished?'open':started?'opening':'waiting';
  };
  const visibleFraction=()=>{
    const r=stage.getBoundingClientRect();
    let sticky=0;
    for(const node of document.querySelectorAll<HTMLElement>('.nav,.bar')){
      const b=node.getBoundingClientRect();
      if(b.top<=sticky+2&&b.bottom>sticky)sticky=b.bottom;
    }
    return visibleStageFraction(r.top,r.height,innerHeight,sticky);
  };
  function tick(time:number){
    raf=0;
    if(!active||media.matches||document.hidden||finished){last=0;return;}
    const fraction=visibleFraction();
    if(!started&&fraction>=.80){started=true;setProgress(0);}
    if(!started||fraction<.65){last=0;return;}
    if(last)elapsed+=Math.min(50,time-last);
    last=time;
    finished=elapsed>=total;
    setProgress(finished?1:curtainProgress(elapsed));
    if(!finished)schedule();
  }
  function schedule(){if(!raf&&active&&!media.matches&&!document.hidden&&!finished)raf=requestAnimationFrame(tick)}
  function reset(){
    started=false;finished=false;elapsed=0;last=0;
    stage.dataset.curtainsReady='';
    setProgress(0);schedule();
  }
  function syncMotion(){
    if(media.matches){
      if(raf)cancelAnimationFrame(raf);
      raf=0;last=0;delete stage.dataset.curtainsReady;delete stage.dataset.curtainState;
      stage.style.removeProperty('--curtain-progress');
      if(replay)replay.hidden=true;
    }else if(active){
      if(replay)replay.hidden=false;
      reset();
    }
  }
  // Scroll handlers only request work when needed; the stage is initially static without JS.
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  document.addEventListener('visibilitychange',()=>{last=0;schedule()});
  media.addEventListener?.('change',syncMotion);
  replay?.addEventListener('click',()=>{
    if(media.matches)return;
    reset();
    stage.scrollIntoView({block:'center',behavior:'smooth'});
  });
  void ready.then(()=>{active=true;syncMotion()});
}

// Clip-reveal the whole arrow, rather than dashing a path with disconnected
// segments. Both shaft and arrowhead are fully visible after playback.
export function initThread(ready:Promise<void>){
  const thread=document.querySelector<SVGSVGElement>('.from-to svg');
  const wrapper=thread?.closest('.from-to');
  if(!thread||!wrapper)return;
  void ready.then(()=>{
    if(reduceMotion()||!('IntersectionObserver'in window)||typeof thread.animate!=='function')return;
    let animation:Animation|undefined;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const reveal=()=>{
      thread.style.removeProperty('clip-path');
      if(media.matches)return;
      animation=thread.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:1400,easing:'cubic-bezier(.16,1,.3,1)'});
    };
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      observer.disconnect();reveal();
    },{threshold:0.25});
    thread.style.clipPath='inset(0 100% 0 0)';
    media.addEventListener?.('change',()=>{if(media.matches){observer.disconnect();animation?.cancel();thread.style.removeProperty('clip-path')}});
    observer.observe(wrapper);
  });
}

// The founder hero has a one-shot entrance, distinct from the replayable
// scroll stage. It waits for the actual wipe, and for the art to be visible
// on small screens, before advancing any animation time.
function initFounderHero(ready:Promise<void>){
  const hero=document.querySelector<HTMLElement>('.signature-meet-da-founder');
  if(!hero)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  hero.dataset.heroManaged='';
  let entered=false,visible=false,opened=false;
  const sync=()=>{
    if(media.matches){opened=true;hero.dataset.heroCurtains='open';return}
    if(opened)return;
    if(!entered||!visible||document.hidden){
      if(hero.dataset.heroCurtains==='opening')hero.dataset.heroPaused='';
      return;
    }
    delete hero.dataset.heroPaused;
    hero.dataset.heroCurtains='opening';
  };
  if(!media.matches)hero.dataset.heroCurtains='waiting';
  else sync();
  const curtain=hero.querySelector('.curtain-left');
  curtain?.addEventListener('animationend',e=>{
    if((e as AnimationEvent).animationName!=='ff-founder-hero-open')return;
    opened=true;hero.dataset.heroCurtains='open';delete hero.dataset.heroPaused;
  });
  if('IntersectionObserver'in window){
    const observer=new IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.55);
      sync();
    },{threshold:[0,.55]});
    observer.observe(hero);
  }else visible=true;
  document.addEventListener('visibilitychange',sync);
  media.addEventListener?.('change',sync);
  void ready.then(()=>{entered=true;sync()});
}

// Signature art and the Brandathon clock remain independent of animation packages.
export function initScenes(ready:Promise<void>){
  const visuals=Array.from(document.querySelectorAll<HTMLElement>('[data-signature],.experience-card'));
  initFounderReveal(ready);
  initFounderHero(ready);
  initThread(ready);
  const briefRing=document.querySelector<HTMLElement>('.brief-ring');
  let active=false,raf=0;
  const inView=new Set<HTMLElement>();
  const visible=()=>!document.hidden&&!reduceMotion();
  function syncVisuals(){
    visuals.forEach(el=>{
      if(active&&visible()&&inView.has(el))el.dataset.sceneLive='';
      else delete el.dataset.sceneLive;
    });
  }
  if('IntersectionObserver'in window){
    const io=new IntersectionObserver(entries=>{
      entries.forEach(e=>{const el=e.target as HTMLElement;if(e.isIntersecting)inView.add(el);else inView.delete(el)});
      syncVisuals();
    },{threshold:.12});
    visuals.forEach(el=>io.observe(el));
  }else visuals.forEach(el=>inView.add(el));
  function scroll(){
    raf=0;
    if(!visible())return;
    if(briefRing){
      const fill=Math.min(100,Math.max(0,(innerHeight-briefRing.getBoundingClientRect().top)/innerHeight*130));
      briefRing.style.setProperty('--fill',fill+'%');
    }
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(scroll)};
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  document.addEventListener('visibilitychange',()=>{syncVisuals();schedule()});
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener?.('change',()=>{syncVisuals();schedule()});
  void ready.then(()=>{active=true;syncVisuals();schedule()});
}

// Preserve reveal and count-up moments even if GSAP is unavailable.
export function nativeMotionFallback(){
  if(reduceMotion()||!('IntersectionObserver'in window))return;
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      const el=entry.target as HTMLElement;
      observer.unobserve(el);
      if(el.hasAttribute('data-countup')){
        const target=Number(el.dataset.countup);
        const start=performance.now();
        const frame=(time:number)=>{
          const t=Math.min(1,(time-start)/1100);
          el.textContent=inr(Math.round(target*(1-Math.pow(1-t,3))));
          if(t<1&&!document.hidden&&!reduceMotion())requestAnimationFrame(frame);
          else el.textContent=inr(target);
        };
        requestAnimationFrame(frame);
      }else{
        el.animate([{transform:'translateY(18px)',opacity:.6},{transform:'none',opacity:1}],{duration:680,easing:'cubic-bezier(.16,1,.3,1)'});
        if(el.matches('.prize-main'))el.classList.add('sheen');
      }
    });
  },{threshold:.12});
  document.querySelectorAll<HTMLElement>('.reveal,.experience-card,[data-countup]').forEach(el=>observer.observe(el));
}
