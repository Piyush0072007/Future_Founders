/*
 Run after npm run build:
   npm install -D playwright
   npx playwright install chromium
   node tests/visual-regression.mjs
 The server is loopback-only. No external network requests are needed.
 Screenshots and the report appear in .astro/visual-regression/.
*/
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {startPagesServer,pagePath,launchOptions} from './pages-server.mjs';
import {chromium} from 'playwright';

const out=resolve('.astro/visual-regression');
await mkdir(out,{recursive:true});
const routes=['/','/pitchtank','/brandathon','/meet-da-founder','/founders-canvas','/register'];
const {server,origin}=await startPagesServer();
let browser;const results=[];
async function check(name,fn){
  if(process.env.FF_TEST_FILTER&&!name.includes(process.env.FF_TEST_FILTER))return;
  try{const message=await fn();results.push({name,result:message==='NOT RUN'?'NOT RUN':'PASS',evidence:message||''});console.log(results.at(-1).result,name,message||'')}
  catch(error){results.push({name,result:'FAIL',evidence:String(error)});console.error('FAIL',name,String(error))}
}
async function context(viewport,reducedMotion='no-preference'){
  const c=await browser.newContext({viewport,reducedMotion});
  await c.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  // This suite covers the original photographic fallback; real WebGL is covered by physics-bowl.browser.mjs.
  await c.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return String(type).startsWith('webgl')?null:original.call(this,type,...args);}});
  await c.addInitScript(()=>{
    // Verify the advertised pre-event state regardless of actual testing date.
    const OriginalDate=Date;
    const offset=+new OriginalDate('2026-12-25T09:00:00+05:30')-OriginalDate.now();
    window.Date=class extends OriginalDate{
      constructor(...args){super(...(args.length?args:[OriginalDate.now()+offset]))}
      static now(){return OriginalDate.now()+offset}
    };
    // Sample the actual branded layer on both documents; do not mistake
    // default pseudo-element opacity for an active native transition.
    window.__ffWipeFrames=[];
    let sampling=false;
    function sample(){
      const layer=document.querySelector('#ff-page-wipe');
      if(!layer||layer.hidden){sampling=false;return}
      const arrow=layer.querySelector('img'),r=arrow.getBoundingClientRect();
      window.__ffWipeFrames.push({
        phase:layer.dataset.phase,theme:layer.dataset.theme,background:getComputedStyle(layer).backgroundImage,opacity:Number(getComputedStyle(layer).opacity),
        width:layer.getBoundingClientRect().width,height:layer.getBoundingClientRect().height,
        x:r.left+r.width/2,y:r.top+r.height/2,
        arrowVisible:arrow.naturalWidth>0&&getComputedStyle(arrow).visibility==='visible'
          &&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight
      });
      requestAnimationFrame(sample);
    }
    new MutationObserver(()=>{
      if(document.documentElement?.dataset.transitioning&&!sampling){sampling=true;requestAnimationFrame(sample)}
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-transitioning']});
    addEventListener('pagehide',()=>{
      if(window.__ffWipeFrames.some(f=>f.phase==='departing')){
        sessionStorage.setItem('ff-test-departure-frames',JSON.stringify(window.__ffWipeFrames.filter(f=>f.phase==='departing')));
      }
    });
  });
  return c;
}
async function capture(page,path){
  await page.screenshot({path,timeout:60000,animations:'allow'});
}
async function open(page,path){
  const response=await page.goto(origin+pagePath(path),{waitUntil:'load'});
  assert.equal(response.status(),200);
  await page.evaluate(()=>document.fonts.ready);
}
async function introDone(page){
  await page.locator('.preloader').waitFor({state:'hidden',timeout:5000}).catch(()=>{});
  await page.waitForFunction(()=>document.documentElement.dataset.motionEngine!==undefined||matchMedia('(prefers-reduced-motion: reduce)').matches,undefined,{timeout:6000});
}
try{
  browser=await chromium.launch(launchOptions());
  await check('GitHub Pages mount, routes and assets',async()=>{
    const c=await context({width:1366,height:768},'reduce');
    const p=await c.newPage();
    const failed=[];
    p.on('response',response=>{
      const url=new URL(response.url());
      if(url.origin===origin&&(response.status()>=400||!url.pathname.startsWith(pagePath('/'))))
        failed.push(response.status()+' '+url.pathname);
    });
    try{
      assert.equal(
  (await fetch(origin + '/assets/arrow.png')).status,
  pagePath('/') === '/' ? 200 : 404,
  'Asset must respect the configured deployment base'
);
      for(const route of routes){
        await open(p,route);
        await p.evaluate(async()=>{
          await Promise.all([...document.images].map(async image=>{
            image.loading='eager';
            await image.decode();
          }));
          await document.fonts.ready;
        });
        assert.equal(await p.locator('h1').count(),1);
        assert((await p.locator('link[rel="canonical"]').getAttribute('href')).includes(pagePath('/')));
        const links=await p.locator('a[href^="/"]').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
        assert(links.every(link=>link.startsWith(pagePath('/'))),'an internal link escapes the base');
      }
      const manifestResponse=await fetch(origin+pagePath('/site.webmanifest'));
      assert.equal(manifestResponse.status,200);
      const manifest=await manifestResponse.json();
      assert.equal(manifest.start_url,pagePath('/'));
      for(const icon of manifest.icons)assert.equal((await fetch(origin+icon.src)).status,200);
      const calendar=await fetch(origin+pagePath('/future-founders.ics'));
      assert.equal(calendar.status,200);
      assert((await calendar.text()).includes('BEGIN:VCALENDAR'));
      await p.goto(origin+pagePath('/#pitchtank'),{waitUntil:'commit'});
      await p.waitForURL(url=>url.pathname.replace(/\/+$/,'')===pagePath('/pitchtank'),{waitUntil:'domcontentloaded',timeout:60000});
      await p.waitForLoadState('load');
      assert.deepEqual(failed,[]);
      return '6 routes; images decoded; prefixed canonical/navigation; manifest/calendar; legacy hash; no failed local assets';
    }finally{await c.close();}
  });
  for(const viewport of [{width:1366,height:768},{width:375,height:667}]){
    const c=await context(viewport);const p=await c.newPage();const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const key=viewport.width;
    await check('Home CTA fully visible '+key,async()=>{
      await open(p,'/');await introDone(p);
      const box=await p.locator('.hero-ctas .primary').first().boundingBox();
      assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,JSON.stringify(box));
      assert.equal(await p.locator('.hero-ctas .primary').first().getAttribute('href'),'https://forms.gle/8tF8EDnUbGDWzpV66');
      await capture(p,join(out,'home-'+key+'.png'));
      const thread=p.locator('.from-to svg');
      await thread.scrollIntoViewIfNeeded();
      await p.waitForFunction(()=>getComputedStyle(document.querySelector('.from-to svg')).clipPath==='none',undefined,{timeout:12000});
      assert.equal(await thread.evaluate(el=>getComputedStyle(el).clipPath),'none');
      assert.equal(await thread.locator('.draw-thread').evaluate(el=>getComputedStyle(el).strokeDasharray),'none');
      await capture(p,join(out,'home-arrow-'+key+'.png'));
      assert(await p.locator('h1 .heading-word').count()>0);
      return JSON.stringify(box);
    });
    await check('Experiences menu closed after navigation '+key,async()=>{
      await open(p,'/');await introDone(p);
      if(key===375)await p.locator('.mobile-menu').click();
      const details=p.locator('#nav-links details');
      assert.equal(await details.locator('div').evaluate(el=>getComputedStyle(el).display),'none');
      await details.locator('summary').click();
      assert(await details.locator('a').first().isVisible());
      await details.locator(`a[href="${pagePath("/pitchtank")}"]`).click();
      await p.waitForURL(url=>url.pathname.replace(/\/+$/,'')===pagePath('/pitchtank'),{waitUntil:'domcontentloaded',timeout:60000});
      assert(!await p.locator('#nav-links details').evaluate(el=>el.open));
      assert.equal(await p.locator('#nav-links details>div').evaluate(el=>getComputedStyle(el).display),'none');
      return 'closed menu display:none';
    });
    await check('PitchTank preview and timer layout '+key,async()=>{
      await open(p,'/pitchtank');await introDone(p);
      const buttons=p.locator('[data-stage-select]');
      await buttons.first().scrollIntoViewIfNeeded();
      if(key===375){
        const a=await p.locator('.timer-panel').boundingBox(),b=await p.locator('.stage-list').boundingBox();
        assert(a&&b&&a.y+a.height<=b.y+1,'Pitch timer overlaps stage list');
        assert.equal(await p.locator('.timer-panel .timer-sticky').evaluate(el=>getComputedStyle(el).top),'0px');
      }
      for(const [i,expected] of ['05:00','03:00','02:00'].entries()){
        await buttons.nth(i).click();
        assert.equal(await p.locator('[data-stage-time]').textContent(),expected);
        assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true');
      }
      await capture(p,join(out,'pitch-timer-'+key+'.png'));
      return '05:00 / 03:00 / 02:00';
    });
    await check('Rehearsal timer '+key,async()=>{
      await open(p,'/pitchtank');await introDone(p);
      await p.locator('#start').click();
      await p.waitForFunction(()=>document.querySelector('#clock').textContent!=='05:00');
      assert.equal(await p.locator('#start').textContent(),'Pause');
      await p.locator('#start').click();
      assert.equal(await p.locator('#start').textContent(),'Resume');
    });
    await check('Fish bowl reveals all ten examples '+key,async()=>{
      await open(p,'/brandathon');
      const bowl=p.locator('#fishbowl');
      if(key===1366){
        const box=await bowl.boundingBox();
        await bowl.hover({position:{x:box.width*.25,y:box.height*.45}});
        await p.waitForFunction(()=>document.querySelector('#fishbowl').hasAttribute('data-exploring'));
        const first=await bowl.evaluate(el=>el.style.getPropertyValue('--pick-x'));
        await bowl.hover({position:{x:box.width*.75,y:box.height*.45}});
        await p.waitForFunction(first=>document.querySelector('#fishbowl').style.getPropertyValue('--pick-x')!==first,first);
      }
      const seen=new Set();
      for(let i=0;i<10;i++){
        await bowl.click();
        assert.equal(await bowl.getAttribute('aria-busy'),'true');
        const selected=await p.locator('#brief-slip-text').textContent();
        assert(selected&&selected.trim().length>0);
        if(i===0){await p.waitForTimeout(900);await capture(p,join(out,'fishbowl-drawing-'+key+'.png'));}
        await p.waitForFunction(()=>!document.querySelector('#fishbowl').classList.contains('drawing'));
        const result=await p.locator('#brief-text').textContent();
        assert.equal(result,'“'+selected+'”');
        assert(await p.locator('.brief-slip').isVisible());
        assert.equal(await p.locator('.brief-slip').evaluate(el=>getComputedStyle(el).opacity),'1');
        seen.add(result);
      }
      assert.equal(seen.size,10);
      await capture(p,join(out,'fishbowl-'+key+'.png'));
      return '10 unique briefs';
    });
    await check('Founder stage scroll and question controls '+key,async()=>{
      await open(p,'/meet-da-founder');await introDone(p);
      const stage=p.locator('[data-founder-stage]');
      await stage.evaluate(el=>window.scrollTo(0,window.scrollY+el.getBoundingClientRect().top-innerHeight*.89));
      await p.waitForTimeout(500);
      assert.equal(await stage.getAttribute('data-curtain-state'),'waiting');
      assert.equal(await stage.evaluate(el=>Number(el.style.getPropertyValue('--curtain-progress'))),0);
      await stage.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await p.waitForFunction(()=>document.querySelector('[data-founder-stage]').dataset.curtainState==='opening');
      await p.waitForTimeout(1000);
      const middle=await stage.evaluate(el=>Number(el.style.getPropertyValue('--curtain-progress')));
      assert(middle>0&&middle<.8,'Curtains should still be opening: '+middle);
      await capture(p,join(out,'founder-stage-opening-'+key+'.png'));
      await p.waitForFunction(()=>document.querySelector('[data-founder-stage]').dataset.curtainState==='open',undefined,{timeout:8000});
      assert.equal(await stage.evaluate(el=>Number(el.style.getPropertyValue('--curtain-progress'))),1);
      await capture(p,join(out,'founder-stage-'+key+'.png'));
      assert(await p.locator('#replay-stage').isVisible());
      const text=await p.locator('#question-example').textContent();
      await p.locator('#next-question').click();
      assert.notEqual(await p.locator('#question-example').textContent(),text);
      const question=p.locator('#own-question');
      await question.fill('How did you test your first idea? & why?');
      const link=new URL(await p.locator('#send-question').getAttribute('href'));
      assert.equal(link.origin+link.pathname,'https://wa.me/919179900970');
      assert(link.searchParams.get('text').includes('How did you test your first idea? & why?'));
      await p.reload();assert.equal(await question.inputValue(),'How did you test your first idea? & why?');
      return `curtain progress 0 -> ${middle} -> 1; WhatsApp link prefilled; not sent`;
    });
    await check('Saved canvas and launch checklist '+key,async()=>{
      await open(p,'/founders-canvas');
      await p.locator('[data-canvas-field]').first().fill('Sample test idea');
      await p.reload();
      assert.equal(await p.locator('[data-canvas-field]').first().inputValue(),'Sample test idea');
      await open(p,'/register');
      for(const e of await p.locator('[data-check]').all())await e.check();
      assert.equal(await p.locator('#check-number').textContent(),'5/5');
      await p.reload();assert.equal(await p.locator('#check-number').textContent(),'5/5');
      await p.locator('#faq details summary').first().click();
      assert(await p.locator('#faq details').first().evaluate(el=>el.open));
      assert.equal(await p.locator('#calendar-download').getAttribute('href'),pagePath('/future-founders.ics'));
      assert.equal(await p.locator('a[href="https://wa.me/919179900970"]').count()>0,true);
      return 'canvas and checklist restored after reload';
    });
    await check('No runtime exceptions '+key,()=>assert.deepEqual(errors,[]));
    await check('Branded arrow page transition '+key,async()=>{
      await open(p,'/');await introDone(p);
      await p.evaluate(()=>sessionStorage.removeItem('ff-test-departure-frames'));
      if(key===375)await p.locator('.mobile-menu').click();
      await p.locator('#nav-links details summary').click();
      const link=p.locator(`#nav-links details a[href="${pagePath("/pitchtank")}"]`);
      await link.click({noWaitAfter:true});
      await p.waitForURL(url=>url.pathname.replace(/\/+$/,'')===pagePath('/pitchtank'),{waitUntil:'domcontentloaded',timeout:60000});
      await p.locator('#ff-page-wipe').waitFor({state:'hidden',timeout:15000});
      const state=await p.evaluate(()=>({
        departed:JSON.parse(sessionStorage.getItem('ff-test-departure-frames')||'[]'),
        arrived:window.__ffWipeFrames.filter(f=>f.phase==='arriving'),
        cleared:!document.documentElement.dataset.transitioning,
        visibleHeadings:document.querySelectorAll('h1').length
      }));
      await writeFile(join(out,'transition-frames-'+key+'.json'),JSON.stringify(state,null,2));
      const frames=state.departed.filter(f=>f.opacity>=.98&&f.arrowVisible);
      assert(frames.length>=2,'Arrow not visible on full navy cover: '+JSON.stringify(state));
      assert(Math.max(...frames.map(f=>f.x))-Math.min(...frames.map(f=>f.x))>key*.20,'Arrow did not travel across screen');
      assert(frames.every(f=>f.width>=key-20&&f.height>=viewport.height-1),'Incomplete cover');
      assert(state.arrived.some(f=>f.opacity>.45),'Incoming cover was never painted');
      assert([...state.arrived,...state.departed].every(f=>f.theme==='stage'),'PitchTank must use its stage theme');
      assert(state.cleared&&state.visibleHeadings===1,'Overlay or old heading remained');
      assert.deepEqual(errors,[],'Runtime errors during navigation');
      return frames.length+' visible flight frames; '+state.arrived.length+' arrival frames; no snapshot overlap';
    });
    await check('Destination theme and founder hero entrance '+key,async()=>{
      // Start on the dark stage, then enter a light page using the actual menu.
      await open(p,'/pitchtank');await introDone(p);
      const navigate=async(slug)=>{
        if(key===375)await p.locator('.mobile-menu').click();
        await p.locator('#nav-links details summary').click();
        await p.locator(`#nav-links details a[href="${pagePath('/'+slug)}"]`).click({noWaitAfter:true});
        await p.waitForURL(url=>url.pathname.replace(/\/+$/,'')===pagePath('/'+slug),{waitUntil:'domcontentloaded'});
      };
      await navigate('brandathon');
      await p.locator('#ff-page-wipe').waitFor({state:'hidden'});
      const brand=await p.evaluate(()=>[...JSON.parse(sessionStorage.getItem('ff-test-departure-frames')||'[]'),...window.__ffWipeFrames]);
      assert(brand.some(f=>f.phase==='departing')&&brand.some(f=>f.phase==='arriving'));
      assert(brand.every(f=>f.theme==='brand'&&f.background.includes('rgb(255, 223, 185)')),'warm Brandathon on both documents');
      await navigate('meet-da-founder');
      const hero=p.locator('.signature-meet-da-founder');
      await hero.waitFor();
      const initial=await hero.getAttribute('data-hero-curtains');
      assert(['waiting','opening'].includes(initial),'hero must not start open');
      if(key===375)await hero.scrollIntoViewIfNeeded();
      await p.waitForFunction(()=>document.querySelector('.signature-meet-da-founder')?.dataset.heroCurtains==='opening');
      const start=await hero.locator('.curtain-left').evaluate(el=>({duration:getComputedStyle(el).animationDuration,delay:getComputedStyle(el).animationDelay,opacity:getComputedStyle(el).opacity}));
      assert.equal(start.duration,'2.8s');assert.equal(start.delay,'0.32s');assert.equal(start.opacity,'1');
      assert(await p.locator('#ff-page-wipe').isHidden(),'curtains begin after navigation');
      await capture(p,join(out,'founder-hero-opening-'+key+'.png'));
      await p.waitForFunction(()=>document.querySelector('.signature-meet-da-founder')?.dataset.heroCurtains==='open',undefined,{timeout:10000});
      await capture(p,join(out,'founder-hero-open-'+key+'.png'));
      await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      await hero.scrollIntoViewIfNeeded();
      assert.equal(await hero.getAttribute('data-hero-curtains'),'open','no restart while scrolling');
      return 'Both Brandathon wipe phases warm; founder curtains '+start.delay+' + '+start.duration+'; open once, after wipe';
    });
    await c.close();
  }
  await check('Founder stage fits usable viewport',async()=>{
    const c=await context({width:375,height:667},'reduce');
    const p=await c.newPage();
    const measurements=[];
    const sizes=[[320,568],[375,667],[390,844],[430,932],[667,375],[844,390],[768,1024],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1080]];
    try{
      await open(p,'/meet-da-founder');
      const stage=p.locator('[data-founder-stage]');
      for(const [width,height] of sizes){
        await p.setViewportSize({width,height});
        await p.waitForFunction(()=>{const s=document.querySelector('[data-founder-stage]');return Math.abs(parseFloat(s.style.getPropertyValue('--founder-available'))-(innerHeight-[...document.querySelectorAll('.nav,.bar')].reduce((n,e)=>n+e.getBoundingClientRect().height,0)-16))<3});
        await stage.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        const m=await stage.evaluate(el=>{
          const rect=el.getBoundingClientRect(),image=el.querySelector('img'),art=el.querySelector('.stage-visual').getBoundingClientRect(),caption=el.querySelector('.stage-label').getBoundingClientRect();
          const sticky=Math.max(...[...document.querySelectorAll('.nav,.bar')].map(e=>e.getBoundingClientRect().bottom));
          return {top:rect.top,bottom:rect.bottom,height:rect.height,sticky,viewport:innerHeight,artHeight:art.height,artBottom:art.bottom,captionTop:caption.top,captionBottom:caption.bottom,fit:getComputedStyle(image).objectFit,artWidth:art.width,imageWidth:image.getBoundingClientRect().width,imageHeight:image.getBoundingClientRect().height,overflow:document.documentElement.scrollWidth>innerWidth+1};
        });
        measurements.push({width,viewportHeight:height,...m});
        if([375,1366,1920].includes(width)) await capture(p,join(out,'founder-fit-'+width+'.png'));
        assert(m.top>=m.sticky-2&&m.bottom<=height+2,`${width}x${height}: stage outside visible viewport ${JSON.stringify(m)}`);
        assert(m.artHeight>30&&m.fit==='cover'&&Math.abs(m.imageWidth-m.artWidth)<1&&Math.abs(m.imageHeight-m.artHeight)<1&&!m.overflow&&m.captionTop>=m.artBottom-1&&m.captionBottom<=m.bottom+1,`${width}x${height}: artwork or caption cropped ${JSON.stringify(m)}`);
      }
      return sizes.length+' portrait, landscape, tablet and laptop sizes: edge-to-edge artwork + caption inside sticky viewport';
    }finally{
      await writeFile(join(out,'founder-viewport-measurements.json'),JSON.stringify(measurements,null,2));
      await c.close();
    }
  });
  await check('No horizontal scrolling across 320–1920 px',async()=>{
    const c=await context({width:320,height:768},'reduce');
    const p=await c.newPage();
    const sizes=[320,360,375,390,540,768,800,801,1024,1366,1440,1920];
    for(const width of sizes){
      await p.setViewportSize({width,height:768});
      for(const path of routes){
        await open(p,path);
        const dimensions=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.body.scrollWidth]);
        assert(dimensions[0]<=dimensions[1]+1&&dimensions[2]<=dimensions[1]+1,`${path} at ${width}: ${dimensions}`);
      }
    }
    await c.close();
    return sizes.length*routes.length+' page/width combinations';
  });
  await check('Reduced motion and static artwork',async()=>{
    const c=await context({width:375,height:667},'reduce');const p=await c.newPage();
    await open(p,'/');assert(await p.locator('#ff-page-wipe').isHidden());assert.equal(await p.locator('.cursor-ring').evaluate(el=>getComputedStyle(el).display),'none');
    assert.equal(await p.locator('h1 .heading-word').count(),0);
    await p.locator('.mobile-menu').click();
    await p.locator('#nav-links details summary').click();
    await p.locator(`#nav-links details a[href="${pagePath("/meet-da-founder")}"]`).click();
    await p.waitForURL(url=>url.pathname.replace(/\/+$/,'')===pagePath('/meet-da-founder'),{waitUntil:'domcontentloaded'});
    assert(await p.locator('#ff-page-wipe').isHidden());
    assert.equal(await p.evaluate(()=>window.__ffWipeFrames.length),0);
    assert.equal(await p.locator('[data-founder-stage] .curtain').first().evaluate(el=>getComputedStyle(el).display),'none');
    assert.equal(await p.locator('.signature-meet-da-founder .curtain').first().evaluate(el=>getComputedStyle(el).display),'none');
    await open(p,'/brandathon');await p.locator('#fishbowl').click();assert(!await p.locator('#fishbowl').evaluate(el=>el.classList.contains('drawing')));
    await c.close();return 'reduced motion does not disable interactive controls';
  });
}finally{
  await browser?.close();await new Promise(resolve=>server.close(resolve));
  await writeFile(join(out,'report.json'),JSON.stringify(results,null,2));
  if(!results.length||results.some(r=>r.result==='FAIL'))process.exitCode=1;
}
