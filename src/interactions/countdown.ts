const pad=(v:number)=>String(v).padStart(2,'0');
import { countdownState, countdownDisplay } from "./date";
export { splitTime } from "./date";
export function initCountdown(){
 const nodes=[...document.querySelectorAll<HTMLElement>('[data-countdown]')];const ticker=document.querySelector<HTMLElement>('[data-days-ticker]');
 let interval:number;
 function tick(){
  const now=Date.now();
  for(const el of nodes){const target=Date.parse(el.dataset.countdown||'');if(Number.isNaN(target))continue;const {remaining,status:message}=countdownDisplay(target,now,el.dataset.countdownKind);
   const status=el.querySelector<HTMLElement>("[data-countdown-status]");if(status){status.hidden=!message;status.textContent=message;}
   const digits=el.querySelector<HTMLElement>(".digits");if(digits)digits.hidden=!!message;
   for(const [unit,val] of Object.entries(remaining)){const field=el.querySelector<HTMLElement>('[data-unit="'+unit+'"]');if(field&&field.textContent!==pad(val))field.textContent=pad(val)}
   const live=el.querySelector<HTMLElement>('[data-countdown-live]');const text=message||remaining.days+' days, '+remaining.hours+' hours, '+remaining.minutes+' minutes remaining';if(live&&live.textContent!==text)live.textContent=text;
  }
  if(ticker){const target=Date.parse(ticker.dataset.target||'');if(Number.isFinite(target))ticker.textContent=countdownState(target,now).ticker;}
 }
 function start(){tick();window.clearInterval(interval);if(!document.hidden)interval=window.setInterval(tick,1000)}
 document.addEventListener('visibilitychange',start);start();
}
