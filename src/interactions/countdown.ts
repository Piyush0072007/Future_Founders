const pad=(v:number)=>String(v).padStart(2,'0');
export function splitTime(target:number,now=Date.now()){const seconds=Math.max(0,Math.floor((target-now)/1000));return {days:Math.floor(seconds/86400),hours:Math.floor(seconds%86400/3600),minutes:Math.floor(seconds%3600/60),seconds:seconds%60}}
export function initCountdown(){
 const nodes=[...document.querySelectorAll<HTMLElement>('[data-countdown]')];const ticker=document.querySelector<HTMLElement>('[data-days-ticker]');
 let interval:number;
 function tick(){
  for(const el of nodes){const target=Date.parse(el.dataset.countdown||'');if(Number.isNaN(target))continue;const remaining=splitTime(target);
   for(const [unit,val] of Object.entries(remaining)){const field=el.querySelector<HTMLElement>('[data-unit="'+unit+'"]');if(field&&field.textContent!==pad(val))field.textContent=pad(val)}
   const live=el.querySelector<HTMLElement>('[data-countdown-live]');const text=target<=Date.now()?'Countdown ended':remaining.days+' days, '+remaining.hours+' hours, '+remaining.minutes+' minutes remaining';if(live&&live.textContent!==text)live.textContent=text;
  }
  if(ticker){const days=Math.max(0,Math.floor((Date.parse(ticker.dataset.target||'')-Date.now())/86400000));const t=Date.parse(ticker.dataset.target||''),now=Date.now(),date=(v:number)=>new Date(v+19800000).toISOString().slice(0,10);ticker.textContent=date(now)===date(t)?'Today':now>t?'Event ended':days+(days===1?' day ':' days ')+(t-now<=259200000?splitTime(t,now).hours+' hrs ':'')+'to go';}
 }
 function start(){tick();window.clearInterval(interval);if(!document.hidden)interval=window.setInterval(tick,1000)}
 document.addEventListener('visibilitychange',start);start();
}
