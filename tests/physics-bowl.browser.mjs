/* Build first; npm ci, npx playwright install chromium.
   Optional FF_CHROMIUM_PATH controls a locally installed Chrome executable.
   FF_SOFTWARE_GL=1 is for headless test runners with software GPU support.
   This runner never sends a registration or contacts a third-party service. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,readdir} from 'node:fs/promises';
import {resolve,extname,join,sep} from 'node:path';
import {chromium} from 'playwright';

const root=resolve('dist'),out=resolve('.astro/physics-bowl');
await mkdir(out,{recursive:true});
const routes=['/','/pitchtank','/brandathon','/meet-da-founder','/founders-canvas','/register'];
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.ics':'text/calendar','.webmanifest':'application/manifest+json','.xml':'application/xml','.txt':'text/plain'};
const chunks=(await readdir(join(root,'_astro'))).filter(name=>/^(PhysicsBowl|client\.)/.test(name));
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  let file=resolve(root,'.'+decodeURIComponent(path));
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
  if(!extname(file))file=join(file,'index.html');
  try{res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(await readFile(file));}
  catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const results=[];let browser;
const captures=[];
const capture=async(page,name)=>{
  try{
    const session=await page.context().newCDPSession(page);
    const shot=await session.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true});
    await writeFile(join(out,name+'.png'),Buffer.from(shot.data,'base64'));
    await session.detach();
    captures.push({name,status:'PASS'});
  }catch(error){captures.push({name,status:'FAIL',evidence:String(error)});console.error('SCREENSHOT FAIL',name,String(error));}
};
const check=async(name,run)=>{
  try{const evidence=await run();results.push({name,status:'PASS',evidence});console.log('PASS',name,evidence);}
  catch(error){results.push({name,status:'FAIL',evidence:String(error)});console.error('FAIL',name,String(error));}
};
const setup=async(options={})=>{
  const context=await browser.newContext({viewport:{width:1366,height:768},...options});
  const page=await context.newPage();const requests=[],errors=[];
  page.on('request',request=>requests.push(request.url()));
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const draw=async(method='click')=>{
    const bowl=page.locator('#fishbowl');
    if(method==='tap'||method==='click'){
      const box=await bowl.boundingBox();assert(box);
      const x=box.x+box.width/2,y=box.y+box.height/2;
      if(method==='tap')await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
    }
    else {await bowl.focus();await page.keyboard.press(method);}
    await page.waitForFunction(()=>document.querySelector('#fishbowl')?.hasAttribute('data-drawn'));
    const paper=await page.locator('#brief-slip-text').textContent();
    assert(paper&&paper.trim());
    assert.equal(await page.locator('#brief-text').textContent(),'“'+paper+'”');
    assert(await page.locator('.brief-slip').isVisible());
    return paper;
  };
  return {context,page,requests,errors,draw,heavy:()=>requests.filter(url=>chunks.some(name=>url.endsWith('/'+name)))};
};
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:process.env.FF_SOFTWARE_GL==='1'?['--no-sandbox','--disable-dev-shm-usage','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote','--in-process-gpu']:[]});
  await check('Other five routes load no React or physics chunks',async()=>{
    for(const route of routes.filter(x=>x!=='/brandathon')){
      const t=await setup();await t.page.goto(base+route);await t.page.waitForTimeout(500);
      assert.deepEqual(t.heavy(),[],route);await t.context.close();
    }
    return '5/5 routes; 0 island/React/scene requests';
  });
  await check('Desktop: below-fold lazy load, real 3D, click + Enter + Space, pause, 10 briefs',async()=>{
    const t=await setup();const {page}=t;
    try{
      await page.goto(base+'/brandathon');await page.waitForTimeout(700);
      assert.deepEqual(t.heavy(),[],'no physics or React before the bowl enters');
      const stack=page.locator('[data-bowl-stack]');const before=await stack.boundingBox();
      await stack.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('[data-bowl-stack]')?.dataset.physicsStatus==='ready',undefined,{timeout:25000});
      const after=await stack.boundingBox();
      assert.equal(before.width,after.width);assert.equal(before.height,after.height);
      const count=Number(await stack.getAttribute('data-physics-ball-count'));assert(count>=18&&count<=24);
      assert(await stack.locator('canvas').isVisible());
      const ratio=await stack.locator('canvas').evaluate(c=>c.width/c.clientWidth);
      assert(ratio<=1.51,'DPR '+ratio);
      await page.waitForTimeout(1200);
      await capture(page,'desktop-bowl');
      const choices=new Set();
      for(let n=0;n<10;n++){
        const method=n===1?'Enter':n===2?'Space':'click';
        const draw=t.draw(method);
        if(n===0){
          await page.waitForFunction(()=>document.querySelector('#fishbowl')?.hasAttribute('data-physics-draw'));
          await page.waitForTimeout(600);
          await capture(page,'desktop-draw');
        }
        choices.add(await draw);
      }
      assert.equal(choices.size,10);
      await capture(page,'desktop-paper');
      await page.evaluate(()=>scrollTo(0,0));
      await page.waitForFunction(()=>document.querySelector('[data-bowl-stack]')?.dataset.physicsActive==='false');
      assert.deepEqual(t.errors,[]);
      return count+' balls; DPR '+ratio.toFixed(2)+'; 10 unique; no size change; inactive above fold';
    }finally{await t.context.close();}
  });
  await check('375px touch: 8–12 balls, tap, DPR ≤1.5, no overflow',async()=>{
    const t=await setup({viewport:{width:375,height:667},isMobile:true,hasTouch:true,deviceScaleFactor:3});const {page}=t;
    try{
      await page.goto(base+'/brandathon');const stack=page.locator('[data-bowl-stack]');
      await stack.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('[data-bowl-stack]')?.dataset.physicsStatus==='ready',undefined,{timeout:25000});
      const count=Number(await stack.getAttribute('data-physics-ball-count'));assert(count>=8&&count<=12);
      const ratio=await stack.locator('canvas').evaluate(c=>c.width/c.clientWidth);assert(ratio<=1.51);
      const chosen=await t.draw('tap');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await capture(page,'mobile-paper');
      assert.deepEqual(t.errors,[]);
      return count+' balls; DPR '+ratio.toFixed(2)+'; '+chosen;
    }finally{await t.context.close();}
  });
  await check('Reduced motion skips React/3D and reveals brief immediately',async()=>{
    const t=await setup({reducedMotion:'reduce'});const {page}=t;
    try{
      await page.goto(base+'/brandathon');await page.locator('[data-bowl-stack]').scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);assert.deepEqual(t.heavy(),[]);
      assert.equal(await page.locator('[data-bowl-stack] canvas').count(),0);
      const chosen=await t.draw();
      assert(!await page.locator('#fishbowl').evaluate(el=>el.classList.contains('drawing')));
      await capture(page,'reduced-motion');
      return chosen+'; no island/React/scene requests';
    }finally{await t.context.close();}
  });
  await check('WebGL disabled: CSS fallback handles click',async()=>{
    const t=await setup();const {page}=t;
    try{
      await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return String(type).startsWith('webgl')?null:original.call(this,type,...args);}});
      await page.goto(base+'/brandathon');await page.locator('[data-bowl-stack]').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('[data-bowl-stack]')?.dataset.physicsStatus==='fallback');
      assert.equal(await page.locator('[data-bowl-stack] canvas').count(),0);
      const chosen=await t.draw();await capture(page,'fallback');
      assert(!t.requests.some(u=>u.includes('PhysicsBowlScene.')));
      return chosen+'; heavy scene not fetched';
    }finally{await t.context.close();}
  });
  await check('Blocked physics chunk: CSS fallback remains usable',async()=>{
    const t=await setup();const {page}=t;
    try{
      await page.route('**/PhysicsBowlScene.*.js',r=>r.abort());
      await page.goto(base+'/brandathon');await page.locator('[data-bowl-stack]').scrollIntoViewIfNeeded();
      const chosen=await t.draw();
      await page.waitForFunction(()=>document.querySelector('[data-bowl-stack]')?.dataset.physicsStatus==='fallback',undefined,{timeout:22000});
      assert.equal(await page.locator('[data-bowl-stack]').getAttribute('data-physics-ready'),null);
      return chosen+'; failed import falls back';
    }finally{await t.context.close();}
  });
}finally{
  await browser?.close();await new Promise(resolve=>server.close(resolve));
  await writeFile(join(out,'report.json'),JSON.stringify({results,captures},null,2));
  if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
}
