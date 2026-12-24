import {event,inr} from '../config/event';
import {initAmbient} from './ambient';
import {entryReady,animateHeadings,initPitchJourney,initScenes,nativeMotionFallback} from './scenes';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export async function initMotion(){
  const progress=document.querySelector<HTMLElement>('.scroll-progress');
  const onScroll=()=>{const range=document.documentElement.scrollHeight-innerHeight;if(progress)progress.style.transform='scaleX('+(range>0?scrollY/range:0)+')'};
  window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll,{passive:true});onScroll();
  const ready=entryReady();
  initPitchJourney();
  initScenes(ready);
  if(reduced())return;
  void ready.then(animateHeadings);
  if('IntersectionObserver' in window)initAmbient();
  const mobile=matchMedia('(max-width: 800px)').matches;
  if(!mobile&&matchMedia('(pointer:fine) and (hover:hover)').matches) pointerEffects();
  // No content is hidden until GSAP is successfully available.
  try{
  const [{gsap},{ScrollTrigger},{default:Lenis}]=await Promise.all([import('gsap'),import('gsap/ScrollTrigger'),import('lenis')]);
  await ready;
  if(reduced())return;
  gsap.registerPlugin(ScrollTrigger);
  if(!mobile){const lenis=new Lenis({duration:1.05,smoothWheel:true,anchors:false,easing:t=>1-Math.pow(1-t,4)});lenis.on('scroll',ScrollTrigger.update);const cb=(time:number)=>{if(!document.hidden)lenis.raf(time*1000)};gsap.ticker.add(cb);gsap.ticker.lagSmoothing(0);document.addEventListener('visibilitychange',()=>document.hidden?lenis.stop():lenis.start());
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const href=a.getAttribute('href');if(!href||href==='#main')return;const target=document.querySelector(href);if(target){e.preventDefault();history.pushState(null,'',href);lenis.scrollTo(target as HTMLElement,{offset:href==='#top'?0:-144,onComplete:()=>{if(target instanceof HTMLElement){target.tabIndex=-1;target.focus({preventScroll:true})}}})}}));
  }
  if(document.querySelector('.hero')){gsap.from('.hero-copy > :not(.hero-ctas)',{y:14,duration:.75,stagger:.055,ease:'power3.out',clearProps:'all',delay:.05});
  gsap.from('.hero-art',{clipPath:'inset(5% 0% 3% 0% round 24px)',duration:1.25,ease:'power3.out',clearProps:'clipPath'});
  }
  gsap.utils.toArray<HTMLElement>('.reveal').forEach(node=>{if(node.getBoundingClientRect().top>innerHeight*.95)gsap.from(node,{y:28,opacity:.3,duration:.75,ease:'power3.out',clearProps:'all',scrollTrigger:{trigger:node,start:'top 94%',once:true}})});
  gsap.utils.toArray<HTMLElement>('.experience-card').forEach((node,i)=>gsap.from(node,{y:32,opacity:.3,duration:.75,delay:mobile?0:i*.1,ease:'power3.out',clearProps:'all',scrollTrigger:{trigger:node,start:'top 95%',once:true}}));
  document.querySelectorAll<HTMLElement>('[data-countup]').forEach(node=>{const val=Number(node.dataset.countup);const count={value:0};ScrollTrigger.create({trigger:node,start:'top 90%',once:true,onEnter:()=>gsap.to(count,{value:val,duration:1.4,ease:'power2.out',onUpdate:()=>node.textContent=inr(Math.round(count.value)),onComplete:()=>node.textContent=inr(val)})})});
  if(!mobile&&document.querySelector('.hero')){gsap.to('.hero-art-image img',{yPercent:6,ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}})}
  const mainPrize=document.querySelector('.prize-main');if(mainPrize)ScrollTrigger.create({trigger:mainPrize,start:'top 80%',once:true,onEnter:()=>mainPrize.classList.add('sheen')});
  document.documentElement.dataset.motionEngine='gsap';
  }catch(error){
    console.warn('Future Founders: native motion active',error);
    document.documentElement.dataset.motionEngine='native';
    await ready;nativeMotionFallback();
  }
}
function pointerEffects(){
 const cursor=document.querySelector<HTMLElement>('.cursor-ring');let x=innerWidth/2,y=innerHeight/2,cx=x,cy=y,raf=0;
 function move(){cx+=(x-cx)*.23;cy+=(y-cy)*.23;if(cursor)cursor.style.transform='translate('+cx+'px,'+cy+'px) translate(-50%,-50%)';if(Math.abs(x-cx)+Math.abs(y-cy)>0.15&&!document.hidden)raf=requestAnimationFrame(move);else raf=0}
 document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;x=e.clientX;y=e.clientY;if(cursor){cursor.style.opacity='1';const target=(e.target as HTMLElement).closest('button,a,input,textarea,summary');cursor.classList.toggle('active',!!target);const label=target?.getAttribute('data-cursor');cursor.classList.toggle('labeled',!!label);const span=cursor.querySelector('span');if(span)span.textContent=label||''}if(!raf)raf=requestAnimationFrame(move)},{passive:true});
 document.addEventListener('pointerleave',()=>{if(cursor)cursor.style.opacity='0'});
 document.querySelectorAll<HTMLElement>('.tilt').forEach(card=>{card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;card.style.setProperty('--mx',px*100+'%');card.style.setProperty('--my',py*100+'%');card.style.transform='perspective(1200px) rotateX('+((.5-py)*3)+'deg) rotateY('+((px-.5)*3)+'deg)'},{passive:true});card.addEventListener('pointerleave',()=>{card.style.transform='';card.style.transition='transform .5s cubic-bezier(.16,1,.3,1)'})});
 document.querySelectorAll<HTMLElement>('.magnetic').forEach(btn=>{btn.addEventListener('pointermove',e=>{const r=btn.getBoundingClientRect();btn.style.transform='translate('+((e.clientX-r.x-r.width/2)*.12)+'px,'+((e.clientY-r.y-r.height/2)*.16)+'px)'},{passive:true});btn.addEventListener('pointerleave',()=>btn.style.transform='')});
}
