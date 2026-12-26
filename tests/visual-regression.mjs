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
    window.__ffFrames=[];
    window.__ffTransition=false;
    addEventListener('pagereveal',event=>{
      if(!event.viewTransition)return;
      window.__ffTransition=true;
      let end=false;
      event.viewTransition.finished.then(()=>end=true,()=>end=true);
      function observe(){
        const a=Number(getComputedStyle(document.documentElement,'::view-transition-old(root)').opacity);
        const b=Number(getComputedStyle(document.documentElement,'::view-transition-new(root)').opacity);
        if(Number.isFinite(a)&&Number.isFinite(b))window.__ffFrames.push({ms:performance.now(),old:a,new:b});
        if(!end)requestAnimationFrame(observe);
      }
      requestAnimationFrame(observe);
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
      assert.equal((await fetch(origin+'/assets/arrow.png')).status,404,'root asset must not be served');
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
    if(key===1366){
      await check('Root snapshot page transition',async()=>{
        await open(p,'/');await introDone(p);
        await p.locator('#nav-links details summary').click();
        await p.locator(`#nav-links details a[href="${pagePath("/pitchtank")}"]`).click({noWaitAfter:true});
        await p.waitForURL(url=>url.pathname.replace(/\/+$/,'')===pagePath('/pitchtank'),{waitUntil:'domcontentloaded',timeout:60000});
        for(let i=0;i<5;i++){
          await capture(p,join(out,`transition-${i}.png`));
          await p.waitForTimeout(90);
        }
        const state=await p.evaluate(()=>({ran:window.__ffTransition,frames:window.__ffFrames}));
        await writeFile(join(out,'transition-frames.json'),JSON.stringify(state,null,2));
        if(!state.ran||state.frames.length<3)return 'NOT RUN';
        assert(state.frames.every(f=>f.old*f.new<.02),'Simultaneously visible root snapshots');
        return state.frames.length+' frames sampled';
      });
    }
    await c.close();
  }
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
    await open(p,'/');assert.equal(await p.locator('.cursor-ring').evaluate(el=>getComputedStyle(el).display),'none');
    assert.equal(await p.locator('h1 .heading-word').count(),0);
    await open(p,'/meet-da-founder');assert.equal(await p.locator('[data-founder-stage] .curtain').first().evaluate(el=>getComputedStyle(el).display),'none');
    await open(p,'/brandathon');await p.locator('#fishbowl').click();assert(!await p.locator('#fishbowl').evaluate(el=>el.classList.contains('drawing')));
    await c.close();return 'reduced motion does not disable interactive controls';
  });
}finally{
  await browser?.close();await new Promise(resolve=>server.close(resolve));
  await writeFile(join(out,'report.json'),JSON.stringify(results,null,2));
  if(!results.length||results.some(r=>r.result==='FAIL'))process.exitCode=1;
}
