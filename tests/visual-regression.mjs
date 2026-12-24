/*
 Run after npm run build:
   npm install -D playwright
   npx playwright install chromium
   node tests/visual-regression.mjs
 The server is loopback-only. No external network requests are needed.
 Screenshots and the report appear in .astro/visual-regression/.
*/
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {chromium} from 'playwright';

const root=resolve('dist'),out=resolve('.astro/visual-regression');
await mkdir(out,{recursive:true});
const routes=['/','/pitchtank','/brandathon','/meet-da-founder','/founders-canvas','/register'];
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff':'font/woff','.ics':'text/calendar','.xml':'application/xml','.webmanifest':'application/manifest+json','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  let p=resolve(root,'.'+decodeURIComponent(url.pathname));
  if(p!==root&&!p.startsWith(root+(process.platform==='win32'?'\\':'/'))){res.writeHead(403).end();return}
  if(!extname(p))p=join(p,'index.html');
  try{const content=await readFile(p);res.writeHead(200,{'content-type':types[extname(p)]||'application/octet-stream'}).end(content)}
  catch{res.writeHead(404,{'content-type':'text/html'}).end(await readFile(join(root,'404.html')))}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;const results=[];
async function check(name,fn){
  try{const message=await fn();results.push({name,result:message==='NOT RUN'?'NOT RUN':'PASS',evidence:message||''});console.log(results.at(-1).result,name,message||'')}
  catch(error){results.push({name,result:'FAIL',evidence:String(error)});console.error('FAIL',name,String(error))}
}
async function context(viewport,reducedMotion='no-preference'){
  const c=await browser.newContext({viewport,reducedMotion});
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
async function open(page,path){
  const response=await page.goto(origin+path,{waitUntil:'load'});
  assert.equal(response.status(),200);
  await page.evaluate(()=>document.fonts.ready);
}
async function introDone(page){
  await page.locator('.preloader').waitFor({state:'hidden',timeout:5000}).catch(()=>{});
  await page.waitForFunction(()=>document.documentElement.dataset.motionEngine!==undefined||matchMedia('(prefers-reduced-motion: reduce)').matches,undefined,{timeout:6000});
}
try{
  browser=await chromium.launch({headless:true});
  for(const viewport of [{width:1366,height:768},{width:375,height:667}]){
    const c=await context(viewport);const p=await c.newPage();const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const key=viewport.width;
    await check('Home CTA fully visible '+key,async()=>{
      await open(p,'/');await introDone(p);
      const box=await p.locator('.hero-ctas .primary').first().boundingBox();
      assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,JSON.stringify(box));
      assert.equal(await p.locator('.hero-ctas .primary').first().getAttribute('href'),'https://forms.gle/8tF8EDnUbGDWzpV66');
      await p.screenshot({path:join(out,'home-'+key+'.png')});
      const thread=p.locator('.from-to svg');
      await thread.scrollIntoViewIfNeeded();
      await p.waitForTimeout(1700);
      assert.equal(await thread.evaluate(el=>getComputedStyle(el).clipPath),'none');
      assert.equal(await thread.locator('.draw-thread').evaluate(el=>getComputedStyle(el).strokeDasharray),'none');
      await p.screenshot({path:join(out,'home-arrow-'+key+'.png')});
      assert(await p.locator('h1 .heading-word').count()>0);
      return JSON.stringify(box);
    });
    await check('Experiences menu closed after navigation '+key,async()=>{
      if(key===375)await p.locator('.mobile-menu').click();
      const details=p.locator('#nav-links details');
      assert.equal(await details.locator('div').evaluate(el=>getComputedStyle(el).display),'none');
      await details.locator('summary').click();
      assert(await details.locator('a').first().isVisible());
      await details.locator('a[href="/pitchtank"]').click();
      await p.waitForURL('**/pitchtank');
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
      await p.screenshot({path:join(out,'pitch-timer-'+key+'.png')});
      return '05:00 / 03:00 / 02:00';
    });
    await check('Rehearsal timer '+key,async()=>{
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
        if(i===0){await p.waitForTimeout(900);await p.screenshot({path:join(out,'fishbowl-drawing-'+key+'.png')});}
        await p.waitForFunction(()=>!document.querySelector('#fishbowl').classList.contains('drawing'));
        const result=await p.locator('#brief-text').textContent();
        assert.equal(result,'“'+selected+'”');
        assert(await p.locator('.brief-slip').isVisible());
        assert.equal(await p.locator('.brief-slip').evaluate(el=>getComputedStyle(el).opacity),'1');
        seen.add(result);
      }
      assert.equal(seen.size,10);
      await p.screenshot({path:join(out,'fishbowl-'+key+'.png')});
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
      await p.screenshot({path:join(out,'founder-stage-opening-'+key+'.png')});
      await p.waitForFunction(()=>document.querySelector('[data-founder-stage]').dataset.curtainState==='open',undefined,{timeout:8000});
      assert.equal(await stage.evaluate(el=>Number(el.style.getPropertyValue('--curtain-progress'))),1);
      await p.screenshot({path:join(out,'founder-stage-'+key+'.png')});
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
      assert.equal(await p.locator('#calendar-download').getAttribute('href'),'/future-founders.ics');
      assert.equal(await p.locator('a[href="https://wa.me/919179900970"]').count()>0,true);
      return 'canvas and checklist restored after reload';
    });
    await check('No runtime exceptions '+key,()=>assert.deepEqual(errors,[]));
    if(key===1366){
      await check('Root snapshot page transition',async()=>{
        await open(p,'/');await introDone(p);
        await p.locator('#nav-links details summary').click();
        await p.locator('#nav-links details a[href="/pitchtank"]').click({noWaitAfter:true});
        await p.waitForURL('**/pitchtank');
        for(let i=0;i<5;i++){
          await p.screenshot({path:join(out,`transition-${i}.png`),animations:'allow'});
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
  if(results.some(r=>r.result==='FAIL'))process.exitCode=1;
}
