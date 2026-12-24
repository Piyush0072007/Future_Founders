export function initAmbient(){
 const canvases=Array.from(document.querySelectorAll<HTMLCanvasElement>('.ambient'));if(!canvases.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const low=matchMedia('(max-width: 800px)').matches||((navigator as any).hardwareConcurrency||8)<=4;
 let cap=low?36:72,raf=0,last=0,drops=0,frames=0;const canvasSet=new Set<HTMLCanvasElement>();
 const state=new Map<HTMLCanvasElement,{width:number,height:number,ctx:CanvasRenderingContext2D,particles:{x:number,y:number,r:number,speed:number,phase:number}[]}>();
 function resize(c:HTMLCanvasElement){const ctx=c.getContext('2d');if(!ctx)return;const rect=c.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.5);if(!rect.width||!rect.height)return;c.width=Math.round(rect.width*dpr);c.height=Math.round(rect.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);const particles=Array.from({length:cap},()=>({x:Math.random()*rect.width,y:Math.random()*rect.height,r:.35+Math.random()*1.6,speed:3+Math.random()*9,phase:Math.random()*6.28}));state.set(c,{width:rect.width,height:rect.height,ctx,particles})}
 function frame(time:number){
  if(document.hidden||canvasSet.size===0){raf=0;last=0;return}
  const dt=last?Math.min(50,time-last):16;last=time;frames++;if(dt>30)drops++;if(frames>=80){if(drops>25){cap=Math.max(16,Math.floor(cap*.65));state.forEach(s=>s.particles=s.particles.slice(0,cap))}frames=0;drops=0}
  for(const c of canvasSet){const s=state.get(c);if(!s)continue;const{ctx,width,height,particles}=s;ctx.clearRect(0,0,width,height);for(const p of particles){p.y-=p.speed*dt/1000;p.x+=Math.sin(time/2400+p.phase)*dt/1000*2;if(p.y<0){p.y=height;p.x=Math.random()*width}ctx.beginPath();ctx.fillStyle='rgba(255,196,93,'+(.22+.23*(1+Math.sin(time/1100+p.phase))/2)+')';ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()}}
  raf=requestAnimationFrame(frame)
 }
 function ensure(){if(!raf&&!document.hidden&&canvasSet.size)raf=requestAnimationFrame(frame)}
 const io=new IntersectionObserver(entries=>{entries.forEach(e=>{const c=e.target as HTMLCanvasElement;if(e.isIntersecting){canvasSet.add(c);resize(c)}else canvasSet.delete(c)});ensure()},{threshold:.01});
 canvases.forEach(c=>io.observe(c));document.addEventListener('visibilitychange',ensure);window.addEventListener('resize',()=>canvasSet.forEach(resize),{passive:true})
}
