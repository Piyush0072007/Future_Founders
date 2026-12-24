import {event,inr} from '../config/event';
import {initAmbient} from './ambient';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export async function initMotion(){
  const progress=document.querySelector<HTMLElement>('.scroll-progress');
  const onScroll=()=>{const range=document.documentElement.scrollHeight-innerHeight;if(progress)progress.style.transform='scaleX('+(range>0?scrollY/range:0)+')'};
  window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll,{passive:true});onScroll();
  const sections=[...document.querySelectorAll<HTMLElement>('main section[id]')];
  if('IntersectionObserver'in window){
    const navObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){document.querySelectorAll('#nav-links a').forEach(link=>link.setAttribute('aria-current',String(link.getAttribute('href')==='#'+entry.target.id))) }},{rootMargin:'-20% 0px -55% 0px'});sections.forEach(s=>navObserver.observe(s));
  }
  const updateStage=(i:number)=>{const stage=event.stages[i];const set=(selector:string,value:string)=>{const e=document.querySelector(selector);if(e)e.textContent=value};set('[data-stage-index]','STAGE 0'+(i+1)+' / 03');set('[data-stage-time]',String(stage.minutes).padStart(2,'0')+':00');set('[data-stage-title]',stage.title);document.querySelectorAll('.pitch-stage').forEach((e,n)=>e.classList.toggle('active',n===i));const ring=document.querySelector<SVGCircleElement>('.timer-ring');ring?.style.setProperty('stroke-dashoffset',String(1-stage.minutes/5))};
  if('IntersectionObserver'in window){
   const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting)updateStage(Number((entry.target as HTMLElement).dataset.stage))})},{rootMargin:'-25% 0px -35% 0px'});
   document.querySelectorAll('.pitch-stage').forEach(stage=>observer.observe(stage))
  }
  if(reduced())return;
  document.querySelectorAll('h1').forEach(h=>{let i=0;function split(n:Node){for(const child of Array.from(n.childNodes)){if(child.nodeType===3){child.replaceWith(...child.textContent!.split(/(\s+)/).map(word=>{if(!word.trim())return word;const span=document.createElement('span');span.style.setProperty('--delay',i++*.055+'s');span.textContent=word;return span}))}else split(child)}}split(h)})
  if('IntersectionObserver' in window)initAmbient();
  const mobile=matchMedia('(max-width: 800px)').matches;
  if(document.querySelector('.brief-ring')){const ring=document.querySelector<HTMLElement>('.brief-ring')!;const fill=()=>ring.style.setProperty('--fill',Math.min(100,Math.max(0,(innerHeight-ring.getBoundingClientRect().top)/innerHeight*130))+'%');window.addEventListener('scroll',fill,{passive:true});fill()}
  if(!mobile&&matchMedia('(pointer:fine) and (hover:hover)').matches) pointerEffects();
  // No content is hidden until GSAP is successfully available.
  const [{gsap},{ScrollTrigger},{default:Lenis}]=await Promise.all([import('gsap'),import('gsap/ScrollTrigger'),import('lenis')]);
  gsap.registerPlugin(ScrollTrigger);
  if(!mobile){const lenis=new Lenis({duration:1.05,smoothWheel:true,anchors:false,easing:t=>1-Math.pow(1-t,4)});lenis.on('scroll',ScrollTrigger.update);const cb=(time:number)=>{if(!document.hidden)lenis.raf(time*1000)};gsap.ticker.add(cb);gsap.ticker.lagSmoothing(0);document.addEventListener('visibilitychange',()=>document.hidden?lenis.stop():lenis.start());
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const href=a.getAttribute('href');if(!href||href==='#main')return;const target=document.querySelector(href);if(target){e.preventDefault();history.pushState(null,'',href);lenis.scrollTo(target as HTMLElement,{offset:href==='#top'?0:-84,onComplete:()=>{if(target instanceof HTMLElement){target.tabIndex=-1;target.focus({preventScroll:true})}}})}}));
  }
  if(document.querySelector('.hero')){gsap.from('.hero-copy > *',{y:14,duration:.75,stagger:.055,ease:'power3.out',clearProps:'all',delay:.05});
  gsap.from('.hero-art',{clipPath:'inset(5% 0% 3% 0% round 24px)',duration:1.25,ease:'power3.out',clearProps:'clipPath'});
  }
  gsap.utils.toArray<HTMLElement>('.reveal').forEach(node=>{if(node.getBoundingClientRect().top>innerHeight*.95)gsap.from(node,{y:28,opacity:.3,duration:.75,ease:'power3.out',clearProps:'all',scrollTrigger:{trigger:node,start:'top 94%',once:true}})});
  gsap.utils.toArray<HTMLElement>('.experience-card').forEach((node,i)=>gsap.from(node,{y:32,opacity:.3,duration:.75,delay:mobile?0:i*.1,ease:'power3.out',clearProps:'all',scrollTrigger:{trigger:node,start:'top 95%',once:true}}));
  document.querySelectorAll<HTMLElement>('[data-countup]').forEach(node=>{const val=Number(node.dataset.countup);const count={value:0};ScrollTrigger.create({trigger:node,start:'top 90%',once:true,onEnter:()=>gsap.to(count,{value:val,duration:1.4,ease:'power2.out',onUpdate:()=>node.textContent=inr(Math.round(count.value)),onComplete:()=>node.textContent=inr(val)})})});
  if(document.querySelector('.draw-thread'))gsap.fromTo('.draw-thread',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:1.4,ease:'power2.out',scrollTrigger:{trigger:'.from-to',start:'top 94%',once:true}});
  if(!mobile&&document.querySelector('.hero')){gsap.to('.hero-art-image img',{yPercent:6,ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}})}
  const stage=document.querySelector<HTMLElement>('.founder-stage');
  if(stage){gsap.set('.curtain',{opacity:1});gsap.timeline({scrollTrigger:{trigger:stage,start:'top 95%',end:'center 55%',scrub:0.6}}).to('.curtain-left',{xPercent:-100,ease:'none'},0).to('.curtain-right',{xPercent:100,ease:'none'},0)}
  const mainPrize=document.querySelector('.prize-main');if(mainPrize)ScrollTrigger.create({trigger:mainPrize,start:'top 80%',once:true,onEnter:()=>mainPrize.classList.add('sheen')});
}
function pointerEffects(){
 const cursor=document.querySelector<HTMLElement>('.cursor-ring');let x=innerWidth/2,y=innerHeight/2,cx=x,cy=y,raf=0;
 function move(){cx+=(x-cx)*.23;cy+=(y-cy)*.23;if(cursor)cursor.style.transform='translate('+cx+'px,'+cy+'px) translate(-50%,-50%)';if(Math.abs(x-cx)+Math.abs(y-cy)>0.15&&!document.hidden)raf=requestAnimationFrame(move);else raf=0}
 document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;x=e.clientX;y=e.clientY;if(cursor){cursor.style.opacity='1';const target=(e.target as HTMLElement).closest('button,a,input,textarea,summary');cursor.classList.toggle('active',!!target);const label=target?.getAttribute('data-cursor');cursor.classList.toggle('labeled',!!label);const span=cursor.querySelector('span');if(span)span.textContent=label||''}if(!raf)raf=requestAnimationFrame(move)},{passive:true});
 document.addEventListener('pointerleave',()=>{if(cursor)cursor.style.opacity='0'});
 document.querySelectorAll<HTMLElement>('.tilt').forEach(card=>{card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;card.style.setProperty('--mx',px*100+'%');card.style.setProperty('--my',py*100+'%');card.style.transform='perspective(1200px) rotateX('+((.5-py)*3)+'deg) rotateY('+((px-.5)*3)+'deg)'},{passive:true});card.addEventListener('pointerleave',()=>{card.style.transform='';card.style.transition='transform .5s cubic-bezier(.16,1,.3,1)'})});
 document.querySelectorAll<HTMLElement>('.magnetic').forEach(btn=>{btn.addEventListener('pointermove',e=>{const r=btn.getBoundingClientRect();btn.style.transform='translate('+((e.clientX-r.x-r.width/2)*.12)+'px,'+((e.clientY-r.y-r.height/2)*.16)+'px)'},{passive:true});btn.addEventListener('pointerleave',()=>btn.style.transform='')});
}
