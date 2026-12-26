import { withBase } from '../config/paths';
import {event,pages,closeForm} from '../config/event';
import {copy,read,save} from './storage';
import {initCountdown} from './countdown';
import {initFishbowl} from './fishbowl';
import {buildQuestionLink} from './question-link';
const el=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector);
const all=<T extends HTMLElement=HTMLElement>(selector:string)=>Array.from(document.querySelectorAll<T>(selector));
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function status(selector:string,message:string){const node=el(selector);if(node)node.textContent=message}
function nav(){
 const button=el<HTMLButtonElement>('.mobile-menu'),links=el('#nav-links');
 if(!button||!links)return;
 const experiences=links.querySelector<HTMLDetailsElement>('details');
 function close(){links!.classList.remove('is-open');button!.setAttribute('aria-expanded','false');if(experiences)experiences.open=false}
 button.addEventListener('click',()=>{const open=!links.classList.contains('is-open');if(!open){close();return}links.classList.add('is-open');button.setAttribute('aria-expanded','true')});
 links.addEventListener('click',e=>{if((e.target as Element).closest('a'))close()});
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(experiences?.open){experiences.open=false;experiences.querySelector('summary')?.focus()}else if(button.getAttribute('aria-expanded')==='true'){close();button.focus()}});
 document.addEventListener('click',e=>{if(!button.contains(e.target as Node)&&!links.contains(e.target as Node))close();else if(experiences&&!experiences.contains(e.target as Node))experiences.open=false});
 const mark=()=>{const path=location.pathname.replace(/\/$/,'')||'/';links.querySelectorAll<HTMLAnchorElement>('a').forEach(a=>{const url=new URL(a.href);if((url.pathname.replace(/\/$/,'')||'/')===path&&(!url.hash||url.hash===location.hash))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})};
 addEventListener('pageshow',()=>{close();mark()});addEventListener('hashchange',mark);mark();
 // A single brand-tinted pill follows the active or hovered desktop item.
 const rootLinks=Array.from(links.querySelectorAll<HTMLElement>(':scope > a,:scope > details > summary'));
 const place=(item:HTMLElement|null)=>{
   if(!item||!matchMedia('(min-width:801px)').matches){links.style.setProperty('--pill-opacity','0');return}
   const base=links.getBoundingClientRect(),r=item.getBoundingClientRect();
   links.style.setProperty('--pill-x',r.left-base.left-9+'px');
   links.style.setProperty('--pill-y',r.top-base.top-5+'px');
   links.style.setProperty('--pill-w',r.width+18+'px');
   links.style.setProperty('--pill-h',r.height+10+'px');
   links.style.setProperty('--pill-opacity','1');
 };
 const active=()=>rootLinks.find(item=>item.getAttribute('aria-current')==='page')||((experiences?.querySelector('[aria-current=page]'))?experiences.querySelector<HTMLElement>('summary'):null)||null;
 const restore=()=>place(active());
 rootLinks.forEach(item=>{item.addEventListener('pointerenter',()=>place(item));item.addEventListener('focus',()=>place(item))});
 links.addEventListener('pointerleave',restore);links.addEventListener('focusout',e=>{if(!links.contains(e.relatedTarget as Node))restore()});
 addEventListener('resize',restore,{passive:true});addEventListener('pageshow',restore);addEventListener('hashchange',restore);restore();
 document.fonts?.ready.then(restore);

}
function preloader(){
 const p=el('.preloader');if(!p||reduced())return;
 try{if(sessionStorage.getItem('ff-intro'))return;sessionStorage.setItem('ff-intro','1')}catch{return}
 p.hidden=false;p.removeAttribute('aria-hidden');let done=false;let timer=0;
 const close=()=>{if(done)return;done=true;clearTimeout(timer);p.classList.add('is-exiting');p.setAttribute('aria-hidden','true');p.inert=true;setTimeout(()=>p.hidden=true,460)};
 p.querySelector('button')?.addEventListener('click',close);document.addEventListener('keydown',e=>{if(e.key==='Escape')close()},{once:true});
 p.addEventListener('focusout',e=>{if(e.relatedTarget&&!p.contains(e.relatedTarget as Node))close()});
 document.addEventListener('focusin',e=>{if(!p.contains(e.target as Node))close()});
 timer=window.setTimeout(close,1650);
}
function questions(){
 let index=0;
 el('#next-question')?.addEventListener('click',()=>{index=(index+1)%event.questions.length;status('#question-example','“'+event.questions[index]+'”')});
 const field=el<HTMLTextAreaElement>('#own-question');if(!field)return;
 const saved=read('question','');field.value=typeof saved==='string'?saved:'';
 const send=el<HTMLAnchorElement>('#send-question');
 const syncLink=()=>{if(send)send.href=buildQuestionLink(event.whatsapp,field.value)??event.whatsapp};
 const persist=()=>{syncLink();status('#question-status',save('question',field.value)?'Draft saved on this device':'Storage unavailable')};
 syncLink();
 field.addEventListener('input',persist);
 el('#use-question')?.addEventListener('click',()=>{
  if(field.value.trim()){status('#question-status','Your draft is already filled. Clear it first to use the example.');field.focus();return}
  field.value=event.questions[index];persist();field.focus()
 });
 send?.addEventListener('click',e=>{
  const link=buildQuestionLink(event.whatsapp,field.value);
  if(!link){e.preventDefault();status('#question-status','Write a question (up to 1,000 characters) before opening WhatsApp.');field.focus();return}
  send.href=link;
  status('#question-status','WhatsApp draft ready — press Send in WhatsApp to deliver it.');
 });
 el('#copy-question')?.addEventListener('click',async()=>{const value=field.value.trim();if(!value){status('#question-status','Write your question first.');field.focus();return}status('#question-status',await copy(value)?'Copied to clipboard':'Could not copy. Select and copy the text.')});
}
function canvas(){
 const fields=all<HTMLTextAreaElement>('[data-canvas-field]');const saved=read<unknown>('canvas',[]);fields.forEach((field,i)=>{const val=Array.isArray(saved)?saved[i]:'';field.value=typeof val==='string'?val:''});
 const syncPrint=()=>fields.forEach((field,i)=>status('[data-print-value="'+i+'"]',field.value));
 const values=()=>fields.map(f=>f.value);syncPrint();
 fields.forEach(field=>field.addEventListener('input',()=>{syncPrint();status('#canvas-status',save('canvas',values())?'Saved on this device':'Storage unavailable — copy your notes')}));
 el('#copy-canvas')?.addEventListener('click',async()=>{const text=event.name+' — My founder’s canvas\n\n'+event.canvas.map(([name,prompt],i)=>name+'\n'+prompt+'\n'+(fields[i]?.value.trim()||'—')).join('\n\n')+'\n\nRehearse aloud: 5 minutes to pitch, 3 minutes of tough questions.';status('#canvas-status',await copy(text)?'Copied to clipboard':'Copy failed. Select and copy your notes.')});
 el('#print-canvas')?.addEventListener('click',()=>{syncPrint();window.print()});window.addEventListener('beforeprint',syncPrint);
}
function checklist(){
 const fields=all<HTMLInputElement>('[data-check]');const saved=read<unknown>('checklist',[]);fields.forEach((f,i)=>f.checked=Array.isArray(saved)&&saved[i]===true);
 let last=fields.filter(f=>f.checked).length;
 function update(celebrate:boolean){
  const n=fields.filter(f=>f.checked).length;const pct=fields.length?100*n/fields.length:0;const progress=el('#check-progress');if(progress)progress.style.width=pct+'%';el('.progress-track')?.setAttribute('aria-valuenow',String(pct));status('#check-number',n+'/'+fields.length);status('#check-status',n===fields.length?'You’re ready for launch. See you on stage!':n===0?'Start ticking off your launch list.':(fields.length-n)+' things left before launch.');
  if(celebrate&&n===fields.length&&last<n&&!reduced()){
    const host=el('.confetti');if(host){host.replaceChildren();for(let i=0;i<22;i++){const p=document.createElement('i');const a=i*Math.PI*2/22;const r=70+Math.random()*115;p.style.setProperty('--x',Math.cos(a)*r+'px');p.style.setProperty('--y',Math.sin(a)*r+'px');p.style.setProperty('--r',Math.random()*360+'deg');host.append(p)}setTimeout(()=>host.replaceChildren(),1000)}
  }
  last=n;
 }
 fields.forEach(f=>f.addEventListener('change',()=>{const persisted=save('checklist',fields.map(f=>f.checked));update(true);if(!persisted)status('#check-status','Progress updated; storage is unavailable.')}));
 update(false);
}
function share(){
 const i=Number(el('main')?.dataset.page||0),url=location.origin+withBase(pages[i][0]),text=pages[i][3]+' '+event.dateShort+', CPU Raipur. Free entry.';
 all('[data-share],[data-copy]').forEach(btn=>btn.onclick=async()=>{
 if(btn.hasAttribute('data-share')&&navigator.share){try{await navigator.share({title:document.title,text,url});return}catch(e){if((e as Error).name==='AbortError')return}}
 btn.textContent=await copy(btn.hasAttribute('data-copy')?url:text+' '+url)?'Copied!':'Copy unavailable'
 });
 all<HTMLAnchorElement>('[data-friend]').forEach(a=>a.href='https://wa.me/?text='+encodeURIComponent(text+' '+url))
 if(closeForm&&Date.now()>=Date.parse(event.deadline))all<HTMLAnchorElement>('a').filter(a=>a.href===event.registration||a.textContent==='Register free').forEach(a=>{a.removeAttribute('href');a.textContent='Registration closed'})
}
function logoLaunch(){const launch=el<HTMLButtonElement>('.arrow-launch');launch?.addEventListener('click',()=>{if(reduced())return;const rect=launch.getBoundingClientRect();const img=document.createElement('img');img.src=withBase('/assets/arrow.png');img.alt='';img.className='arrow-flight';img.style.left=rect.left+'px';img.style.top=rect.top+'px';document.body.append(img);const animation=img.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:'translate('+Math.max(100,innerWidth-rect.left)+'px,-'+Math.max(100,rect.top+100)+'px) scale(.7)',opacity:0}],{duration:950,easing:'cubic-bezier(.16,1,.3,1)'});animation.finished.then(()=>img.remove()).catch(()=>img.remove())})}
function qr(){
 // Build generates a no-JS fallback; the client regenerates from the exact canonical form URL.
 const node=el<HTMLImageElement>('#register-qr');if(!node)return;
 const generate=()=>import('qrcode').then(({default:QRCode})=>QRCode.toDataURL(event.registration,{width:272,margin:4,color:{dark:'#062553',light:'#ffffff'}})).then(url=>node.src=url).catch(()=>{});
 if('IntersectionObserver'in window){const o=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){o.disconnect();generate()}},{rootMargin:'250px'});o.observe(node)}else generate()
}
function analytics(){if(!event.analyticsEnabled)return;document.addEventListener('click',e=>{const a=(e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement|null;if(a?.href===event.registration)window.dispatchEvent(new CustomEvent('ff:analytics',{detail:{event:'register_click'}}))})}
export function initialize(){const metaTitle=document.title;document.documentElement.classList.add('js');nav();preloader();initCountdown();initFishbowl();questions();canvas();checklist();share();logoLaunch();qr();analytics();document.addEventListener('visibilitychange',()=>{document.title=document.hidden?'Come back, founder 🚀':metaTitle})}
